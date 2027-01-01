import { SRI_LANKAN_DISTRICTS } from '@/constants/sri-lanka'
import { formatCurrency } from '@/lib/utils'

export const PRICING_LABELS: Record<string, string> = {
  fixed: 'Fixed price',
  starting_from: 'Starting price',
  hourly: 'Per hour',
  daily: 'Per day',
  negotiable: 'Negotiable',
  quotation: 'Quote on request',
}

export const DELIVERY_LABELS: Record<string, string> = {
  business_location: 'At their premises',
  customer_location: 'Comes to you',
  remote: 'Online',
  multiple_locations: 'Several locations',
}

export function districtName(id: string | null | undefined) {
  return SRI_LANKAN_DISTRICTS.find((district) => district.id === id)?.name ?? id ?? ''
}

export function placeName(city: string | null | undefined, district: string | null | undefined) {
  const name = districtName(district)
  return [city, name === city ? '' : name].filter(Boolean).join(', ')
}

export function priceLabel(amount: number | null, pricingType: string, currency = 'LKR') {
  if (!amount) return pricingType === 'negotiable' ? 'Negotiable' : 'Ask for a quote'
  const price = formatCurrency(Number(amount), currency)
  if (pricingType === 'starting_from') return `From ${price}`
  if (pricingType === 'hourly') return `${price} an hour`
  if (pricingType === 'daily') return `${price} a day`
  return price
}

/** Turns a local or international Sri Lankan number into a WhatsApp link. */
export function whatsappLink(phone: string | null | undefined, text?: string) {
  const digits = (phone ?? '').replace(/\D/g, '')
  if (!digits) return null
  const number = digits.startsWith('94') ? digits : `94${digits.replace(/^0/, '')}`
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

export const URGENCY_LABELS: Record<string, string> = {
  low: 'No rush',
  normal: 'In the next few weeks',
  high: 'Within a week',
  urgent: 'As soon as possible',
}

export const CONTACT_LABELS: Record<string, string> = {
  in_app: 'Message on WorkFind',
  call: 'Phone call',
  whatsapp: 'WhatsApp',
  email: 'Email',
}

export const REPORT_REASONS: Record<string, string> = {
  fraud: 'Fraud or a scam',
  fake_profile: 'Fake profile',
  misleading_information: 'Misleading information',
  poor_service: 'Poor service',
  harassment: 'Harassment',
  inappropriate_content: 'Offensive content',
  spam: 'Spam',
  other: 'Something else',
}

export function budgetLabel(min: number | null, max: number | null) {
  if (min && max) return Number(min) === Number(max) ? formatCurrency(Number(min)) : `${formatCurrency(Number(min))} to ${formatCurrency(Number(max))}`
  if (max) return `Up to ${formatCurrency(Number(max))}`
  if (min) return `From ${formatCurrency(Number(min))}`
  return 'Not decided'
}

export const toOptions = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }))

/** Today's date in Sri Lanka as YYYY-MM-DD, the form date fields use. */
export const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Colombo' })
