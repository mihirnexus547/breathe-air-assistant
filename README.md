# Breathe — Urban Air Quality Assistant

A Python/Flask application for families navigating urban pollution and winter smog. The Python server serves the dashboard, validates requests, retrieves air estimates and calls the Google Gemini API. The browser UI is React; its compiled assets are included, so **Node.js is not required to run the application**.

## Run

Requires Python 3.10 or newer.

```bash
cd "/home/nls58/Documents/ChatGPT/urban air assistant/breathe"
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

Open http://127.0.0.1:5000. The app binds to loopback by default. Set `PORT` to choose another port. On Windows, use `.venv\Scripts\python.exe` instead.

## Features

- Eight supported cities, with clearly labeled sample winter scenarios.
- “Get latest” retrieves Open-Meteo / Copernicus CAMS modeled current US AQI, PM2.5, PM10, NO₂, O₃, hourly forecasts, weather dispersion context (wind, humidity, rain), optional OpenAQ v3 nearby ground-station cross-checks (`OPENAQ_API_KEY`), a lowest-AQI forecast window, and an India CPCB NAQI PM sub-index toggle.
- India place and PIN-code search (GeoNames/Open-Meteo, Photon, and Nominatim fallback), reverse geocoding for map/GPS pins, saved places (Home, School, Work) with a side-by-side live comparison map.
- Bilingual EN / हिन्दी mode, 1-tap activity decision checks, copyable WhatsApp/family brief, and Web Speech voice input + read-aloud in chat.
- Private local Air & Comfort diary with clinician export, HEPA filter maintenance tracker, HEPA CADR room-size estimator, 7-day habit rhythm/streak history, printable plan, downloadable plan, and offline-capable PWA shell.
- Responsive layout, native accessible dialogs, keyboard navigation and reduced-motion support.

## AI connection

To enable AI chat mode, add your Gemini API key to this project's ignored `.env.local` or `.env` (or set it in the process environment). The server reads `GEMINI_API_KEY` from `.env.local`, `.env`, or its environment. **Never paste a key into source, browser code or chat.** Restart the Python server after configuration.

`GEMINI_MODEL` defaults to `gemini-3.5-flash-lite` and may be changed in the environment. `.env.example` documents variable names and contains no credentials. No key is included in this project.

`GET /api/chat` reports `guide` or `ai` based on configuration. Missing keys and failed upstream calls use clearly labeled local-guide responses. A configured key does not by itself verify billing or model access. Provider failures never silently become AI-labeled responses.

Household context and up to six recent messages are sent to the server on a chat request, and to Google Gemini only when configured. Requests do not use server-side conversation storage; provider security retention policies may still apply. Household names are not sent to Gemini. Preferences and actions are stored in the user's browser, not a database. Community pledges are personal and local, not shared registrations.

## Data and impact

The initial data is a **sample scenario, not a live reading**. “Get latest” is a model estimate for an area, not a ground-station measurement. Fetch failures retain existing displayed data with an error. Follow current local authority advisories before making outdoor plans.

CO₂ comparison factors are illustrative assumptions, not sourced measurements: a solo car uses 0.17 kg/km, public transport 0.05 kg/passenger-km, and a two-person carpool 0.085 kg/passenger-km. A replaced one-way car trip is credited once per day; its saved estimate is captured when marked complete. Actual emissions depend on vehicle, fuel, route and occupancy. Climate impact is distinct from local AQI and personal exposure. No health benefit or numerical indoor exposure reduction is promised.

Guidance references:

- [AirNow AQI basics](https://www.airnow.gov/aqi/aqi-basics/)
- [EPA Guide to Air Cleaners in the Home](https://www.epa.gov/indoor-air-quality-iaq/guide-air-cleaners-home)
- [WHO personal interventions and air pollution](https://www.who.int/news-room/questions-and-answers/item/air-pollution-personal-interventions-and-risk-communication)
- [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api), using Copernicus CAMS data. Check the provider's terms before commercial deployment.

This is general environmental guidance, not diagnosis or a substitute for a clinician's care plan.

## Verify

```bash
.venv/bin/python -m unittest discover -s tests -v
```

Verified locally: all 35 API, location, and enrichment tests pass; desktop and 390 px mobile browser checks pass with no JavaScript errors or horizontal overflow; the real Open-Meteo air and weather endpoints returned HTTP 200 and live Gemini chat mode succeeded.

The API suite tests validation, US AQI boundaries, emergency handling, carbon assumptions, malformed/upstream data, safe conversation history and explicit AI fallback. Gemini calls in tests are mocked; these do not prove a live account connection.

The browser test (`tests/browser.mjs`) uses the environment's installed Playwright and Chrome. It exercises desktop/mobile layouts, preferences, persistence, action estimates, local-guide chat, navigation, downloads, pledges, location changes and air-service failures. Its Playwright import and browser path are environment-specific.

## Edit the frontend (optional)

```bash
npm ci
npm run build
```

Source is in `frontend/`; build outputs are `static/app.js` and `static/app.css`. Flask serves these assets directly. After editing frontend source, rebuild. Python changes require restarting the server.

## Project layout

- `app.py` — Flask server, request validation, air-data and AI integrations.
- `templates/index.html` — HTML shell served by Python.
- `frontend/` — editable dashboard source and asset builder.
- `static/` — prebuilt browser assets and favicon.
- `tests/` — Python unit tests and browser verification script.
- `.env.example` — documented environment variables without secrets.

## Hosting & Deployment

Breathe is ready to deploy as a Python WSGI app (`wsgi:app` with `ProxyFix` enabled for TLS reverse proxies and SQLite-backed `SharedStore` for multi-worker rate limiting/caching):

### Option 1: Docker / Google Cloud Run / Fly.io
```bash
docker build -t breathe .
docker run -p 8080:8080 --env-file .env breathe
```
Wait for `GET /health` to return `{"status": "ok"}`.

### Option 2: Render (Blueprint) or Railway
- Push the repository (`.env` and `.env.*` are gitignored; set `GEMINI_API_KEY` and optional `OPENAQ_API_KEY` in the platform's secret environment settings).
- Render picks up `render.yaml` automatically (`healthCheckPath: /health`).
- Railway / Buildpack hosts pick up `Procfile` (`gunicorn --bind 0.0.0.0:${PORT:-8080} --workers 2 --threads 4 --timeout 60 wsgi:app`).
- Set `BREATHE_DB_PATH=/tmp/breathe.db` on ephemeral containers if `.sites-runtime` is read-only.

*(An unused private Sites registration was created earlier in `.openai/hosting.json`; this app runs as a Python WSGI server, not a Cloudflare Worker.)*
