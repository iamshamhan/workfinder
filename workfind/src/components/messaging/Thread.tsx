'use client'

import { useEffect, useLayoutEffect, useOptimistic, useRef, useState, useTransition, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react'
import Link from 'next/link'
import { FileText, Paperclip, Reply, SendHorizontal, Trash2, X } from 'lucide-react'
import { deleteMessage, markConversationRead, sendMessage } from '@/app/dashboard/actions'
import { Button } from '@/components/ui/Button'
import { fileName, preview } from '@/lib/conversations'
import { newId, upload } from '@/lib/upload'
import { cn } from '@/lib/utils'
import type { Message } from '@/types'

export type ThreadMessage = Message & { url: string | null; replyTo: string | null; sending?: boolean }

const ZONE = 'Asia/Colombo'
const dayOf = (date: string) => new Date(date).toLocaleDateString('en-LK', { weekday: 'long', day: 'numeric', month: 'long', timeZone: ZONE })
const timeOf = (date: string) => new Date(date).toLocaleTimeString('en-LK', { hour: 'numeric', minute: '2-digit', timeZone: ZONE })

export function Thread({
  conversationId,
  userId,
  personName,
  messages,
  hasUnread,
  earlierHref,
}: {
  conversationId: string
  userId: string
  personName: string
  messages: ThreadMessage[]
  hasUnread: boolean
  earlierHref: string | null
}) {
  const [text, setText] = useState('')
  const [replyTo, setReplyTo] = useState<ThreadMessage | null>(null)
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const [shown, addMessage] = useOptimistic(messages, (current, message: ThreadMessage) => [...current, message])
  const listRef = useRef<HTMLOListElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const lastId = shown.at(-1)?.id

  // Stay at the newest message when one is added, but not when older ones load above.
  useLayoutEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [lastId])

  useEffect(() => {
    if (hasUnread) markConversationRead(conversationId)
  }, [hasUnread, conversationId, lastId])

  function send(content: string, type: 'text' | 'image' | 'file' = 'text') {
    const reply = replyTo
    setError('')
    setReplyTo(null)
    startTransition(async () => {
      addMessage({
        id: newId(), conversation_id: conversationId, sender_id: userId, content, message_type: type,
        read_at: null, created_at: new Date().toISOString(), url: null, replyTo: reply ? preview(reply) : null, sending: true,
      })
      const result = await sendMessage({ conversation_id: conversationId, content, message_type: type, reply_to_id: reply?.id })
      if (result?.error) {
        setError(result.error)
        // Give the words back, so nothing has to be typed again.
        if (type === 'text') setText((current) => current || content)
        setReplyTo(reply)
      }
    })
  }

  function onSubmit(event?: FormEvent) {
    event?.preventDefault()
    if (!text.trim()) return
    send(text.trim())
    setText('')
    inputRef.current?.focus()
  }

  function onKeyDown(event: KeyboardEvent) {
    // On a phone, Enter makes a new line and the button sends.
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || matchMedia('(pointer: coarse)').matches) return
    event.preventDefault()
    onSubmit()
  }

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setError('')
    startTransition(async () => {
      try {
        const { path } = await upload('chat-attachments', conversationId, file)
        send(path, file.type.startsWith('image/') ? 'image' : 'file')
      } catch (problem) {
        setError(problem instanceof Error ? problem.message : 'The file was not sent. Try again.')
      }
    })
  }

  function remove(id: string) {
    if (!window.confirm('Delete this message? It disappears for both of you.')) return
    startTransition(async () => setError((await deleteMessage(id))?.error ?? ''))
  }

  return (
    <>
      <ol ref={listRef} className="flex-1 space-y-2 overflow-y-auto bg-secondary-50 p-4 xl:px-5" aria-label="Messages" aria-live="polite">
        {earlierHref && (
          <li className="text-center">
            <Link href={earlierHref} replace scroll={false} className="text-sm font-semibold text-primary-700 underline underline-offset-4">Show earlier messages</Link>
          </li>
        )}
        {shown.length === 0 && <li className="py-8 text-center text-secondary-600">Say hello to {personName}.</li>}
        {shown.map((message, index) => {
          const own = message.sender_id === userId
          const newDay = index === 0 || dayOf(shown[index - 1].created_at) !== dayOf(message.created_at)
          return (
            <li key={message.id}>
              {newDay && <p className="py-3 text-center text-sm text-secondary-500">{dayOf(message.created_at)}</p>}
              <div className={cn('group flex items-center gap-1', own && 'flex-row-reverse')}>
                <div className={cn('max-w-[80%] rounded-xl px-3.5 py-2', own ? 'bg-primary-700 text-white' : 'border border-secondary-200 bg-white text-secondary-900', message.sending && 'opacity-70')}>
                  {message.replyTo && (
                    <p className={cn('mb-1.5 line-clamp-2 border-l-2 pl-2 text-sm', own ? 'border-white/60 text-white/85' : 'border-secondary-300 text-secondary-600')}>{message.replyTo}</p>
                  )}
                  <MessageBody message={message} />
                  <p className={cn('mt-0.5 text-right text-xs', own ? 'text-white/80' : 'text-secondary-500')}>
                    {message.sending ? 'Sending' : timeOf(message.created_at)}{own && message.read_at && ', read'}
                  </p>
                </div>
                {!message.sending && (
                  <div className="flex opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
                    <button type="button" aria-label="Reply to this message" onClick={() => { setReplyTo(message); inputRef.current?.focus() }} className="flex h-9 w-9 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-200 hover:text-secondary-900">
                      <Reply className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {own && (
                      <button type="button" aria-label="Delete this message" onClick={() => remove(message.id)} className="flex h-9 w-9 items-center justify-center rounded-lg text-secondary-500 hover:bg-secondary-200 hover:text-error-700">
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </li>
          )
        })}
      </ol>

      <form onSubmit={onSubmit} className="border-t border-secondary-200 p-3">
        {error && <p role="alert" className="mb-2 text-sm text-error-700">{error}</p>}
        {replyTo && (
          <div className="mb-2 flex items-center gap-2 rounded-lg bg-secondary-100 py-1 pl-3 text-sm text-secondary-700">
            <p className="min-w-0 flex-1 truncate">Replying to: {preview(replyTo)}</p>
            <button type="button" aria-label="Cancel reply" onClick={() => setReplyTo(null)} className="flex h-9 w-9 items-center justify-center"><X className="h-4 w-4" aria-hidden="true" /></button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <label className="flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-lg text-secondary-600 hover:bg-secondary-100 has-focus-visible:ring-2 has-focus-visible:ring-primary-500">
            <Paperclip className="h-5 w-5" aria-hidden="true" />
            <span className="sr-only">Send a photo or document</span>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,.pdf,.doc,.docx" className="sr-only" onChange={onFile} disabled={pending} />
          </label>
          <textarea
            ref={inputRef}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            maxLength={4000}
            aria-label={`Message to ${personName}`}
            placeholder="Write a message"
            className="field-sizing-content max-h-36 min-h-12 flex-1 resize-none rounded-lg border border-secondary-300 px-3.5 py-2.5 text-base text-secondary-900 placeholder:text-secondary-500 focus-visible:border-primary-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          />
          <Button type="submit" disabled={!text.trim()} className="h-12 w-12 shrink-0 p-0" aria-label="Send">
            <SendHorizontal className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>
      </form>
    </>
  )
}

function MessageBody({ message }: { message: ThreadMessage }) {
  if (message.message_type === 'image' && message.url) {
    return (
      <a href={message.url} target="_blank" rel="noopener noreferrer">
        {/* eslint-disable-next-line @next/next/no-img-element -- a private link that changes on every visit */}
        <img src={message.url} alt="Photo" className="max-h-64 rounded-lg" />
      </a>
    )
  }
  if (message.message_type === 'image' || message.message_type === 'file') {
    const label = <><FileText className="h-5 w-5 shrink-0" aria-hidden="true" /><span className="break-all">{fileName(message.content)}</span></>
    return message.url
      ? <a href={message.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 underline underline-offset-4">{label}</a>
      : <p className="flex items-center gap-2">{label}</p>
  }
  return <p className="whitespace-pre-wrap break-words">{message.content}</p>
}
