/** Base label set every user gets (colors only, no titles). Bump BASE_LABELS_VERSION to roll out a new set. */
export const BASE_LABELS_VERSION = 1

export const BASE_LABEL_COLORS = ['#94C748', '#F5CD47', '#C9372C', '#9F8FEF', '#0C66E4']

/** Old client-side defaults that were auto-seeded into the DB; removed when unused. */
const LEGACY_DEFAULTS: ReadonlyArray<{ title: string; color: string }> = [
  { title: '', color: '#216E4E' },
  { title: '', color: '#7F5F01' },
  { title: '', color: '#A54800' },
  { title: '', color: '#AE2E24' },
  { title: 'it-tv', color: '#AE2E24' },
  { title: '', color: '#9F8FEF' },
  { title: 'desktop', color: '#0C66E4' },
  { title: 'fly', color: '#0C66E4' },
]

interface LabelLike { id: string; title: string; color: string }

const sameColor = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

/**
 * Decide how to bring a user's labels to the base set:
 * - delete legacy auto-seeded labels that no task references;
 * - create base colors the user doesn't have yet (any remaining label of that color counts).
 * Custom labels and labels used by tasks are never touched.
 */
export function planBaseLabelSync(existing: LabelLike[], usedIds: Set<string>): { deleteIds: string[]; createColors: string[] } {
  const deleteIds = existing
    .filter(l => !usedIds.has(l.id))
    .filter(l => LEGACY_DEFAULTS.some(d => d.title === l.title && sameColor(d.color, l.color)))
    // an untitled label in a base color already is a base label — keep it
    .filter(l => !(l.title === '' && BASE_LABEL_COLORS.some(c => sameColor(c, l.color))))
    .map(l => l.id)
  const kept = existing.filter(l => !deleteIds.includes(l.id))
  const createColors = BASE_LABEL_COLORS.filter(c => !kept.some(l => sameColor(l.color, c)))
  return { deleteIds, createColors }
}
