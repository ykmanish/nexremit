# Nexarrow Remit Desk

Track remittance arbitrage: remit **INR → EUR**, buy **USDT** with the EUR, sell the USDT back for **INR**, and see the profit you kept after TDS. Each remittance account's ₹10 lakh LRS free limit is tracked per financial year.

## Pages

| Page | What it does |
| --- | --- |
| **Dashboard** | Net profit, principal, TDS, money in transit, cumulative profit chart, where-the-money-went donut, free limit usage, recent records |
| **Add Record** | INR amount → EUR/INR rate → EUR worked out → TDS yes/no (EUR adjusted for TDS). Saved as *in progress* |
| **Transactions** | Every record. *Received* asks for USDT buy price (EUR), USDT received and USDT sell price (INR), then works out final INR, profit and ROI. *No data · Mark TDS* closes a record in one click without sale details: it keeps the principal and TDS, leaves "in transit", and shows no profit (Undo or *Add sale details* later) |
| **Profit Analysis** | Monthly profit, USDT cost vs sell spread, profit by account, and a full TDS section (by FY, by account, per record) |
| **Remittance Accounts** | People (e.g. Mayur) and their platforms (Wise, Skrill…), the ₹10L limit, whether it's exhausted, and how much is used |

The navbar at the top of every page shows the page title, a search (press <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd> anywhere) to jump to a page or search records, a bell that lists records still in transit so you can mark them received from any page, and the page's main action (New record, or Add account on the accounts page).

## How the maths works

- **EUR received** = (INR remitted − TDS) ÷ EUR→INR rate. You can edit it if the platform credited a different amount.
- **USDT received** = EUR ÷ USDT price in EUR (editable for fees).
- **Final INR** = USDT × sell price in INR.
- **Effective profit** = Final INR − INR remitted (TDS counts as a cost).
- **Profit if TDS reclaimed** = Final INR − (INR remitted − TDS), since TDS can be claimed in your ITR.
- **Limit used** = amount used outside the app + amounts remitted through the account this FY (April–March).

## Reports and projections

**Reports** in the sidebar has its own page. To build a PDF:
- Pick a report: Overview, Transactions, Profit analysis, Accounts or Projection.
- Pick a date range: this or last FY, this or last month, the last 30/90 days, or custom dates.
- Pick a person and an account. Transactions also has a status filter and a search box.
- Click **Download PDF**.

The page also shows a **projection** for the next week or month. It carries your recent pace forward:
- **Volume:** principal remitted per day over the last 56 days (week) or 120 days (month).
- **Profit:** that volume times your ROI on completed records.
- **Likely range:** from your best and worst recent periods.
- **Also shown:** expected TDS, money still in transit, and how many days your free ₹10L limits last at this pace.

It doesn't predict USDT or EUR rates. The Projection PDF has the same numbers plus week-by-week and month-by-month history.

The server builds the report as HTML, using the same layout as the attendance-report reference and the Aeonik/Manrope fonts, and headless Chrome prints it to A4 with page numbers (`/api/reports`, signed-in users only). Set `CHROME_PATH` if Chrome isn't in a standard place. On the server it is Chrome for Testing's `chrome-headless-shell`. On Linux, Chrome draws no text without fontconfig, so the server also needs `fontconfig fonts-liberation fonts-dejavu-core` (reports refuse to print without them).

## Running it

Needs Node 20.9+ and a MongoDB database (MongoDB Atlas works).

```bash
npm install
npm run dev
```

`.env.local` needs:

- `SESSION_SECRET`: any long random string
- `MONGODB_URI`: your MongoDB connection string
- `MONGODB_DB`: database name (defaults to `remit`)
- `ALLOW_SIGNUPS=true` (optional): sign-ups are closed unless this is set
- `CHROME_PATH` (optional): Chrome binary used for PDF reports
- `MONGODB_DNS_SERVERS` (optional, e.g. `1.1.1.1,8.8.8.8`): only if `mongodb+srv://` lookups fail on Windows

Generate a session secret with:

```bash
node -e "console.log('SESSION_SECRET='+require('crypto').randomBytes(32).toString('base64url'))" >> .env.local
```

Users, remittance accounts and records live in MongoDB (`users`, `accounts`, `transactions`, plus `counters` for ids). Sign up at `/signup` to create your account.

Moving from the old SQLite file (`data/remit.db`): `npm run migrate:mongo` copies users (with their passwords), accounts and records, keeping their ids. Add `--dry-run` to preview it. It's safe to run again.

### Demo data

```bash
npm run seed:demo
```

This creates a demo login with three accounts and ten records in a separate `remit_demo` database, so it never mixes with real data. Set `MONGODB_DB=remit_demo` in `.env.local` to browse it. The login details are at the top of `scripts/seed-demo.mjs`. Re-running it resets the demo user.

## Deploying

Pushes to `main` deploy automatically through GitHub Actions. [DEPLOY.md](DEPLOY.md) has the one-time setup (deploy key and repository secrets), rollback and troubleshooting.

## Stack

Next.js 16 (App Router, Cache Components, Server Actions, `proxy.js`), React 19, Tailwind CSS 4, Motion, Recharts, lucide-react, MongoDB Node driver, jose (JWT session cookie) and bcryptjs. Fonts: Aeonik (headings) and Manrope (body), loaded locally from `src/app/fonts`.
