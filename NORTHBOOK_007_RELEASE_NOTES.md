# Recurring transactions in 0.7

No database migration is needed when updating from 0.6.

The dashboard projects upcoming recurring entries for 30 days. A projection never posts a transaction. If a rule has overdue entries, review them under **Recurring** before relying on the projection.

**Run due now** asks for confirmation before writing to the ledger. Automated runs are optional. A scheduler needs a server-side `CRON_SECRET` of at least 32 random characters and must send it in the bearer authorization header to `GET /api/cron/recurring`. Each call skips demo accounts and processes up to 50 users and 36 occurrences per rule.
