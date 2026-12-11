// "Merge in" details read from a bag photo into an existing journal entry.
// Blank fields are filled; anything the user already entered is kept, and a
// different or extra value from the photo becomes a suggestion they can accept.

import type { ExtractedCoffeeData } from '@/app/actions/image-extract'

export interface MergeBase {
  coffeeName: string
  roasterName: string
  origins: string[]
  varieties: string[]
  processes: string[]
  flavorNotes: string[]
  notes: string
}

export type MergeField = keyof MergeBase

export const MERGE_LABEL: Record<MergeField, string> = {
  coffeeName: 'Coffee name',
  roasterName: 'Roaster',
  origins: 'Origin',
  varieties: 'Variety',
  processes: 'Process',
  flavorNotes: 'Flavour notes',
  notes: 'Notes',
}

/** Something the photo filled in (the field was blank). */
export interface MergeFill { field: MergeField; value: string }

/**
 * Something the photo says that differs from the entry:
 * replace a text field, add list items, or append to the notes.
 */
export interface MergeSuggestion {
  field: MergeField
  mode: 'replace' | 'add' | 'append'
  current: string
  value: string | string[]
}

export interface MergeResult { base: MergeBase; filled: MergeFill[]; suggestions: MergeSuggestion[] }

const BLANKS = new Set(['', 'unknown', 'na', 'n/a', 'none', '-'])
export const isBlank = (s: string | null | undefined) => !s || BLANKS.has(s.trim().toLowerCase())
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
const clean = (list: string[] | null | undefined) => {
  const out: string[] = []
  for (const raw of list ?? []) {
    const v = raw.trim()
    if (!isBlank(v) && !out.some(o => norm(o) === norm(v))) out.push(v)
  }
  return out
}

const TEXT: ('coffeeName' | 'roasterName')[] = ['coffeeName', 'roasterName']
const LISTS: ('origins' | 'varieties' | 'processes' | 'flavorNotes')[] = ['origins', 'varieties', 'processes', 'flavorNotes']

function photoValues(d: ExtractedCoffeeData) {
  return {
    coffeeName: d.coffee_name?.trim() ?? '',
    roasterName: d.roaster_name?.trim() ?? '',
    origins: clean(d.origin_country),
    varieties: clean(d.variety),
    processes: clean(d.process),
    flavorNotes: clean(d.flavor_notes),
    notes: d.notes?.trim() ?? '',
  }
}

export function mergeExtraction(current: MergeBase, d: ExtractedCoffeeData): MergeResult {
  const p = photoValues(d)
  const base: MergeBase = { ...current, origins: clean(current.origins), varieties: clean(current.varieties), processes: clean(current.processes), flavorNotes: clean(current.flavorNotes) }
  const filled: MergeFill[] = []
  const suggestions: MergeSuggestion[] = []

  for (const f of TEXT) {
    const photo = p[f]
    if (isBlank(photo)) continue
    if (isBlank(base[f])) { base[f] = photo; filled.push({ field: f, value: photo }) }
    else if (norm(base[f]) !== norm(photo)) suggestions.push({ field: f, mode: 'replace', current: base[f], value: photo })
  }

  for (const f of LISTS) {
    const photo = p[f]
    if (photo.length === 0) continue
    if (base[f].length === 0) { base[f] = photo; filled.push({ field: f, value: photo.join(', ') }) }
    else {
      const extra = photo.filter(v => !base[f].some(b => norm(b) === norm(v)))
      if (extra.length > 0) suggestions.push({ field: f, mode: 'add', current: base[f].join(', '), value: extra })
    }
  }

  if (!isBlank(p.notes)) {
    if (isBlank(base.notes)) { base.notes = p.notes; filled.push({ field: 'notes', value: p.notes }) }
    else if (!norm(base.notes).includes(norm(p.notes))) suggestions.push({ field: 'notes', mode: 'append', current: base.notes, value: p.notes })
  }

  return { base, filled, suggestions }
}

/** Accept one suggestion. */
export function applySuggestion(b: MergeBase, s: MergeSuggestion): MergeBase {
  switch (s.mode) {
    case 'replace': return { ...b, [s.field]: s.value as string }
    case 'add': return { ...b, [s.field]: clean([...(b[s.field] as string[]), ...(s.value as string[])]) }
    case 'append': return { ...b, notes: b.notes.trim() ? `${b.notes.trim()}\n${s.value as string}` : (s.value as string) }
  }
}

/** How a suggestion reads in the review list. */
export function describeSuggestion(s: MergeSuggestion): string {
  if (s.mode === 'replace') return `Photo says “${s.value as string}” (you have “${s.current}”)`
  if (s.mode === 'add') return `Photo also lists ${(s.value as string[]).join(', ')}`
  return `Photo has more detail: “${s.value as string}”`
}
