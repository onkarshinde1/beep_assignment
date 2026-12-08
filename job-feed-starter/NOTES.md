# Notes

- **What broke:** `normalize_city` matched `CITY_ALIASES` case-sensitively (missing `"Bangalore"`), `dedupe` matched `(company, title, city)` case-sensitively without stripping `utm_*` URL params, and `load` used a CWD-dependent backslash path causing a `SyntaxWarning`.
- **What changed (Bug & Backend):** Lowercased `normalize_city` alias lookups, updated `min_years` to take `min()` of numbers, made `dedupe` case/alias/tracking-param-insensitive, resolved `load()` from repo root, and added `search()` + stdlib `GET /jobs` endpoint in `jobfeed/server.py` sorted newest first (all 3 `tests/test_feed.py` tests pass).
- **What changed (Frontend):** Built a zero-build mobile-first page (`index.html`, `styles.css`, `app.js`) reading `data/jobs.json` with normalized city filters and keyword search (deployment pending).
- **What was thrown away:** Skipped external Python web frameworks (used stdlib `http.server`) and frontend bundlers to keep setup dependency-free; left `tests/test_feed.py` untouched.
