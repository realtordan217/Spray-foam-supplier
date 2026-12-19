# The Spray Foam Supplier — Contractor Calculator

Mobile-first material calculators for pole barns, SPF roofs, warranty specs, and wall/attic yield.

The app calculates quantities only. It does not show material prices. Each free calculation is stored server-side and submitted to the Spray Foam Supplier quote form.

## Local run

```bash
npm install
GOOGLE_FORM_LIVE=0 npm run dev
```

Leave `GOOGLE_FORM_LIVE` unset in production so real contractor leads post to the quote form. Set `GOOGLE_FORM_LIVE=0` for local checks and automated tests.

Published hosting keeps usage counts in Postgres. Local development uses the same schema through PGlite.
