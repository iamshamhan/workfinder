import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { CONVERSATION_SELECT, flattenParticipant } from '@/lib/conversations'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('user_id')

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 })
    }

    // Verify the user is authenticated and matches the requested user_id
    const { data: { user } } = await supabase.auth.getUser()
    if (!user || user.id !== userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Fetch conversations where user is a participant
    const { data: conversations, error } = await supabase
      .from('conversations')
      .select(CONVERSATION_SELECT)
      .or(`participant_1_id.eq.${userId},participant_2_id.eq.${userId}`)
      .order('last_message_at', { ascending: false })
      .order('created_at', { referencedTable: 'last_message', ascending: false })
      .limit(1, { referencedTable: 'last_message' })

    if (error) throw error

    // Fetch unread counts for each conversation
    const conversationIds = conversations?.map(c => c.id) || []
    const unreadCounts: Record<string, number> = {}

    if (conversationIds.length > 0) {
      // Get individual counts per conversation
      const { data: unreadByConv } = await supabase
        .from('messages')
        .select('conversation_id')
        .in('conversation_id', conversationIds)
        .neq('sender_id', userId)
        .is('read_at', null)

      if (unreadByConv) {
        unreadByConv.forEach(msg => {
          unreadCounts[msg.conversation_id] = (unreadCounts[msg.conversation_id] || 0) + 1
        })
      }
    }

    // Format conversations with the other participant's details and unread count
    const formattedConversations = conversations?.map(conv => {
      const participant = flattenParticipant(
        conv.participant_1_id === userId ? conv.participant_2 : conv.participant_1
      )
      return {
        ...conv,
        participant,
        last_message: conv.last_message?.[0],
        unread_count: unreadCounts[conv.id] || 0,
      }
    }) || []

    return NextResponse.json({ conversations: formattedConversations })
  } catch (error) {
    console.error('Error fetching conversations:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch conversations' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { participant_id, listing_id, job_request_id } = body

    if (!participant_id) {
      return NextResponse.json({ error: 'Participant ID is required' }, { status: 400 })
    }

    // Reuses the conversation if these two already have one about this.
    const { data: conversationId, error } = await supabase.rpc('get_or_create_conversation', {
      p_other_user_id: participant_id,
      p_listing_id: listing_id || null,
      p_job_request_id: job_request_id || null,
    })
    if (error) throw error

    const { data: conversation, error: fetchError } = await supabase
      .from('conversations')
      .select('*')
      .eq('id', conversationId)
      .single()
    if (fetchError) throw fetchError

    return NextResponse.json({ conversation })
  } catch (error) {
    console.error('Error creating conversation:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to create conversation' },
      { status: 500 }
    )
  }
}