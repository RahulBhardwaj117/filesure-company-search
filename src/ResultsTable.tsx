import { useEffect, useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { numberFragment, type SearchResult } from './search'

const date = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
})

const statusStyles: Record<string, string> = {
  Active: 'bg-green-50 text-green-800',
  Amalgamated: 'bg-blue-50 text-blue-800',
  'Strike Off': 'bg-red-50 text-red-800',
  'Under Liquidation': 'bg-amber-50 text-amber-900',
}

function CopyNumber({ number }: { number: string }) {
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 1800)
    return () => clearTimeout(timer)
  }, [message])

  async function copy() {
    try {
      await navigator.clipboard.writeText(number)
      setMessage('Copied')
    } catch {
      setMessage('Select the number to copy it')
    }
  }

  return (
    <button className="icon-button relative" aria-label={'Copy company number ' + number}
      title="Copy company number" onClick={copy}>
      {message === 'Copied' ? <Check size={16} className="text-green-700" /> : <Copy size={15} />}
      <span role="status" className="absolute bottom-full rounded bg-slate-900 px-2 py-1 text-xs whitespace-nowrap text-white empty:hidden">
        {message}
      </span>
    </button>
  )
}

// Highlight meaningful word prefixes, or the contiguous fragment of a company number.
function highlight(text: string, query: string) {
  const number = numberFragment(query)
  const words = query.match(/[a-z0-9]{2,}/gi)
  if (!number && !words) return text
  const pattern = number || '\\b(?:' + words?.sort((a, b) => b.length - a.length).join('|') + ')'
  const parts = text.split(new RegExp('(' + pattern + ')', 'gi'))
  return parts.map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part)
}

export default function ResultsTable({ results, query }: { results: SearchResult[], query: string }) {
  return (
    <table className="results" aria-label="Companies">
      <thead>
        <tr>
          <th scope="col">Company</th>
          <th scope="col">Company number</th>
          <th scope="col">State</th>
          <th scope="col">Incorporated</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>
        {results.map(({ company, field, match }) => {
          const { company_number, name, old_name, state, incorporated, status } = company
          const former = field === 'old_name'
          const fuzzy = match === 'fuzzy'
          return (
            <tr key={company_number}>
              <td className="company">
                <div className="text-[15px] font-semibold tracking-[-0.012em] text-slate-950">
                  {field === 'name' && !fuzzy ? highlight(name, query) : name}
                </div>
                {fuzzy && !former && (
                  <div className="match-note">{field === 'name' ? 'Similar name' : 'Similar company number'}</div>
                )}
                {old_name && (
                  <div className="mt-1 text-[13px] leading-5 text-slate-600">
                    {former ? (
                      <>
                        <span className="font-medium text-blue-700">{fuzzy ? 'Similar former name' : 'Matched former name'}</span>
                        {' · '}{highlight(old_name, query)}
                      </>
                    ) : 'Formerly ' + old_name}
                  </div>
                )}
              </td>
              <td className="identifier">
                <div className="flex items-center gap-1 whitespace-nowrap">
                  <span className="font-mono text-[13px] text-slate-900 select-all">
                    {field === 'company_number' && !fuzzy ? highlight(company_number, query) : company_number}
                  </span>
                  <CopyNumber number={company_number} />
                </div>
              </td>
              <td className="state">{state}</td>
              <td className="date"><time dateTime={incorporated}>{date.format(new Date(incorporated))}</time></td>
              <td className="status">
                <span className={'badge ' + (statusStyles[status] ?? 'bg-slate-100 text-slate-700')}>
                  <span className="size-1.5 rounded-full bg-current" />{status}
                </span>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
