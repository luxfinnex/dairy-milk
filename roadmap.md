# DairyFlow Roadmap

## In progress
- [ ] Upgrade 1: Automated reports (current turn)
  - Monthly PDF report emailed to farm users at month-end (Africa/Nairobi)
  - Weekly PDF report sent via WhatsApp every Monday 08:00 (Africa/Nairobi)
  - report_deliveries table with dedupe + retry + status tracking
  - Reports page in navigation (monthly/weekly tabs, history, download)
  - Email via Resend connector (PDF attachment); WhatsApp via connector (document message)

## Queued
- [ ] Uploaded midday milk brief: confirm whether Monthly Sheets, PDFs, printouts, and summaries should show separate M/MD/E values; it conflicts with the earlier rule to merge Midday into Evening.
- [ ] Resolve three shared-record read findings for Family Use, Sales, and cow events; the access-scope decision is still unanswered.
- [ ] Cow lifecycle upgrade: pregnancy/in-calf archive reasons, calving dates, restore-with-calving, cow event timeline table, archive filters (user request Oct 27; current schema lacks pregnancy fields)
- [ ] Push notifications (FCM) — blocked on user decision: needs Firebase project credentials (config + VAPID + service account), or start with local-only reminders

## Done
- [x] Monthly sheet milk production trend chart (stats + SVG chart + PDF page)
- [x] Midday milk merged into Evening on sheets/reports
- [x] Archive workflow v1 (sold/died), archived cows page, dashboard filter
