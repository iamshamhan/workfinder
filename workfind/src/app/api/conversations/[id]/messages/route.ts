import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { PARTICIPANT_FIELDS, flattenParticipant } from '@/lib/conversations'

const MESSAGE_SELECT = `
  *,
  sender:profiles!messages_sender_id_fkey (${PARTICIPANT_FIELDS})
`

/** Adds the text being replied to, which may be on an earlier page. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function formatMessages(supabase: Awaited<ReturnType<typeof createClient>>, messages: any[]) {
  const replyIds = [...new Set(messages.map((m) => m.reply_to_id).filter(Boolean))]
  const { data: originals } = replyIds.length
    ? await supabase.from('messages').select('id, sender_id, content').in('id', replyIds)
    : { data: [] }
  const byId = new Map((originals || []).map((m) => [m.id, m]))

  return messages.map((message) => ({
    ...message,
    sender: flattenParticipant(message.sender),
    reply_to_sender_id: byId.get(message.reply_to_id)?.sender_id ?? null,
    reply_to_content: byId.get(message.reply_to_id)?.content ?? null,
  }))
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()
    const { id: conversationId } = await params
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('user_id')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    // Verify the user is authenticated and matches the requested user_id
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || user.id !== userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Verify user is a participant in this conversation
    const { data: conversation, error: convError } = await supabase
      .from('conversations')
      .select('id, participant_1_id, participant_2_id')
      .eq('id', conversationId)
      .single()

    if (convError || !conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    if (conversation.participant_1_id !== userId && conversation.participant_2_id !== userId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Fetch messages with sender details
    const { data: messages, error, count } = await supabase
      .from('messages')
      .select(MESSAGE_SELECT, { count: 'exact' })
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .range((page - 1) * limit, page * limit - 1)

    if (error) throw error

    return NextResponse.json({
      messages: await formatMessages(supabase, messages || []),
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit),
      },
    })
  } catch (error) {
    console.error('Error fetching messages:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch messages' },
      { status: 500 }
    )
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()
    const { id: conversationId } = await params
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { content, message_type = 'text', reply_to_id } = body

    if (!content?.trim() && message_type === 'text') {
      return NextResponse.json({ error: 'Message content is required' }, { status: 400 })
    }

    // Verify user is a participant in this conversation
    const { data: conversation, error: convError } = await supabase
      .from('conversations')
      .select('id, participant_1_id, participant_2_id')
      .eq('id', conversationId)
      .single()

    if (convError || !conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    if (conversation.participant_1_id !== user.id && conversation.participant_2_id !== user.id) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Create the message
    const { data: message, error } = await supabase
      .from('messages')
      .insert({
        conversation_id: conversationId,
        sender_id: user.id,
        content: content.trim(),
        message_type,
        reply_to_id: reply_to_id || null,
      })
      .select(MESSAGE_SELECT)
      .single()

    if (error) throw error

    // The database moves the conversation to the top and notifies the other person.
    const [formatted] = await formatMessages(supabase, [message])
    return NextResponse.json({ message: formatted })
  } catch (error) {
    console.error('Error sending message:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to send message' },
      { status: 500 }
    )
  }
}