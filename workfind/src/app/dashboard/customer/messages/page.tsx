import type { Metadata } from 'next'
import { Messages } from '@/components/messaging/Messages'

export const metadata: Metadata = { title: 'Messages' }

export default function MessagesPage({ searchParams }: PageProps<'/dashboard/customer/messages'>) {
  return <Messages role="customer" searchParams={searchParams} />
}
