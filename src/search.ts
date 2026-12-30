import type { Company } from './companies'

// A complete name with one typo is stronger evidence than a few matching prefixes.
const priority = ['exact', 'normalized', 'fullTypo', 'partial', 'fuzzy'] as const
type Rank = typeof priority[number]
type Match = Exclude<Rank, 'fullTypo'>
type Field = 'name' | 'old_name' | 'company_number'

export interface SearchResult {
  company: Company
  field: Field
  match: Match
}

function prepareName(value: string) {
  const literal = value.replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').trim().toLowerCase().replace(/\s+/g, ' ')
  const words = literal
    .normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/\bp\.\s*v\.\s*t\b/g, 'pvt')
    .replace(/\bl\.\s*t\.\s*d\b/g, 'ltd')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/(?:pvt|private)(?:ltd|limited)\s*$/, ' private limited')
    .replace(/\b(?:p|prv) (?=ltd\b|limited\b)/g, 'private ')
    .replace(/\bpvt\b/g, 'private')
    .replace(/\bltd\b/g, 'limited')
    .trim().split(' ').filter(Boolean)

  return { literal, words, compact: words.join('') }
}

// At the first difference, try a missing, extra, replaced or swapped character.
function oneTypo(a: string, b: string) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i)
  if (b.length > a.length) return b.slice(i + 1) === a.slice(i)
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
}

type Name = ReturnType<typeof prepareName>
type Fit = { match: Rank; extraWords: number }
const generic = new Set(['india', 'private', 'limited'])

// A single stray digit in a name (e.g. F0ods) is a possible spelling error.
export function numberFragment(input: string) {
  const value = input.trim().toUpperCase()
  const label = /^CIN(?:\b|(?=[UL]\d))(?:\s+(?:NO|NUMBER)\b)?/
  const fragment = value.replace(label, '').replace(/[^A-Z0-9]/g, '')
  if (label.test(value) || /^(?:[UL]?\d+|P[LT]C\d*)$/.test(fragment) || /\d.*\d/.test(fragment)) {
    return fragment
  }
}

function prepareQuery(input: string) {
  const name = prepareName(input)
  const number = numberFragment(input)
  let hint = ''
  if (number !== undefined && (number.length < 3 || !/\d/.test(number))) {
    hint = 'Enter at least three characters of the company number, including a digit.'
  } else if (name.words.length && name.words.every(word => generic.has(word))) {
    hint = 'Add a distinctive word from the company name, such as Manthan or Logistics.'
  }
  const hasContext = name.words.length > 1 && name.words.some(w => w.length >= 4 && !generic.has(w))
  // Reserve a complete word before a shorter prefix can consume it, e.g. "A Aarohan".
  const words = name.words.sort((a, b) => b.length - a.length)
  return { ...name, words, number, hint, hasContext }
}

export function searchHint(input: string) {
  return prepareQuery(input).hint
}

// A closer spelling of a former name beats a current name with extra words.
function compareFit(a: Fit, b: Fit) {
  return priority.indexOf(a.match) - priority.indexOf(b.match) || a.extraWords - b.extraWords
}

function matchName(name: Name, query: ReturnType<typeof prepareQuery>): Fit | undefined {
  if (name.literal === query.literal) return { match: 'exact', extraWords: 0 }
  if (name.compact === query.compact) return { match: 'normalized', extraWords: 0 }
  const extraWords = Math.max(0, name.words.length - query.words.length)
  if (name.compact.startsWith(query.compact)) return { match: 'partial', extraWords }
  if (query.compact.length >= 4 && oneTypo(name.literal, query.literal)) {
    return { match: 'fullTypo', extraWords: 0 }
  }
  // Check joined inputs like "manthanlogsitics" at complete word boundaries.
  if (query.words.length === 1 && query.compact.length >= 4) {
    let prefix = name.words[0]
    for (let i = 1; i < name.words.length; i++) {
      prefix += name.words[i]
      if (oneTypo(query.compact, prefix)) {
        return { match: 'fuzzy', extraWords: name.words.length - i - 1 }
      }
    }
  }

  // Consume each word once. A short prefix like "L" should find Logistics, not Limited.
  if (query.words.length > name.words.length) return undefined
  const remaining = [...name.words]
  let typo = false
  for (const word of query.words) {
    let index = remaining.findIndex(part =>
      part.startsWith(word) && (word.length >= 3 || !generic.has(part)))
    if (index === -1) {
      if (typo || word.length < (query.hasContext ? 3 : 4)) return undefined
      index = remaining.findIndex(part => oneTypo(word, part) ||
        (part === 'private' && oneTypo(word, 'pvt')) ||
        (part === 'limited' && oneTypo(word, 'ltd')))
      if (index === -1) return undefined
      typo = true
    }
    remaining.splice(index, 1)
  }
  return { match: typo ? 'fuzzy' : 'partial', extraWords }
}

function matchNumber(number: string, query: string): Match | undefined {
  if (number === query) return 'exact'
  // A missing first or last character also deserves the similar-number warning.
  if (query.length >= number.length - 1 && oneTypo(number, query)) return 'fuzzy'
  if (number.includes(query)) return 'partial'
}

export function createSearch(companies: Company[]) {
  const index = companies.map(company => ({
    company,
    current: prepareName(company.name),
    former: company.old_name ? prepareName(company.old_name) : null,
  })).sort((a, b) => a.company.name.localeCompare(b.company.name) ||
    a.company.company_number.localeCompare(b.company.company_number))

  return function search(input: string): SearchResult[] {
    const query = prepareQuery(input)
    if (!query.literal) return index.map(({ company }) => ({ company, field: 'name', match: 'partial' }))
    if (query.hint || !query.compact) return []

    const results: (Fit & { company: Company; field: Field })[] = []

    for (const { company, current, former } of index) {
      if (query.number !== undefined) {
        const match = matchNumber(company.company_number, query.number)
        if (match) results.push({ company, field: 'company_number', match, extraWords: 0 })
      } else {
        const name = matchName(current, query)
        const old = former && matchName(former, query)
        // Pick the best reason per number. A current name wins an equal match.
        if (old && (!name || compareFit(old, name) < 0)) {
          results.push({ company, field: 'old_name', ...old })
        } else if (name) {
          results.push({ company, field: 'name', ...name })
        }
      }
    }

    // Stable sorting retains the alphabetical order within each tier.
    results.sort((a, b) => compareFit(a, b) || Number(a.field === 'old_name') - Number(b.field === 'old_name'))
    return results.map(({ company, field, match }) => ({
      company, field, match: match === 'fullTypo' ? 'fuzzy' : match,
    }))
  }
}

export function filterResults(results: SearchResult[], state: string, status: string) {
  return results.filter(({ company }) =>
    (!state || company.state === state) && (!status || company.status === status))
}

// Warn only if the entire best group of full matches is missing after filtering.
export function hiddenExactCount(matches: SearchResult[], visible: SearchResult[]) {
  const best = matches[0]?.match
  if (best !== 'exact' && best !== 'normalized') return 0
  if (visible[0]?.match === best) return 0
  return matches.filter(result => result.match === best).length
}
