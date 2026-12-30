import { describe, expect, it } from 'vitest'
import { companies, dataError } from './companies'
import { createSearch, filterResults, searchHint } from './search'

const search = createSearch(companies)
const quillon = 'U91543WB1991PTC100411'

describe('company search with the supplied CSV', () => {
  it('finds each record by its number and every full name on file', () => {
    for (const company of companies) {
      const byNumber = search(company.company_number)
      expect(byNumber).toEqual([{ company, field: 'company_number', match: 'exact' }])
      for (const field of ['name', 'old_name'] as const) {
        if (!company[field]) continue
        const result = search(company[field]).find(r => r.company === company)
        expect(result).toEqual({ company, field, match: 'exact' })
      }
    }
  })

  it('loads every company and preserves duplicate registered names', () => {
    expect(dataError).toBe(false)
    expect(search('   ')).toHaveLength(600)
    const results = search('Manthan Logistics')
    expect(results).toHaveLength(7)
    const twins = filterResults(results, 'Telangana', 'Active')
    expect(twins.map(r => r.company.company_number)).toEqual([
      'U16488TG1997PTC100685', 'U98736TG2000PTC157129',
    ])
    expect(filterResults(results, 'Delhi', '')).toHaveLength(0)
  })

  it('ranks literal current and former names before partial names', () => {
    const results = search('Indrayani Healthcare Private Limited')
    expect(results.map(r => r.field)).toEqual(['name', 'name', 'old_name', 'old_name', 'name'])
    expect(results.map(r => r.match)).toEqual(['exact', 'exact', 'exact', 'exact', 'partial'])
  })

  it('ranks an exact former name above a fuzzy current name, even when filtering', () => {
    const near = { ...companies[0], name: 'Alpa Foods' }
    const exact = { ...companies[1], old_name: 'Alpha Foods', state: near.state }
    const results = createSearch([near, exact])('alpha foods')
    expect(filterResults(results, near.state, '')).toEqual([
      { company: exact, field: 'old_name', match: 'exact' },
      { company: near, field: 'name', match: 'fuzzy' },
    ])
  })

  it('ranks the closest full name ahead of names with extra words', () => {
    const results = search('Manthan Logsitics Private Limited')
    expect(results.map(r => r.company.name)).toEqual([
      ...Array(5).fill('Manthan Logistics Private Limited'),
      'Manthan Logistics India Private Limited',
    ])
    expect(search('Vasundhra Packgaing Limited')[0].company.name).toBe('Vasundhra Packaging Limited')
  })

  it.each([
    ['Chandik Textiles Private Limited', 'Chandika Textiles Private Limited'],
    ['Chandika Textile Private Limited', 'Chandika Textiles Private Limited'],
    ['Bluepea Infra India Limited', 'Bluepeak Infra India Limited'],
  ])('prefers a full name missing one letter over a longer partial match for %s', (query, expected) => {
    expect(search(query)[0].company.name).toBe(expected)
  })

  it('ranks the original spelling first after swapping the first two letters of every name', () => {
    const names = new Set(companies.flatMap(c => [c.name, c.old_name]).filter(Boolean))
    for (const name of names) {
      const typo = name[1] + name[0] + name.slice(2)
      const top = search(typo)[0]
      // The same spelling can belong to multiple companies, even across fields.
      expect(top.company[top.field]).toBe(name)
    }
  })

  it('prefers a closer former name to a current name with an extra legal term', () => {
    const results = search('Devgiri Chemcials Limited')
    expect(results[0]).toMatchObject({
      field: 'old_name', match: 'fuzzy',
      company: { name: 'Lotusfield Chemicals (India) Limited', old_name: 'Devgiri Chemicals Limited' },
    })
    expect(results[1].company.name).toBe('Devgiri Chemicals Private Limited')
    expect(search('Aaorhan Foods Pvt Ltd')[0].field).toBe('old_name')
    expect(search('Indrayani Pacakging India Private Limited')[0].company.name)
      .toBe('Indrayani Packaging India Private Limited')
  })

  it.each(['PvtLtd', 'Pvt. Ltd.', 'P.V.T. L.T.D.', '(P) Ltd', 'Prv Ltd', 'Pvt Ldt', 'Ptv Ltd'])(
    'recognizes %s on a former name', suffix => {
      expect(search('Everline Foods ' + suffix)).toMatchObject([
        { field: 'old_name', company: { company_number: quillon } },
      ])
    })

  it('finds joined abbreviations on all private company names in the CSV', () => {
    for (const company of companies) {
      for (const field of ['name', 'old_name'] as const) {
        const value = company[field]
        if (!/(Private Limited|Pvt Ltd)$/.test(value)) continue
        const joined = value.replace(/(Private Limited|Pvt Ltd)$/, 'PvtLtd').replaceAll(' ', '')
        expect(search(joined).some(r => r.company === company && r.field === field)).toBe(true)
      }
    }
  })

  it.each(['Bluepeak S0ftware', 'Manthan Log1stics', 'M4nthan Logistics', 'Everline F0ods'])(
    'treats a stray digit as a name typo in %s', input => {
      const original = input.replace('0', 'o').replace('1', 'i').replace('4', 'a')
      const hits = search(input)
      expect(hits.map(r => r.company)).toEqual(search(original).map(r => r.company))
      expect(hits.every(r => r.match === 'fuzzy')).toBe(true)
    })

  it('preserves suffix distinctions and expands abbreviations', () => {
    const results = search(' MANTHAN   LOGISTICS Pvt. Ltd. ')
    expect(results.slice(0, 5).every(r => r.company.name === 'Manthan Logistics Private Limited')).toBe(true)
    expect(results[5].match).toBe('partial')
    expect(search('Jaldhara Infra India Private Limited').map(r => r.match)).toEqual(['exact', 'normalized'])
  })

  it.each(['Manthan Logsitics', 'manth log', 'manthanlogistics', 'logistics manthan'])(
    'finds the same seven companies for %s', input => {
      expect(search(input)).toHaveLength(7)
    })

  it.each([
    ['Kaveria Trading', 'Kaveriya Trading'],
    ['Vasundhara Chemicals', 'Vasundhra Chemicals'],
    ['Blue Peak Software', 'Bluepeak Software'],
  ])('finds %s with omitted, added or separated letters', (input, expected) => {
    expect(search(input)[0].company.name).toContain(expected)
  })

  it.each(['Everline Foods', 'Everlien Foods', 'Everline Foods Private Limited'])(
    'retains the explanation for %s', input => {
      expect(search(input)).toMatchObject([{ field: 'old_name', company: { company_number: quillon } }])
    })

  it('returns a company only once even if both names match', () => {
    const numbers = search('Nilgirica').map(r => r.company.company_number)
    expect(numbers.filter(n => n === 'U89543RJ2020PTC122468')).toHaveLength(1)
  })

  it('matches numbers and distinguishes a full number typo from an exact match', () => {
    expect(search('u91543-wb1991 PTC100411')).toMatchObject([{ match: 'exact', company: { company_number: quillon } }])
    expect(search('100411')).toMatchObject([{ match: 'partial', company: { company_number: quillon } }])
    for (const number of ['U91543WB1991PTC100412', 'U91543WB1991PTC10411', 'U91543WB1991PTC1004411']) {
      expect(search(number)).toMatchObject([{ field: 'company_number', match: 'fuzzy', company: { company_number: quillon } }])
    }
    expect(search('100412')).toEqual([])
    for (const truncated of [quillon.slice(1), quillon.slice(0, -1)]) {
      expect(search(truncated)).toMatchObject([{ match: 'fuzzy', company: { company_number: quillon } }])
    }
  })

  it('does not manufacture matches from noise or unrelated words', () => {
    for (const input of ['...', 'xyzqwerty', 'Aarohan Textiles', 'Manthan Packaging', 'Manthan Manthan']) {
      expect(search(input)).toEqual([])
    }
  })

  it('allows a short typo only with enough context', () => {
    for (const text of ['Quillon Ago', 'Quillon Aro', 'Gro Quillon']) {
      expect(search(text).map(r => r.company)).toEqual(search('Quillon Agro').map(r => r.company))
    }
    expect(search('Ago')).toEqual([])
    expect(search('Ago Limited')).toEqual([])
    expect(search('Quillno Ago')).toEqual([])
  })

  it('recognizes a typo in a joined name and ignores accents and invisible separators', () => {
    for (const text of ['manthanlogsitics', 'Mánthan Logistics', 'Man\u200Bthan Logistics']) {
      expect(search(text)).toHaveLength(7)
    }
    expect(search('\u200B')).toHaveLength(600)
  })

  it('matches prefixes on distinct words, not on incidental legal suffixes', () => {
    expect(search('Manthan L')).toEqual(search('Manthan Logistics'))
    expect(search('Aarohan A')).toEqual(search('Aarohan Agro'))
    expect(search('A Aarohan')).toEqual(search('Aarohan Agro'))
    for (const term of ['1', '12', 'Private Limited', 'PvtLtd', 'Limited', 'ltd.']) {
      expect(searchHint(term)).toBeTruthy()
      expect(search(term)).toEqual([])
    }
  })

  it('accepts a pasted CIN label without relaxing partial numbers', () => {
    for (const company of companies) {
      expect(search('CIN: ' + company.company_number)).toEqual([
        { company, field: 'company_number', match: 'exact' },
      ])
    }
    expect(search('cin - u91543 wb 1991 ptc 100411')).toEqual(search(quillon))
    expect(search('CIN: U91543WB1991PTC100412')[0].match).toBe('fuzzy')
    expect(search('CIN: 100412')).toEqual([])
    expect(search('U91543WB1991PTC1004II')).toEqual([])
  })
})
