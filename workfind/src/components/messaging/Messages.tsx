import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Empty, PageHeader } from '@/components/dashboard/kit'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { requireRole } from '@/lib/auth/session'
import { CONVERSATION_SELECT, otherPerson, preview, type ConversationRow } from '@/lib/conversations'
import { cn, first, formatDate } from '@/lib/utils'
import type { Message } from '@/types'
import { LiveUpdates } from './LiveUpdates'
import { Thread, type ThreadMessage } from './Thread'

const PAGE = 100

/** The messages page for customers and providers: the list, and the open conversation beside it. */
export async function Messages({ role, searchParams }: { role: 'customer' | 'provider'; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase, user } = await requireRole(role)
  const params = await searchParams
  const openId = first(params.conversation)
  const shown = Math.min(Math.max(Number(first(params.show)) || PAGE, PAGE), 1000)
  const base = `/dashboard/${role}/messages`

  const [list, unread] = await Promise.all([
    supabase
      .from('conversations').select(CONVERSATION_SELECT)
      .or(`participant_1_id.eq.${user.id},participant_2_id.eq.${user.id}`)
      .order('last_message_at', { ascending: false })
      .order('created_at', { referencedTable: 'last_message', ascending: false })
      .limit(1, { referencedTable: 'last_message' }),
    supabase.from('messages').select('conversation_id').neq('sender_id', user.id).is('read_at', null),
  ])
  const error = list.error ?? unread.error
  if (error) throw error
  const conversations = list.data as unknown as ConversationRow[]
  const open = conversations.find((conversation) => conversation.id === openId)
  const unreadIn = new Set(unread.data!.map((message) => message.conversation_id))

  if (conversations.length === 0) {
    return (
      <>
        <LiveUpdates />
        <PageHeader title="Messages" />
        <Empty title="No messages yet" action={role === 'customer' && <Button href="/browse">Browse services</Button>}>
          {role === 'customer'
            ? 'Conversations with providers will be here. Start one from a quotation or an enquiry.'
            : 'Conversations with customers will be here. Start one from an enquiry or a job you quoted for.'}
        </Empty>
      </>
    )
  }

  return (
    <>
      <LiveUpdates />
      <div className={cn(open && 'hidden xl:block')}><PageHeader title="Messages" /></div>
      <div className="overflow-hidden rounded-xl border border-secondary-200 xl:grid xl:h-[38rem] xl:grid-cols-[18rem_minmax(0,1fr)]">
        <ul className={cn('divide-y divide-secondary-200 overflow-y-auto xl:block xl:border-r xl:border-secondary-200', open && 'hidden')}>
          {conversations.map((conversation) => {
            const person = otherPerson(conversation, user.id)
            const [last] = conversation.last_message
            const isUnread = unreadIn.has(conversation.id)
            const isOpen = conversation.id === open?.id
            return (
              <li key={conversation.id}>
                <Link
                  href={`${base}?conversation=${conversation.id}`}
                  aria-current={isOpen ? 'true' : undefined}
                  className={cn('flex gap-3 p-4', isOpen ? 'bg-secondary-100' : 'hover:bg-secondary-50')}
                >
                  <Avatar src={person.photo} fallback={person.name} size="md" className="shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn('truncate text-secondary-900', isUnread ? 'font-bold' : 'font-medium')}>{person.name}</span>
                      <span className="shrink-0 text-xs text-secondary-500">{formatDate(conversation.last_message_at)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={cn('truncate text-sm', isUnread ? 'font-semibold text-secondary-900' : 'text-secondary-600')}>
                        {last?.sender_id === user.id && 'You: '}{preview(last)}
                      </span>
                      {isUnread && <span className="ml-auto h-2.5 w-2.5 shrink-0 rounded-full bg-primary-600"><span className="sr-only">Unread</span></span>}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
        {open ? (
          <OpenConversation conversation={open} role={role} base={base} shown={shown} hasUnread={unreadIn.has(open.id)} />
        ) : (
          <p className="hidden items-center justify-center bg-secondary-50 p-8 text-secondary-600 xl:flex">Choose a conversation to read it.</p>
        )}
      </div>
    </>
  )
}

async function OpenConversation({ conversation, role, base, shown, hasUnread }: { conversation: ConversationRow; role: 'customer' | 'provider'; base: string; shown: number; hasUnread: boolean }) {
  const { supabase, user } = await requireRole(role)
  const { data, error } = await supabase
    .from('messages').select('*').eq('conversation_id', conversation.id)
    .order('created_at', { ascending: false }).limit(shown + 1)
  if (error) throw error
  const rows = (data as (Message & { reply_to_id: string | null })[]).slice(0, shown).reverse()

  // Files are private, so each visit gets links that stop working after an hour.
  const paths = rows.filter((message) => ['image', 'file'].includes(message.message_type)).map((message) => message.content)
  const { data: links } = paths.length ? await supabase.storage.from('chat-attachments').createSignedUrls(paths, 3600) : { data: [] }
  const urls = new Map((links ?? []).map((link) => [link.path, link.signedUrl]))

  // A reply can point at a message that is further back than the ones shown.
  const byId = new Map(rows.map((message) => [message.id, message]))
  const missing = [...new Set(rows.map((message) => message.reply_to_id).filter((id): id is string => !!id && !byId.has(id)))]
  if (missing.length) {
    const { data: originals } = await supabase.from('messages').select('*').in('id', missing)
    for (const original of originals ?? []) byId.set(original.id, original)
  }
  const messages: ThreadMessage[] = rows.map((message) => {
    const original = message.reply_to_id ? byId.get(message.reply_to_id) : undefined
    return { ...message, url: urls.get(message.content) ?? null, replyTo: original ? preview(original) : null }
  })

  const person = otherPerson(conversation, user.id)
  const about = conversation.job_request
    ? { title: conversation.job_request.title, href: `/dashboard/${role}/job-requests/${conversation.job_request.id}` }
    : conversation.listing && { title: conversation.listing.title, href: `/services/${conversation.listing.id}` }

  return (
    <section aria-label={`Conversation with ${person.name}`} className="flex h-[calc(100dvh-13rem)] min-h-96 flex-col xl:h-auto xl:min-h-0">
      <header className="flex items-center gap-3 border-b border-secondary-200 p-3 xl:px-5">
        <Link href={base} aria-label="All messages" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-secondary-100 xl:hidden">
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </Link>
        <Avatar src={person.photo} fallback={person.name} size="md" className="shrink-0" />
        <div className="min-w-0">
          <h2 className="truncate font-semibold text-secondary-900">
            {person.providerId ? <Link href={`/providers/${person.providerId}`} className="hover:underline">{person.name}</Link> : person.name}
          </h2>
          {about && <p className="truncate text-sm text-secondary-600">About <Link href={about.href} className="text-primary-700 underline underline-offset-4">{about.title}</Link></p>}
        </div>
      </header>
      <Thread
        key={conversation.id}
        conversationId={conversation.id}
        userId={user.id}
        personName={person.name}
        messages={messages}
        hasUnread={hasUnread}
        earlierHref={data.length > shown && shown < 1000 ? `${base}?conversation=${conversation.id}&show=${shown + PAGE}` : null}
      />
    </section>
  )
}
