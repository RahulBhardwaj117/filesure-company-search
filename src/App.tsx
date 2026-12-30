import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Info, Search, SearchX, X } from 'lucide-react'
import { companies, dataError, states, statuses } from './companies'
import { createSearch, filterResults, hiddenExactCount, searchHint } from './search'
import ResultsTable from './ResultsTable'

const search = createSearch(companies)
const pageSize = 20

function queryPreview(text: string) {
  const characters = Array.from(text.trim())
  return characters.length > 36 ? characters.slice(0, 36).join('') + '…' : text.trim()
}

function initialFilters() {
  const params = new URLSearchParams(window.location.search)
  const state = params.get('state') ?? ''
  const status = params.get('status') ?? ''
  return {
    q: params.get('q') ?? '',
    state: states.includes(state) ? state : '',
    status: statuses.includes(status) ? status : '',
  }
}

export default function App() {
  const [filters, setFilters] = useState(initialFilters)
  const [page, setPage] = useState(1)
  const input = useRef<HTMLInputElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const { q, state, status } = filters
  const matches = useMemo(() => search(q), [q])
  const results = filterResults(matches, state, status)
  const start = (page - 1) * pageSize
  const pages = Math.ceil(results.length / pageSize)
  const filtered = Boolean(state || status)
  const hidden = hiddenExactCount(matches, results)
  const warning = hidden === 1 ? 'The exact match is outside your filters' :
    hidden + ' exact matches are outside your filters'

  function update(changes: Partial<typeof filters>) {
    setFilters({ ...filters, ...changes })
    setPage(1)
  }

  function clearQuery() {
    update({ q: '' })
    input.current?.focus()
  }

  function clearFilters() {
    update({ state: '', status: '' })
  }

  useEffect(() => {
    const url = new URL(window.location.href)
    for (const [key, value] of Object.entries(filters)) {
      if (value) url.searchParams.set(key, value)
      else url.searchParams.delete(key)
    }
    window.history.replaceState(null, '', url)
  }, [filters])

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if (event.key !== '/' || event.ctrlKey || event.altKey || event.metaKey) return
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
      event.preventDefault()
      input.current?.focus()
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])

  function changePage(next: number) {
    setPage(next)
    const title = heading.current
    if (title && title.getBoundingClientRect().top < 0) {
      title.focus({ preventScroll: true })
      title.scrollIntoView({ block: 'start' })
    }
  }

  const pagination = pages > 1 && (
    <div className="flex items-center gap-1 text-sm text-slate-600">
      <span aria-live="polite" className="tabular-nums sm:mr-2">
        <span className="sr-only sm:not-sr-only">Page {page} of {pages}</span>
        <span aria-hidden="true" className="mr-1 text-xs sm:hidden">{page} / {pages}</span>
      </span>
      <button className="page-button" aria-label="Previous page" disabled={page === 1}
        onClick={() => changePage(page - 1)}><ChevronLeft size={17} /></button>
      <button className="page-button" aria-label="Next page" disabled={page === pages}
        onClick={() => changePage(page + 1)}><ChevronRight size={17} /></button>
    </div>
  )

  return (
    <>
      <header className="border-b border-slate-200">
        <div className="container-width flex h-15 items-center gap-2.5 sm:h-17">
          <img width="27" height="30" src="/filesure.svg" alt="" />
          <span className="text-[24px] font-bold tracking-[-0.045em]">FileSure</span>
          <span className="ml-auto text-xs text-slate-500 sm:text-sm">Fictional company data</span>
        </div>
      </header>
      <main className="container-width pt-7 pb-12 sm:pt-10">
        <h1 className="text-2xl font-bold tracking-tight sm:text-[30px] sm:leading-9">Company search</h1>
        <p id="help" className="mt-1.5 text-[15px] leading-relaxed text-slate-600 sm:text-base">
          Search by current name, former name or company number
        </p>

        {dataError ? (
          <div role="alert" className="empty-state">
            <h2>Couldn’t load the company list</h2>
            <button className="text-link" onClick={() => window.location.reload()}>Try again</button>
          </div>
        ) : (
          <>
            <div role="search" className="mt-5">
              <div className="search-box">
                <Search className="shrink-0 text-slate-500" size={23} />
                <input ref={input} type="search" aria-label="Search companies" aria-describedby="help"
                  autoComplete="off" spellCheck={false} value={q} placeholder="e.g. Manthan Logistics"
                  className="h-full min-w-0 flex-1 text-base outline-none placeholder:text-slate-500 sm:text-lg"
                  onChange={event => update({ q: event.target.value })}
                  onKeyDown={event => {
                    if (event.key === 'Escape') {
                      event.preventDefault()
                      clearQuery()
                    }
                  }} />
                {q ? (
                  <button className="icon-button" aria-label="Clear search" onClick={clearQuery}><X size={21} /></button>
                ) : (
                  <kbd className="mr-1 hidden rounded border border-slate-200 px-2 py-0.5 font-sans text-sm text-slate-500 sm:block">/</kbd>
                )}
              </div>

              <div className="mt-4 grid grid-cols-[1fr_1.18fr] items-center gap-2 sm:flex sm:gap-3">
                <Filter label="State" options={states} value={state} onChange={state => update({ state })} />
                <Filter label="Status" options={statuses} value={status} onChange={status => update({ status })} />
                {filtered && (
                  <button className={'text-link justify-self-start sm:ml-1 sm:block ' + (pages > 1 ? 'col-span-2' : 'hidden')}
                    onClick={clearFilters}>Clear filters</button>
                )}
              </div>
            </div>

            <section aria-label="Company results" className="mt-7 sm:mt-9">
              <div className="mb-3 flex min-h-8 flex-wrap items-center justify-between gap-2 sm:mb-4">
                <h2 ref={heading} tabIndex={-1} aria-live="polite" aria-atomic="true"
                  className="scroll-mt-4 text-lg font-bold tracking-tight outline-none sm:text-xl">
                  {results.length} {results.length === 1 ? 'company' : 'companies'}
                </h2>
                {filtered && pages <= 1 && <button className="text-link sm:hidden" onClick={clearFilters}>Clear filters</button>}
                {pagination}
              </div>

              {hidden > 0 && results.length > 0 && (
                <div role="status" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-slate-800">
                  <div className="flex flex-1 items-start gap-2 max-sm:basis-full">
                    <Info size={17} className="mt-0.5 shrink-0 text-blue-700" />
                    <span>{warning}. Showing similar companies.</span>
                  </div>
                  <button className="text-link max-sm:ml-6" onClick={clearFilters}>Show all matches</button>
                </div>
              )}
              {results.length ? (
                <ResultsTable results={results.slice(start, start + pageSize)} query={q} />
              ) : (
                <EmptyResults query={q} count={matches.length} warning={hidden ? warning : ''}
                  onReset={matches.length ? clearFilters : clearQuery} />
              )}
              {pages > 1 && (
                <div className="mt-5 flex justify-center sm:justify-end">{pagination}</div>
              )}
            </section>
          </>
        )}
      </main>
    </>
  )
}

function EmptyResults({ query, count, warning, onReset }: {
  query: string
  count: number
  warning: string
  onReset: () => void
}) {
  const hint = searchHint(query)
  let title = hint ? 'Refine your search' : 'No companies found for “' + queryPreview(query) + '”'
  let detail = hint || 'Check the spelling, use fewer words or try a company number.'
  let action = 'Clear search'

  if (count > 0) {
    title = warning || 'No matches with these filters'
    detail = count === 1 ? '1 company matches without filters.' : count + ' companies match without filters.'
    action = count === 1 ? 'Show the match' : 'Show all ' + count + ' matches'
  }

  return (
    <div className="empty-state" role="status">
      <SearchX aria-hidden="true" size={30} className="text-slate-400" />
      <h3>{title}</h3>
      <p>{detail}</p>
      <button className="text-link" onClick={onReset}>{action}</button>
    </div>
  )
}

function Filter({ label, options, value, onChange }: {
  label: 'State' | 'Status'
  options: string[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="relative min-w-0">
      <select aria-label={label} className="filter" value={value} onChange={event => onChange(event.target.value)}>
        <option value="">{label === 'State' ? 'All states' : 'All statuses'}</option>
        {options.map(option => <option key={option}>{option}</option>)}
      </select>
      <ChevronDown size={17} className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 text-slate-600 sm:right-3" />
    </div>
  )
}
