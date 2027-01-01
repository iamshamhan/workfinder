import type { Metadata } from 'next'
import { Messages } from '@/components/messaging/Messages'

export const metadata: Metadata = { title: 'Messages' }

export default function MessagesPage({ searchParams }: PageProps<'/dashboard/provider/messages'>) {
  return <Messages role="provider" searchParams={searchParams} />
}
