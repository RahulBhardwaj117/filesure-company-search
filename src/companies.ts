import Papa from 'papaparse'
import csv from './companies.csv?raw'

export interface Company {
  company_number: string
  name: string
  old_name: string
  state: string
  incorporated: string
  status: string
  paid_up_capital_inr: string
}

// Vite bundles the CSV as text. Parse it once and keep the original display values.
const { data, errors } = Papa.parse<Company>(csv, {
  header: true,
  skipEmptyLines: 'greedy',
  transform: value => value.trim(),
})

const numbers = new Set(data.map(row => row.company_number))
export const dataError = errors.length > 0 || data.length === 0 ||
  numbers.size !== data.length ||
  data.some(row => !row.company_number || !row.name || !row.state || !row.status ||
    !Number.isFinite(Date.parse(row.incorporated)) || row.old_name === undefined)

export const companies = dataError ? [] : data
export const states = [...new Set(companies.map(row => row.state))].sort()
export const statuses = [...new Set(companies.map(row => row.status))].sort()
