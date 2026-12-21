# Northbook

A personal finance app built with Next.js, TypeScript and PostgreSQL. I use the demo ledger to try everyday questions like “How much of my grocery budget is left?” and “Which bills are due before payday?”

![Northbook dashboard with the sample account in USD](docs/screenshots/dashboard.png)

Start with **Dashboard** to switch between USD and EUR. Open **Budgets** to see which categories are running ahead of schedule. In **Analytics**, pick a day on the spending calendar to see the transactions behind it.

<details>
<summary>Dashboard on a phone</summary>

<img src="docs/screenshots/mobile.png" width="320" alt="The same USD balance on a narrow screen">

</details>

## Run locally

Use Node.js 22.18 or later, npm, Bash and the PostgreSQL client (`psql`). The included Docker Compose file runs PostgreSQL 16 on your own machine. On Windows, use Git Bash for the setup commands.

```sh
npm ci
docker compose up -d --wait postgres
cp .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

For a fresh setup, copy the generated value into `AUTH_SECRET` in `.env`. Keep an existing configuration if you're updating a working copy.

```sh
npm run db:migrate
npm run db:seed
npm run db:seed:demo
npm run dev
```

Open [localhost:3000/login](http://localhost:3000/login) with the sample login printed by the last seed command. It creates six months of fictional transactions. Running it again replaces the demo ledger. Skip it if you want to start with an empty account.

After setup on Windows, `RUN_NORTHBOOK_009.cmd` starts the app with the included Docker configuration. For an external PostgreSQL server, set `DATABASE_URL` and use `npm run dev`.

## A budget example

![Monthly plan and spending pace by category](docs/screenshots/budgets.png)

In the demo, entertainment has already gone over budget. Utilities is still under its limit, but the current pace puts it over by the end of the month.

Say you set aside 3,100 TRY for January. By January 10 you've spent 500 TRY. The app shows 2,600 TRY left and projects 1,550 TRY for the whole month if you keep spending at the same pace.

The [budget calculation](src/lib/budget-pacing.ts) works with integers scaled to four decimal places. The [tests](tests/budget-pacing.test.ts) cover leap years, small amounts and overspending. A forecast never adds entries to the ledger.

## Checks

`npm run verify` checks local imports, runs the regression scripts, ESLint and Vitest, then builds the app. The [workflow](.github/workflows/tests.yml) also starts PostgreSQL, loads the sample data and signs in through Chromium.

The demo uses sample exchange rates. There is no bank connection. The optional [recurring job](NORTHBOOK_007_RELEASE_NOTES.md) stays off until configured.
