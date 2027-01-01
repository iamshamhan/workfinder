const SIGN_COLOURS = [
  'bg-accent-400 text-secondary-900',
  'bg-primary-600 text-white',
  'bg-[#b3341f] text-white',
  'bg-[#1d4f91] text-white',
  'bg-primary-100 text-primary-900',
]

const SLUG_ORDER = [
  'electrical', 'plumbing', 'cleaning', 'construction', 'repairs', 'transport', 'education', 'technology',
  'beauty', 'events', 'painting', 'gardening', 'hvac', 'automotive', 'photography',
]
// Spread so that neighbours differ in both the five and the two column grids.
const COLOUR_ORDER = [0, 1, 4, 2, 3, 1, 3, 0, 4, 2, 2, 1, 3, 0, 4]

/** Each trade keeps one painted-sign colour everywhere it appears. */
export function signColour(slug?: string) {
  const index = SLUG_ORDER.indexOf(slug ?? '')
  return SIGN_COLOURS[index === -1 ? 4 : COLOUR_ORDER[index]]
}
