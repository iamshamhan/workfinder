import {
  cn,
  formatCurrency,
  formatPhoneNumber,
  generateSlug,
  truncate,
  getInitials,
  calculateRating,
  isValidSriLankanPhone,
  formatNumber,
  formatDate,
  getSriLankanPhoneFormat,
} from '@/lib/utils'
import { SRI_LANKAN_DISTRICTS, SRI_LANKAN_PROVINCES } from '@/constants/sri-lanka'

describe('Utility Functions', () => {
  describe('cn (Classnames)', () => {
    test('merges class names correctly', () => {
      expect(cn('px-4', 'py-2')).toBe('px-4 py-2')
      expect(cn('bg-red-500', false && 'hidden', 'text-white')).toBe('bg-red-500 text-white')
      expect(cn('px-2', 'px-4')).toBe('px-4')
    })
  })

  describe('formatCurrency', () => {
    test('formats Sri Lankan Rupees correctly', () => {
      const formatted = formatCurrency(5000, 'LKR')
      expect(formatted).toContain('5,000')
      expect(formatted).toMatch(/LKR|Rs/)
    })
  })

  describe('Sri Lankan Phone validation & formatting', () => {
    test('validates valid Sri Lankan phone numbers', () => {
      expect(isValidSriLankanPhone('0771234567')).toBe(true)
      expect(isValidSriLankanPhone('+94 77 123 4567')).toBe(true)
      expect(isValidSriLankanPhone('94711234567')).toBe(true)
      expect(isValidSriLankanPhone('0712345678')).toBe(true)
    })

    test('rejects invalid phone numbers', () => {
      expect(isValidSriLankanPhone('12345')).toBe(false)
      expect(isValidSriLankanPhone('0112345678')).toBe(false) // Landline prefix not mobile
      expect(isValidSriLankanPhone('abc')).toBe(false)
    })

    test('formats phone numbers into standardized format', () => {
      expect(getSriLankanPhoneFormat('0771234567')).toBe('077 123 4567')
      expect(getSriLankanPhoneFormat('94771234567')).toBe('+94 771 234 567')
    })
  })

  describe('generateSlug', () => {
    test('generates URL-friendly slugs', () => {
      expect(generateSlug('Electrical & Plumbing Services')).toBe('electrical-plumbing-services')
      expect(generateSlug('AC Repair in Colombo 03!')).toBe('ac-repair-in-colombo-03')
      expect(generateSlug('  Multiple   Spaces  ')).toBe('multiple-spaces')
    })
  })

  describe('truncate', () => {
    test('truncates strings exceeding length', () => {
      expect(truncate('Hello World', 5)).toBe('Hello...')
      expect(truncate('Short', 10)).toBe('Short')
    })
  })

  describe('getInitials', () => {
    test('extracts up to 2 uppercase initials', () => {
      expect(getInitials('Sunil Perera')).toBe('SP')
      expect(getInitials('John')).toBe('J')
      expect(getInitials('Mohamed Rizvi Farook')).toBe('MR')
    })
  })

  describe('calculateRating', () => {
    test('returns formatted rating and review count', () => {
      expect(calculateRating(4.8, 12)).toBe('4.8 (12 reviews)')
      expect(calculateRating(0, 0)).toBe('No reviews')
    })
  })
})

describe('Sri Lankan Data Constants', () => {
  test('contains all 25 districts', () => {
    expect(SRI_LANKAN_DISTRICTS).toHaveLength(25)
    const districtIds = SRI_LANKAN_DISTRICTS.map((d) => d.id)
    expect(districtIds).toContain('colombo')
    expect(districtIds).toContain('kandy')
    expect(districtIds).toContain('galle')
    expect(districtIds).toContain('jaffna')
    expect(districtIds).toContain('gampaha')
  })

  test('contains all 9 provinces', () => {
    expect(SRI_LANKAN_PROVINCES).toHaveLength(9)
    expect(SRI_LANKAN_PROVINCES).toContain('Western')
    expect(SRI_LANKAN_PROVINCES).toContain('Central')
    expect(SRI_LANKAN_PROVINCES).toContain('Southern')
    expect(SRI_LANKAN_PROVINCES).toContain('Northern')
  })
})
