// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from './App'

afterEach(() => {
  cleanup()
  window.history.replaceState(null, '', '/')
})

it('explains an old name and copies the current company number', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.keyboard('/')
  await user.keyboard('Everline Foods')
  expect(screen.getByText('Quillon Agro India Private Limited')).toBeTruthy()
  expect(screen.getByText('Matched former name')).toBeTruthy()
  expect(screen.getByRole('table').textContent).toContain('Everline Foods Pvt Ltd')
  await user.click(screen.getByRole('button', { name: /Copy company number/ }))
  expect(await navigator.clipboard.readText()).toBe('U91543WB1991PTC100411')
})

it('restores filters from the URL and explains when they hide matches', async () => {
  window.history.replaceState(null, '', '/?q=Manthan+Logistics&state=Telangana&status=Active')
  const user = userEvent.setup()
  render(<App />)
  expect(screen.getByText('2 companies')).toBeTruthy()
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3)
  await user.selectOptions(screen.getByLabelText('State'), 'Delhi')
  expect(screen.getByText('No matches with these filters')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Show all 7 matches' }))
  expect(screen.getByText('7 companies')).toBeTruthy()
  expect(window.location.search).toBe('?q=Manthan+Logistics')
})

it('labels a number typo and provides recovery for a real empty result', async () => {
  const user = userEvent.setup()
  render(<App />)
  const input = screen.getByRole('searchbox')
  await user.type(input, 'U91543WB1991PTC100412')
  expect(screen.getByText('Similar company number')).toBeTruthy()
  await user.clear(input)
  await user.type(input, 'xyzqwerty')
  expect(screen.getByText(/No companies found/)).toBeTruthy()
  await user.keyboard('{Escape}')
  expect(screen.getByText('600 companies')).toBeTruthy()
})

it('returns to the first page when the query changes', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getAllByRole('button', { name: 'Next page' })[0])
  expect(screen.getAllByText('Page 2 of 30').length).toBeGreaterThan(0)
  await user.type(screen.getByRole('searchbox'), 'Manthan Logsitics')
  expect(screen.getByText('7 companies')).toBeTruthy()
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(8)
})

it('warns when only similar companies remain and can restore the exact result', async () => {
  window.history.replaceState(null, '', '/?q=Manthan+Logistics+Limited&state=Telangana&status=Active')
  const user = userEvent.setup()
  render(<App />)
  expect(screen.getByText('2 companies')).toBeTruthy()
  expect(screen.getByText(/The exact match is outside your filters/)).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Show all matches' }))
  expect(screen.getByText('7 companies')).toBeTruthy()
  expect(screen.queryByText(/outside your filters/)).toBeNull()
  expect(within(screen.getByRole('table')).getAllByRole('row')[1].textContent)
    .toContain('Manthan Logistics Limited')
  expect(window.location.search).toBe('?q=Manthan+Logistics+Limited')
})

it('explains hidden old-name and number matches even when no other companies match', async () => {
  window.history.replaceState(null, '', '/?q=Everline+Foods+Pvt+Ltd&state=Delhi')
  const user = userEvent.setup()
  render(<App />)
  expect(screen.getByText('The exact match is outside your filters')).toBeTruthy()
  const input = screen.getByRole('searchbox')
  await user.clear(input)
  await user.type(input, 'CIN: U91543WB1991PTC100411')
  expect(screen.getByText('The exact match is outside your filters')).toBeTruthy()
})

it('suggests a more specific query for legal suffixes or very short numbers', async () => {
  const user = userEvent.setup()
  render(<App />)
  const input = screen.getByRole('searchbox')
  await user.type(input, 'Ltd')
  expect(screen.getByText(/Add a distinctive word/)).toBeTruthy()
  await user.clear(input)
  await user.type(input, '1')
  expect(screen.getByText(/at least three characters/)).toBeTruthy()
})

it('highlights meaningful prefixes without marking every L in the results', () => {
  window.history.replaceState(null, '', '/?q=Manthan+L')
  render(<App />)
  const marks = screen.getByRole('table').querySelectorAll('mark')
  expect(Array.from(marks, mark => mark.textContent)).toEqual(Array(7).fill('Manthan'))
})

it('offers navigation at both ends of the list', async () => {
  const user = userEvent.setup()
  render(<App />)
  const next = screen.getAllByRole('button', { name: 'Next page' })
  expect(next).toHaveLength(2)
  await user.click(next[0])
  expect(screen.getAllByText('Page 2 of 30')).toHaveLength(2)
  await user.click(screen.getAllByRole('button', { name: 'Previous page' })[1])
  expect(screen.getAllByText('Page 1 of 30')).toHaveLength(2)
})

it('shortens the empty state without changing a long pasted query', () => {
  const query = 'X'.repeat(320)
  window.history.replaceState(null, '', '/?q=' + query)
  render(<App />)
  expect(screen.getByDisplayValue(query)).toBeTruthy()
  expect(screen.getByText(/No companies found/).textContent).toBe(
    'No companies found for “' + 'X'.repeat(36) + '…”')
})
