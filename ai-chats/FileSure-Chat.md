# FileSure company search

[Live demo](https://filesure-company-search-three-sooty.vercel.app/) · [GitHub repository](https://github.com/RahulBhardwaj117/filesure-company-search) · [README](https://github.com/RahulBhardwaj117/filesure-company-search#readme) · [Shared chat and wireframe](https://chatgpt.com/s/cx_6b3639babbf481919eafd52241cafe65)

This transcript covers the six exchanges from the original assignment through the final deployment review. It includes the prompts, progress updates and replies. Preview links open the deployed app, so earlier examples may show the corrected results.

## Contents

1. [Dataset and search requirements](#1-dataset-and-search-requirements)
2. [Desktop and mobile wireframes](#2-desktop-and-mobile-wireframes)
3. [Implementation](#3-implementation)
4. [Testing against the CSV](#4-testing-against-the-csv)
5. [Fixes in priority order](#5-fixes-in-priority-order)
6. [Final review and deployment](#6-final-review-and-deployment)

---

## 1. Dataset and search requirements

### User

im applying to filesure and this is their take-home assignment. ive attached the dataset too.

go through the requirements and analyse the csv. what are the tricky cases we need to handle?

im thinking react, typescript and tailwind with client-side search since we only have 600 companies. does that make sense?

lets plan the approach first. dont start coding yet.

#### The task: build a company search

People rarely type a company’s name the way it’s registered. Build a search page over our list of 600 made-up companies that finds the right one anyway. It should:

- Find companies by name, old name or company number, even with a spelling mistake
- Show enough to tell two similar companies apart
- Filter by state and status
- Make it clear when nothing matches, and what to try next

### Assistant updates

I’ll use the spreadsheets skill to inspect the CSV, then map the tricky cases to search behavior and a plan for the React app. I’ll keep this to analysis and planning.

I found 424 distinct registered names across 600 companies. Eight pairs even share the same name, state, and status. I’ll check how old names and abbreviated suffixes affect the results, since those can make a search ambiguous too.

### Assistant

Yes, **React + TypeScript + Tailwind CSS with client-side search is exactly what I'd choose.** I'd use Vite for the setup.

The dataset is only 61 KB. A backend, database, or dedicated search service would add unnecessary complexity. The interesting part of this assignment is search relevance and the user experience.

After analysing all 600 records, I think the dataset has been deliberately designed to test how well we handle ambiguity.

#### 1. What I found in the dataset

I analysed [companies.csv](https://github.com/RahulBhardwaj117/filesure-company-search/blob/main/src/companies.csv)

| Metric | Count |
|---|---:|
| Total companies | 600 |
| Unique company numbers | 600 |
| Unique registered names | 424 |
| Companies sharing a registered name | 308 |
| Companies with old names | 90 |
| States | 10 |
| Statuses | 4 |
| Distinct first words in registered names | 25 |

The status distribution is also worth knowing.

| Status | Companies |
|---|---:|
| Active | 339 |
| Amalgamated | 91 |
| Strike Off | 85 |
| Under Liquidation | 85 |

Apart from missing old names, the dataset has no empty fields.

#### 2. The tricky cases we need to handle

##### A. Identical company names

This is probably the biggest challenge. Over half the companies share their registered name with another company.

For example, these are five actual records for **Manthan Logistics Private Limited**.

| State | Status | Incorporated | Company number ending |
|---|---|---:|---|
| Telangana | Active | 1997 | 100685 |
| Karnataka | Active | 1994 | 104110 |
| Maharashtra | Amalgamated | 2012 | 125756 |
| Rajasthan | Active | 2006 | 147813 |
| Telangana | Active | 2000 | 157129 |

Notice that even the state and status are identical for two companies.

There are **eight such pairs** across the dataset.

**Decision:** Always display the company number, state, status and incorporation date. Use the company number as the unique identifier. Never deduplicate by name.

##### B. Legal suffixes and abbreviations

Users might search for the same company in several ways.

- `Manthan Logistics`
- `manthan logistics pvt ltd`
- `Manthan Logistics Pvt. Ltd.`
- `MANTHAN LOGISTICS PRIVATE LIMITED`
- `manthanlogistics`

All should find the intended company.

The dataset itself contains these variations.

| Registered name ending | Count |
|---|---:|
| Private Limited | 331 |
| India Private Limited | 159 |
| Limited | 58 |
| India Limited | 32 |
| (India) Private Limited | 16 |
| (India) Limited | 4 |

Additionally, 35 old names use `Pvt Ltd`.

We should normalize abbreviations, punctuation, casing and whitespace. However, we should retain the significance of legal suffixes when ranking results.

##### C. Similar names that are genuinely different companies

These all exist in the dataset.

- Manthan Logistics Private Limited
- Manthan Logistics Limited
- Manthan Logistics India Private Limited

And so do these.

- Jaldhara Infra (India) Private Limited
- Jaldhara Infra India Private Limited
- Jaldhara Infra Private Limited

If we aggressively remove `India`, `Private` and `Limited`, we lose information that could help identify the intended company.

**Decision:** Maintain both a normalized full name and a simplified name for searching. Give closer full-name matches a higher ranking.

##### D. Old names can be completely unrelated

One actual record looks like this.

| Field | Value |
|---|---|
| Current name | Quillon Agro India Private Limited |
| Old name | Everline Foods Pvt Ltd |
| State | West Bengal |
| Status | Active |

Someone searching `Everline Foods` should find Quillon Agro.

The result should explain why it appeared.

> **Quillon Agro India Private Limited**<br>
> Formerly known as **Everline Foods Pvt Ltd**<br>
> West Bengal · Active · Incorporated 1991

Otherwise, users may assume the search is broken.

##### E. Old names can also be other companies' current names

This is a particularly interesting finding.

**53 of the 90 old-name entries match an existing registered name after normalizing abbreviations.**

For example, searching `Indrayani Healthcare Private Limited` produces four exact name matches across both fields.

| Current company | Match reason |
|---|---|
| Indrayani Healthcare Private Limited | Current name |
| Indrayani Healthcare Private Limited | Current name |
| Jaldhara Trading Private Limited | Old name |
| Rangoliya Chemicals Private Limited | Old name |

We should return all four, prioritize current-name matches, and explicitly label former-name matches.

##### F. Spelling mistakes and partial searches

We should expect queries like these.

| User input | Expected match |
|---|---|
| `Manthan Logsitics` | Manthan Logistics |
| `Kaveria Trading` | Kaveriya Trading |
| `Vasundhara Chemicals` | Vasundhra Chemicals |
| `Everlien Foods` | Quillon Agro, through its old name |
| `Blue Peak Software` | Bluepeak Software |
| `chemicals devgiri` | Devgiri Chemicals |
| `manth log` | Manthan Logistics |

The challenge is controlling false positives. There are only 25 distinct first words and 12 industry words across the registered names. Many companies look extremely similar.

A fuzzy search that's too permissive could easily return dozens of irrelevant results.

##### G. Company numbers need separate matching rules

Every company number is a unique, 21-character alphanumeric string.

For example, `U91543WB1991PTC100411`.

I'd support:

- Exact company number.
- Lowercase input.
- Pasted numbers containing spaces or hyphens.
- Partial company numbers, especially the last six digits.
- A single-character mistake in a full or nearly complete number.

Interestingly, the last six digits are unique across all 600 companies in this dataset.

For approximate number matches, I'd display a **Similar company number** label. We should be especially careful about suggesting the wrong company when someone is searching by identifier.

##### H. Generic and meaningless queries

Consider these inputs.

- `private limited` — matches 506 current companies.
- `limited` — matches all 600 current companies.
- `India` — matches 211 current companies.
- `a` — extremely broad.
- `...` — no meaningful search content.
- Whitespace only.

We should avoid fuzzy matching very short queries, handle empty input gracefully and encourage users to refine overly broad searches.

##### I. No results versus results hidden by filters

These are two different situations.

**Scenario 1 — Nothing matches the search**

> No companies found for “Aarohan Textiles”<br>
> Check the spelling, try fewer words or search using a company number.

**Scenario 2 — Filters exclude matching companies**

> No matches with your current filters.<br>
> 7 companies match “Manthan Logistics” without filters.<br>
> **Clear filters**

We can calculate this easily with client-side search. It's a small UX detail that directly addresses their fourth requirement.

#### 3. How I'd approach the search algorithm

I'd use a combination of deterministic matching and fuzzy search.

**I wouldn't rely entirely on Fuse.js with its default configuration.** The dataset contains too many repeated words and similar names for a single fuzzy score to reliably capture user intent.

##### Proposed search pipeline

```text
User input
    ↓
Normalize query
    ↓
Identify name or company-number search
    ↓
Find exact, partial and fuzzy matches
    ↓
Rank results by relevance
    ↓
Apply state and status filters
    ↓
Display results with match explanations
```

##### Suggested ranking priority

| Priority | Match type |
|---:|---|
| 1 | Exact company number |
| 2 | Exact registered name |
| 3 | Exact old name |
| 4 | Normalized full-name match |
| 5 | All meaningful search words match |
| 6 | Prefix or partial match |
| 7 | Fuzzy registered-name match |
| 8 | Fuzzy old-name match |

Company-number searches would have their own partial and typo matching rules.

For fuzzy matching, I'd initially consider **Fuse.js** for candidate retrieval, with our own ranking rules on top. We could also use a small edit-distance library supporting transposed characters if that gives us better control during testing.

The important thing is that the ranking should be predictable, explainable and testable.

#### 4. Proposed UI

I'd keep the interface focused on the search experience. FileSure's assignment sounds like a professional company lookup tool, so clarity and information density matter.

Something along these lines:

```text
┌──────────────────────────────────────────────────────────────┐
│                                                              │
│  Company Search                                              │
│  Search by company name, former name or company number       │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  ⌕  Manthan Logistics                              ×  │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                              │
│  [ All states   ▾ ]  [ All statuses  ▾ ]    Clear filters   │
│                                                              │
│  7 companies found                                           │
│                                                              │
│  ──────────────────────────────────────────────────────────  │
│  Manthan Logistics Private Limited                ● Active   │
│  U16488TG1997PTC100685                             Copy      │
│  Telangana                         Incorporated 23 Oct 1997  │
│  ──────────────────────────────────────────────────────────  │
│  Manthan Logistics Private Limited                ● Active   │
│  U98736TG2000PTC157129                             Copy      │
│  Telangana                         Incorporated 05 Dec 2000  │
│  ──────────────────────────────────────────────────────────  │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

I'd include:

- Instant search as the user types.
- Highlighted matching text.
- A clearable search input.
- State and status dropdowns.
- Visible result count.
- Text-labelled status badges.
- Copyable company numbers.
- Former-name explanations.
- Pagination or a simple load-more button.
- Responsive layout and keyboard accessibility.

Paid-up capital could be secondary information, available through an expandable row if needed.

I'd show all companies alphabetically on initial load, paginated, so users can also browse using filters alone.

#### 5. Recommended tech stack

| Technology | Purpose |
|---|---|
| React | UI and interaction |
| TypeScript | Typed company records and search results |
| Vite | Development and build tooling |
| Tailwind CSS | Styling and responsive design |
| Papa Parse | Reliable CSV parsing |
| Fuse.js or edit-distance library | Typo tolerance |
| Vitest | Search logic unit tests |
| React Testing Library | UI interaction tests |
| Lucide React | Consistent icons |

I'd skip Redux, a database, a backend and a dedicated search service.

We can parse the CSV once, prepare normalized search fields once and keep the search logic independent of React.

#### 6. Implementation plan

| Phase | Work |
|---|---|
| 1. Data preparation | Parse CSV, define types, normalize searchable fields |
| 2. Search engine | Implement matching, ranking and match explanations |
| 3. Search testing | Validate real examples and tune fuzzy matching |
| 4. Interface | Build search bar, filters and result rows |
| 5. Edge cases | Handle empty states, ambiguous matches and filter conflicts |
| 6. Polish | Responsive design, accessibility and interactions |
| 7. Submission | README, deployment and documented trade-offs |

#### 7. How we can make the submission stand out

I'd create a small set of search acceptance tests using the actual dataset before building the UI.

| Test query | Expected behaviour |
|---|---|
| `Manthan Logistics` | Returns all seven relevant companies |
| `Manthan Logistics Pvt Ltd` | Five matching registered names ranked first |
| `Indrayani Healthcare Private Limited` | Two current and two former exact matches |
| `Everline Foods` | Finds Quillon Agro with former-name explanation |
| `Everlien Foods` | Finds the same company despite the typo |
| `100411` | Finds the correct company by number suffix |
| `U91543WB1991PTC100412` | Suggests the correct number with a typo indication |
| `Manthan Logistics` + Telangana + Active | Exactly two matching companies |
| `Manthan Logistics` + Delhi | No results, with an option to clear filters |
| `xyzqwerty` | Genuine no-results state |

I'd include some of these examples in the README so the reviewer can immediately try the challenging cases.

---

**My recommendation:** Spend the most time getting search relevance right, followed by result clarity and visual polish. The strongest demonstration of engineering judgment here will be how accurately we handle ambiguous names, how we explain unexpected matches, and how we avoid misleading results.

The scope is small enough that we can make every interaction feel deliberate.

No implementation has been started.

---

## 2. Desktop and mobile wireframes

### User

lets plan the ui now.
the target users are cas, lawyers and business owners. i want it to feel like a professional business intelligence product.
keep the search bar as the main focus. i prefer a clean light theme, good typography, subtle borders and minimal animations.
how would you structure the page for desktop and mobile? show me a wireframe before implementing it.

### Assistant updates

I’ll use the imagegen skill to mock up desktop and mobile side by side. I’ll use the two Telangana companies with identical names and statuses so we can see how easy they are to tell apart. The app will stay untouched.

### Assistant

I'd design this as a **search-first business intelligence tool**. For CAs, lawyers and business owners, the priorities are speed, accuracy and confidence that they've identified the correct company.

#### 1. Proposed wireframe

[FileSure desktop and mobile wireframe](https://chatgpt.com/s/cx_6b3639babbf481919eafd52241cafe65)

I've deliberately used two companies from the dataset that share the same registered name, state and status. This demonstrates why the incorporation date, company number and former name deserve visibility.

#### 2. Desktop layout

I'd structure the page into four sections.

##### Header
- Compact FileSure branding.
- White background with a subtle bottom border.
- No sidebar or unnecessary navigation.
- Approximately 64px tall.

##### Search area
- Left-aligned **Company search** heading.
- Short description explaining supported search methods.
- Prominent, full-width search input, approximately 56px tall.
- Search icon, clear button and subtle blue focus ring.
- `/` keyboard shortcut to focus the search bar.

##### Filters
- State and status dropdowns directly below the search field.
- Clear filters action when filters are applied.
- Live result count.
- Optionally, a relevance/name sorting control aligned right.

##### Results table

A table makes sense for professionals who need to compare multiple records quickly.

| Column | Presentation |
|---|---|
| Company | Semibold registered name with former name underneath |
| Company number | Monospace text with copy button |
| State | Plain text |
| Incorporated | Human-readable date |
| Status | Subtle coloured badge with text |

I'd keep paid-up capital as optional information inside an expandable row, preserving the clean default view.

#### 3. Mobile layout

On mobile, I'd switch from a table to a vertically stacked list.

- Full-width search input.
- Two equal-width filter dropdowns.
- Result count and clear filters on the same line.
- Company information arranged vertically.
- Full company numbers with accessible copy buttons.
- Thin dividers between results.
- No horizontal scrolling.

Each result would follow this hierarchy.

```text
Manthan Logistics Private Limited
U16488TG1997PTC100685             ⧉
Formerly Harbourly Electricals Private Limited

Telangana        23 Oct 1997       ● Active
────────────────────────────────────────────
```

Long names should wrap naturally. We shouldn't truncate information that helps distinguish companies.

#### 4. Visual design system

I'd aim for a restrained, modern enterprise aesthetic.

| Element | Recommendation |
|---|---|
| Font | Inter |
| Company numbers | IBM Plex Mono |
| Page background | `#FFFFFF` |
| Secondary surfaces | `#F8FAFC` |
| Primary text | `#0F172A` |
| Secondary text | `#64748B` |
| Borders | `#E2E8F0` |
| Accent colour | `#2563EB` |
| Border radius | 6–8px |
| Content width | Maximum 1200px |
| Spacing | 8px grid |

##### Typography

| Element | Desktop | Mobile |
|---|---:|---:|
| Page heading | 30px | 24px |
| Search input | 18px | 16px |
| Company name | 15px | 15px |
| Body text | 14px | 14px |
| Secondary information | 13px | 13px |
| Table headers | 13px | — |

##### Status colours

| Status | Colour treatment |
|---|---|
| 🟢 Active | Soft green |
| 🔴 Strike Off | Soft red |
| 🟠 Under Liquidation | Soft amber |
| 🔵 Amalgamated | Soft blue |

Every status would also have a text label for accessibility.

#### 5. Different UI states

The wireframe shows the populated search state. We should also design these states deliberately.

| State | Behaviour |
|---|---|
| Initial visit | Show all 600 companies, alphabetically, 20 per page |
| Typing | Update results immediately |
| Former-name match | Highlight the matching former name |
| Typo match | Explain the close match where useful |
| Filtered results | Display active filters and updated count |
| No matches | Suggest checking spelling or searching with fewer words |
| Filters hiding matches | Show how many matches exist without filters and offer to clear them |
| Data loading failure | Show an error message with a retry action |

#### 6. Small details that would make it feel polished

- Sticky table header when scrolling through results.
- Subtle row hover background.
- Copy button changing to a checkmark briefly after copying.
- Search and filter state preserved in URL parameters.
- Keyboard-accessible controls.
- Minimal 120–150ms transitions for focus and hover.
- No animated result reordering or entrance animations.

#### 7. What I'd avoid

- Large hero sections.
- Decorative charts and statistics cards.
- Heavy shadows and gradients.
- Oversized rounded containers.
- Unnecessary navigation menus.
- Excessive whitespace between results.
- A separate search button when results update instantly.

**My recommendation is to proceed with the layout shown in the wireframe**, with slightly more compact typography in the final implementation. It provides a good balance between professional data density and ease of use.

The branding is illustrative for now. The wireframe was generated using the built-in image tool (design prompt). No application code has been written.

---

## 3. Implementation

### User

lets build it now based on what we discussed.
for search, i want exact matches to rank higher than fuzzy matches. also make sure searching by an old name explains why that company appeared.
some companies have identical names, so use the company number as the unique identifier.
keep the search logic separate from the ui and avoid overengineering things. i should be able to understand and modify the code later.

### Assistant updates

I’ll check the workspace, then build the page around the wireframe. I’ll keep ranking in a separate TypeScript module and test it against the duplicate names and former names we found.

The workspace is empty, so I’ll set up Vite, React, TypeScript and Tailwind from scratch. I’ll bundle the CSV locally and use the computer-use skill to check the finished page in a browser.

The app now reads the local CSV and checks that every company number is present and unique. Next I’ll add the ranking rules, including a separate check for mistyped company numbers so a near match is clearly labelled.

All 14 search tests pass. They cover exact versus fuzzy ranking, former-name matches, mistyped numbers and the two identical Telangana companies. I’ll connect those results to the desktop table and mobile list now.

The production build passes. I’ll check the actual layout and interactions next, especially long status labels on narrow screens and the recovery options when filters hide every match.

I found one mobile issue. “Under Liquidation” was cut off in the filter at 375px. I’ll give the status control more room, then recheck it alongside the long company names. I’ll also simplify the pagination code before handing it over.

The expanded tests found every record by company number and checked every full current and former name in the CSV. All 22 tests pass, and the production build succeeds. I’ve added a short README with example searches and pointers to the ranking rules.

### Assistant

Built the company search page based on our wireframe.

**[Open the live local preview](https://filesure-company-search-three-sooty.vercel.app/)**

##### What's implemented

- Responsive desktop table and mobile layout.
- Instant client-side search across all 600 companies.
- Exact matches ranked above partial and fuzzy matches.
- Former-name matches with explicit explanations.
- Unique company numbers preserving identical company names.
- State and status filters, pagination and helpful empty states.
- Copyable company numbers and highlighted search terms.

##### Code structure

| File | Responsibility |
|---|---|
| [search.ts](https://github.com/RahulBhardwaj117/filesure-company-search/blob/main/src/search.ts) | Matching, normalization and ranking |
| [companies.ts](https://github.com/RahulBhardwaj117/filesure-company-search/blob/main/src/companies.ts) | CSV parsing and validation |
| [App.tsx](https://github.com/RahulBhardwaj117/filesure-company-search/blob/main/src/App.tsx) | Search controls, filters and pagination |
| [ResultsTable.tsx](https://github.com/RahulBhardwaj117/filesure-company-search/blob/main/src/ResultsTable.tsx) | Results and match explanations |
| [README.md](https://github.com/RahulBhardwaj117/filesure-company-search/blob/main/README.md) | Setup instructions and design decisions |

I chose a small, readable custom typo matcher over Fuse.js. It supports one spelling mistake per query, including swapped letters, and keeps the ranking rules easy to modify.

##### Verification

- **22 tests passed.**
- Production build passed.
- Desktop and mobile layouts visually verified.

Try searching `Everline Foods`, `Manthan Logsitics` and `Indrayani Healthcare Private Limited` to see the different matching behaviours.

The app is running locally. It hasn't been deployed publicly.

---

## 4. Testing against the CSV

### User

lets test this properly using the actual dataset.
try misspelled names, old names, similar companies, incorrect company numbers and different combinations of filters.
im particularly interested in cases where the search returns irrelevant results or misses the correct company.
also check the mobile layout and unusual inputs. tell me what you find before making changes.

### Assistant updates

I’ll test the current app against the CSV and check the mobile layout in the browser. I’ll keep the code unchanged and separate confirmed search errors from cases where the expected result is a judgment call.

I found a ranking problem the existing tests missed. With one typo in a full company name, a longer name containing “India” can come first even when the shorter name is a closer match. I’ll measure how often that happens and check whether filters make it harder to spot.

### Assistant

I tested the search against the actual 600-company dataset, including thousands of generated spelling mistakes and filter combinations.

**The main weakness is search relevance.** The correct company is often somewhere in the results, but it isn't always ranked first.

All 22 existing tests passed, yet the additional testing uncovered several issues worth fixing before submission.

#### 1. Test results

| Test | Result |
|---|---|
| All 600 registered names | ✅ All found |
| All 90 old-name entries | ✅ All found and explained |
| All 600 company numbers | ✅ All found |
| All 600 last-six-digit searches | ✅ All found |
| 49,504 single-mistake company number tests | ✅ Correct company found every time |
| 63,140 search and filter combinations | ✅ Correct filtering |
| 273 two-word names with reversed word order | ✅ All found |
| 10,996 full-name letter swaps | ⚠️ Ranking issues |
| Abbreviations and unusual inputs | ❌ Several missed matches |
| Mobile layout | ✅ Mostly good |

Source dataset: [companies.csv](https://github.com/RahulBhardwaj117/filesure-company-search/blob/main/src/companies.csv)

#### 2. High-priority issues

##### 🔴 Issue 1 — Fuzzy matches rank the wrong company first

This is the biggest problem I found.

Search for `Manthan Logsitics Private Limited`.

The current results are:

| Rank | Company | Relevance |
|---|---|---|
| 1 | Manthan Logistics **India** Private Limited | Less relevant |
| 2–6 | Manthan Logistics Private Limited | Best matches |

The first result contains an additional word the user never typed.

Across 10,996 generated adjacent-letter swaps in registered names, **2,863 searches (26%) ranked a different name first**, even after accounting for equivalent abbreviations and punctuation.

**Why it happens:** All fuzzy matches receive the same priority. Alphabetical ordering then decides which appears first.

**Recommended fix:** Within fuzzy matches, prefer the closest complete name, accounting for extra and missing words.

[Reproduce this search](https://filesure-company-search-three-sooty.vercel.app/?q=Manthan+Logsitics+Private+Limited)

##### 🔴 Issue 2 — A misspelled old name can bury the correct company

Search for `Devgiri Chemcials Limited`.

| Rank | Result |
|---|---|
| 1–5 | Devgiri Chemicals **Private** Limited |
| 6 | Lotusfield Chemicals (India) Limited, formerly **Devgiri Chemicals Limited** |

The sixth result is the closest match to what the user typed.

Correctly spelling `Devgiri Chemicals Limited` moves it back to first place.

This happens because current names always win against former names within the same fuzzy-match category.

**Recommended fix:** Prioritize similarity first. Prefer current names when similarity is equal.

[Reproduce this search](https://filesure-company-search-three-sooty.vercel.app/?q=Devgiri+Chemcials+Limited)

##### 🔴 Issue 3 — Common abbreviations produce zero results

| Search query | Current results | Expected |
|---|---:|---|
| `Manthan Logistics Pvt Ltd` | 6 | Correct |
| `Manthan Logistics Pvt. Ltd.` | 6 | Correct |
| `Manthan Logistics PvtLtd` | 0 | Matching companies |
| `ManthanLogisticsPvtLtd` | 0 | Matching companies |
| `Everline Foods Pvt Ldt` | 0 | Quillon Agro |
| `Everline Foods PvtLtd` | 0 | Quillon Agro |

I tested the joined `PvtLtd` variation against all 338 distinct registered names ending in Private Limited.

**Every one failed.**

This is particularly relevant to an Indian company search product.

**Recommended fix:** Normalize common legal suffix variations before matching.

##### 🔴 Issue 4 — A single digit breaks name searches

| Search query | Current results | Expected |
|---|---:|---:|
| `Bluepeak S0ftware` | 0 | 4 |
| `Manthan Log1stics` | 0 | 7 |
| `M4nthan Logistics` | 0 | 7 |
| `Everline F0ods` | 0 | 1 |

Currently, any query containing a digit is treated exclusively as a company number.

I replaced the first letter O with zero in 226 distinct registered names containing that letter. All 226 searches failed.

**Recommended fix:** Identify company-number searches using their overall structure and allow predominantly textual queries to continue through name matching.

#### 3. Medium-priority issues

##### 🟠 Issue 5 — Short-word spelling mistakes are missed

| Query | Results |
|---|---:|
| `Quillon Agro` | 5 |
| `Quillon Argo` | 5 |
| `Quillon Ago` | 0 |
| `Quillon Aro` | 0 |

The search disables typo tolerance for words shorter than four characters.

That is reasonable for a standalone three-letter query, but when `Quillon` already matches, we have enough context to be more forgiving.

I found 66 missed searches in 4,258 single-letter deletion tests on two-word names.

##### 🟠 Issue 6 — Filters can hide the exact company while showing similar ones

Search for `Manthan Logistics Limited`.

There is one exact match in Kerala with Amalgamated status.

Now apply these filters:

- **State:** Telangana
- **Status:** Active

The app returns two companies named Manthan Logistics **Private** Limited.

The filters are functioning correctly. However, the user receives no indication that the exact match was excluded.

For a lawyer or CA identifying a legal entity, this could be misleading.

I'd show a small notice such as:

> The exact match is outside your selected filters. Showing 2 similar companies.<br>
> **Clear filters**

[Reproduce this case](https://filesure-company-search-three-sooty.vercel.app/?q=Manthan+Logistics+Limited&state=Telangana&status=Active)

##### 🟠 Issue 7 — Generic words introduce irrelevant results

| Query | Results |
|---|---:|
| `Manthan` | 33 |
| `Manthan L` | 33 |
| `Manthan Lo` | 7 |
| `Manthan Logistics` | 7 |
| `Private Limited` | 506 |
| `Limited` | 600 |
| `1` | 600 |

`Manthan L` matches every Manthan company because the letter L matches Limited.

The highlighting also marks individual letters inside unrelated words, creating visual noise.

**Recommended fix:** Reduce the ranking influence of generic legal suffixes and avoid highlighting incidental single-character matches.

#### 4. Company number testing

This part is performing particularly well.

Using `U91543WB1991PTC100411` as the reference:

| Input | Behaviour |
|---|---|
| `U91543WB1991PTC100411` | ✅ Exact match |
| `u91543wb1991ptc100411` | ✅ Exact match |
| `U91543 WB 1991 PTC 100411` | ✅ Exact match |
| `100411` | ✅ Correct partial match |
| `U91543WB1991PTC100412` | ✅ Similar number warning |
| `U91543WB1991PTC10041I` | ✅ Similar number warning |
| `U91543WB1991PTC1004II` | ✅ No match for two errors |
| `100412` | ✅ No match |
| `CIN: U91543WB1991PTC100411` | ❌ No match |

I'd add support for pasted `CIN:` prefixes. All 600 company numbers failed when prefixed this way.

I'd keep the strict behaviour for incorrect six-digit suffixes. Suggesting a different legal entity from a short mistyped identifier carries unnecessary risk.

#### 5. Filters and duplicate companies

These worked well throughout testing.

| Search | State | Status | Results |
|---|---|---|---:|
| Manthan Logistics | All | All | 7 |
| Manthan Logistics | Telangana | Active | 2 |
| Manthan Logistics | Rajasthan | All | 2 |
| Manthan Logistics | Delhi | All | 0 |
| Everlien Foods | West Bengal | Active | 1 |
| Everlien Foods | Delhi | Active | 0 |
| Indrayani Healthcare Private Limited | Gujarat | Under Liquidation | 1 |

I also verified that:

- Identical registered names remain separate records.
- Matching both current and former names doesn't duplicate a company.
- Clearing filters preserves the search query.
- Filtered empty states correctly explain how many matches are hidden.
- All 27 nonexistent combinations of brand and industry words in the dataset returned zero results.

#### 6. Mobile layout testing

I checked the actual browser layout at widths of 320, 336, 368, 375, 390, 430, 768 and 1024 pixels.

| Area | Finding |
|---|---|
| Horizontal overflow | ✅ None observed |
| Long company names | ✅ Wrap correctly |
| Company numbers | ✅ Fully visible |
| Under Liquidation status | ✅ Fits correctly |
| Former-name explanation | ✅ Readable |
| Filter controls | ✅ Work correctly |
| Pagination | ✅ Works correctly |
| Long pasted queries | ⚠️ Excessively tall empty state |

Two mobile improvements I'd make:

- **Pagination:** At 390px, a 20-result page can exceed 3,300px in height. Users must scroll to the bottom to reach pagination controls.
- **Long queries:** A 320-character input caused the empty-state message to push its recovery suggestions below the viewport. We should shorten the displayed query in the message.

These were browser viewport tests, rather than physical-device tests.

#### 7. Unusual inputs

| Input | Behaviour |
|---|---|
| Empty search | Shows all 600 companies |
| Whitespace only | Shows all 600 companies |
| `...` | No results |
| `!!!🧭` | No results |
| `MANthan---LOGISTICS` | Correct seven results |
| `Mánthan Logistics` | No results |
| Zero-width space | Misleading blank-looking no-results message |
| Very long text | No crash, but poor empty-state layout |
| `Manthan Manthan` | Returns 33 results |
| `ManthanLogsitics` | No results |

I encountered no browser console errors or application crashes during these checks.

#### 8. What I'd fix before submitting

| Priority | Improvement | Effort |
|---|---|---|
| P0 | Rank fuzzy matches by actual name similarity | Medium |
| P0 | Improve former-name ranking | Small |
| P0 | Normalize `PvtLtd` and common suffix variations | Small |
| P0 | Fix digit-containing name searches | Small |
| P1 | Add contextual typo tolerance for short words | Small |
| P1 | Support pasted CIN prefixes | Small |
| P1 | Explain when filters exclude an exact match | Medium |
| P1 | Reduce irrelevant highlighting | Small |
| P2 | Improve mobile pagination and long empty states | Small |

**My recommendation:** Keep the existing architecture. We can address these issues within the current search module and UI without introducing another search library or a complicated scoring system.

The biggest improvement would be making the **first result consistently trustworthy**. That's particularly important for the professional audience we're designing for.

**No files have been changed.** I verified the project files remained identical before and after testing.

---

## 5. Fixes in priority order

### User

fix all the problems by the order of priority

### Assistant updates

I’ll start with the ranking and missed searches, then work through the filter warnings, highlighting and mobile layout. I’ll add regression tests for the cases we found and rerun the dataset checks after each group of fixes.

I’ve confirmed the app’s CSV matches the original file. I’m changing how ties are broken so a closer former name can outrank a current name with extra words. Literal matches will still come first.

The first rerun brought the 2,863 wrong first-place variants down to zero after accounting for equivalent spellings. All 338 `PvtLtd` cases and all 226 letter-O-to-zero cases now find the intended company. I’m checking ties between equivalent spellings next, along with short typos and pasted CINs.

All 4,258 single-letter deletion checks now recover the intended companies, including `Quillon Ago`. Pasted `CIN:` labels work for all 600 numbers, and incorrect six-digit suffixes still return no matches. I’ll add the filter warning and tighten the highlighting now.

The filter warning and highlighting checks pass. `Manthan L` now returns the seven logistics companies, and the app explains when filters leave only similar names. Next I’ll put page controls above the mobile results and shorten the query shown in the empty state while preserving the full input.

The browser check confirmed that the filter action restores the exact company and that mobile pagination works from the top of the list. On the smallest screen, a long pasted query still pushed part of the “Clear search” button below the fold. I’ll tighten that spacing and recheck it.

### Assistant

Fixed all the identified issues in priority order.

**[Open the updated app](https://filesure-company-search-three-sooty.vercel.app/)**

##### P0 — Search accuracy
- Closer fuzzy matches now rank higher.
- Former names compete fairly with current names.
- Added support for `PvtLtd`, dotted abbreviations and misspelled suffixes.
- Names containing accidental digits now work.

##### P1 — Search relevance
- Added contextual typo tolerance for short words.
- Added support for pasted `CIN:` prefixes.
- Added warnings when filters hide exact matches.
- Reduced irrelevant results and unnecessary highlighting.

##### P2 — Mobile and usability
- Pagination is accessible above and below results.
- Long queries no longer overwhelm empty states.
- Generic searches provide guidance to refine the query.

##### Verification

| Check | Result |
|---|---|
| Automated tests | 47/47 passed |
| Registered-name letter swaps | 10,996/10,996 ranked correctly |
| Single-character deletion tests | 4,258/4,258 passed |
| Company number typo tests | 49,504/49,504 passed |
| Search and filter combinations | 63,140/63,140 passed |
| Production build | Passed |

I also verified the mobile layout in the browser.

The search remains client-side, with no additional dependencies. I deliberately retained the one-typo limit and strict partial-number matching to reduce misleading results. The [README](https://github.com/RahulBhardwaj117/filesure-company-search/blob/main/README.md) documents the updated behaviour and trade-offs.

---

## 6. Final review and deployment

### User

go through the original assignment again and check if weve missed anything.
review the code quality, search accuracy, responsiveness and overall usability. run the tests and production build.
once everything is working, prepare a clean readme explaining our approach and help me deploy it on vercel with a public github repository.

### Assistant updates

I’ll check the app against the original brief, review the search and UI, and run the tests and production build. I’ll also check what GitHub and Vercel access is available so I can prepare the public release without publishing unrelated files.

This is a local Git repository with no commits or remote yet. I’ll use the plugin-management skill to check for GitHub and Vercel connections, and the computer-use skill to verify the production build in a browser.

The GitHub and Vercel plugins aren’t connected here. Git has a GitHub account configured, so I’ll check whether the browser or CLI can publish through it. I’m also testing a clean install from the lockfile to catch anything that only works in the current workspace.

All 47 existing tests and the clean production build passed. A broader search check found a gap. In 421 single-letter deletion cases, a longer company name ranked above the intended one. I’ll fix that and add regression tests before publishing. The Vercel CLI also confirmed access to your account.

The ranking fix passed all 14,301 deletion checks. I also verified 49,504 mistyped company numbers and 63,140 search and filter combinations. I’ll publish under `filesure-company-search` and use your GitHub no-reply address for the public commit.

All 50 tests passed, and the production build succeeded. I checked six viewport widths and adjusted the date layout on narrow screens. The release commit contains 18 project files, including the original fictional CSV. I’ll now create the public repository and deploy it.

The GitHub repository is public, and Vercel’s first production build succeeded. I’ll connect the repository for automatic deployments, then check the public site and add working demo links to the README.

Pushing the README triggered a second production deployment from `main`. It’s live, and GitHub matches the local commit. I’ll open the five example searches from the README against the deployed site to check what a reviewer will see.

### Assistant

**The assignment is ready to submit.** I've reviewed it against the original brief, fixed the remaining issues, and deployed it publicly.

##### Submission links

- **[Live application — Vercel](https://filesure-company-search-three-sooty.vercel.app/)**
- **[Public GitHub repository](https://github.com/RahulBhardwaj117/filesure-company-search)**
- [README](https://github.com/RahulBhardwaj117/filesure-company-search#readme)

##### Final assignment review

| Requirement | Result |
|---|---|
| Search by current name, former name and company number | ✅ Passed |
| Handle spelling mistakes | ✅ Passed |
| Rank exact matches above fuzzy matches | ✅ Passed |
| Explain former-name matches | ✅ Passed |
| Distinguish identical company names | ✅ Passed |
| Filter by state and status together | ✅ Passed |
| Helpful empty states and recovery | ✅ Passed |
| Responsive desktop and mobile layouts | ✅ Passed |

##### Issues fixed during the final review

- Improved ranking when a misspelled full name competes with a longer company name.
- Fixed an edge case involving short search prefixes.
- Improved warnings for mistyped company numbers.
- Refined mobile date presentation and empty-state accessibility.
- Cleaned up the repository for public submission.

##### Testing results

| Check | Result |
|---|---|
| Automated tests | **50/50 passed** |
| Generated name typo checks | 40,743 passed |
| Company number variations | 49,504 passed |
| Filter combination checks | 63,140 passed |
| TypeScript and production build | Passed |
| Browser widths from 320px to 1280px | Passed |
| Live production verification | Passed |

Mobile testing used simulated browser viewports.

##### Code quality and documentation

Search logic remains separate from the React UI. The README explains the architecture, ranking algorithm, dataset quirks, trade-offs, testing instructions and five clickable example searches.

One intentional limitation is that fuzzy matching tolerates one spelling error. Short company-number fragments require literal matches to avoid misleading results.

Vercel is connected to GitHub, and automatic deployments from `main` are working.

**My recommendation is to submit this version.** It covers the brief thoroughly while keeping the implementation straightforward enough to explain during an interview.
