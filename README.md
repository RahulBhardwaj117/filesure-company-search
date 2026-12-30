# FileSure company search

Find a company by its registered name, a former name or its company number. This demo uses 600 fictional companies. It runs entirely in the browser with React, TypeScript, Tailwind CSS and Vite.

## Try it

| Search | What to look for |
| --- | --- |
| `Manthan Logsitics Private Limited` | Despite the swapped letters, the five matching registrations appear above the longer name containing “India”. |
| `Everline Foods` | Quillon Agro India Private Limited appears with its former name and an explanation. |
| `Manthan Logistics Limited` | Select Telangana and Active. Two similar companies remain, and a notice lets you restore the exact match in Kerala. |
| `U91543WB1991PTC100412` | The closest number ends in 411. The result is labelled “Similar company number”. |
| `Aarohan Textiles` | No record matches both words. The empty state offers ways to adjust the query. |

Press `/` to focus the search box and `Esc` to clear it. The URL preserves the query and filters, so you can share a search.

## Run locally

Tested with Node.js 22.20 and npm 10. From the repository root, run

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. No API keys, database or environment variables are required.

| Command | Purpose |
| --- | --- |
| `npm test` | Run the Vitest search and React Testing Library interaction tests. |
| `npm run build` | Type-check the project and build the static site in `dist/`. |
| `npm run preview` | Serve the production build locally. |

## How the search works

**Data and identity.** [companies.ts](src/companies.ts) parses the [CSV](src/companies.csv) once with Papa Parse. The 600 rows contain only 424 distinct registered names. Two companies can even share a name, state and status. Each result keeps its unique company number and shows its incorporation date to help users tell them apart.

**Matching.** [search.ts](src/search.ts) prepares searchable forms of both names while keeping the original values for display. It handles case, punctuation, spacing, accents and common abbreviations such as `Pvt Ltd`. Each field is evaluated separately, so words from unrelated current and former names cannot combine into a match.

**Ranking.** Exact matches come first, followed by equivalent normalized names, full names one typo away, partial matches and other spelling corrections. Within a tier, fewer extra words rank higher. The current name wins a tie with a former name. The best match per company carries its reason into the UI.

**Filters and presentation.** [App.tsx](src/App.tsx) applies state and status together after ranking, then paginates the results. Comparing the filtered and unfiltered lists distinguishes a missing company from one hidden by filters. [ResultsTable.tsx](src/ResultsTable.tsx) displays the same information in a desktop table and stacked mobile rows.

## Trade-offs

- A linear scan is fast enough for this small, static directory. The CSV ships with the site and is public. Replacing it requires a rebuild.
- Spelling tolerance covers one insertion, deletion, substitution or adjacent swap. Short words need context to avoid noisy matches.
- Company numbers accept a pasted `CIN:` label and separators. Fragments need at least three characters including a digit. Only full or nearly full numbers allow a typo, so an incorrect short suffix cannot silently suggest another company.

## Deployment

The site uses the Vite preset on Vercel with `npm run build` and the `dist` output directory.
