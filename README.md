# Aeris

> **Weather outside, wealth in motion.**
> Live weather, air quality, world clocks and precious-metal rates in one calm, editorial dashboard.

[![Live demo](https://img.shields.io/badge/live%20demo-aeris--tau--six.vercel.app-0E2A23?style=flat-square&logo=vercel&logoColor=C8F169)](https://aeris-tau-six.vercel.app/contact.html)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![Zero dependencies](https://img.shields.io/badge/dependencies-0-0E2A23?style=flat-square)

Aeris is a polished, responsive, multi-page frontend built with semantic HTML, modern CSS and dependency-free vanilla JavaScript. There is no framework, no bundler and no API key to configure — serve the repository root with any static server and everything runs in the browser. Accounts, preferences and messages are demo-only and stay in `localStorage` / `sessionStorage`.

**Live deployment:** [aeris-tau-six.vercel.app/contact.html](https://aeris-tau-six.vercel.app/contact.html)
**Repository:** [github.com/deeppakhare/aeris](https://github.com/deeppakhare/aeris)

---

## Table of contents

- [Live demo & deployment](#live-demo--deployment)
- [Pages](#pages)
- [Demo account](#demo-account)
- [Tech stack](#tech-stack)
- [Live data sources](#live-data-sources)
- [Run it locally](#run-it-locally)
- [Project structure](#project-structure)
- [Design system](#design-system)
- [Browser storage keys](#browser-storage-keys)
- [Notes & limitations](#notes--limitations)
- [Credits](#credits)

---

## Live demo & deployment

Aeris is deployed as a static site on **Vercel** — try it live without installing anything:

| Destination | Live link |
| --- | --- |
| Contact page | [aeris-tau-six.vercel.app/contact.html](https://aeris-tau-six.vercel.app/contact.html) |
| Landing page | [aeris-tau-six.vercel.app](https://aeris-tau-six.vercel.app/) |
| Live dashboard | [aeris-tau-six.vercel.app/home.html](https://aeris-tau-six.vercel.app/home.html) |
| Sign in | [aeris-tau-six.vercel.app/login.html](https://aeris-tau-six.vercel.app/login.html) |
| Create account | [aeris-tau-six.vercel.app/signup.html](https://aeris-tau-six.vercel.app/signup.html) |

Because the project is fully static with no build step, the repository root deploys as-is on Vercel and can also be served by any other static host such as GitHub Pages, Netlify or Cloudflare Pages.

---

## Pages

| Page | File | What it does |
| --- | --- | --- |
| Landing | `index.html` | Editorial hero, live preview widgets (weather, AQI, gold), feature sections and a demo newsletter form. |
| Sign in | `login.html` | Validated demo sign-in with password visibility toggle, "remember me", a one-click demo-credentials fill and redirect to the dashboard. |
| Sign up | `signup.html` | Client-side validation, live password-strength meter (Weak / Fair / Good / Strong), confirm-password and demo terms, duplicate-email checks, then auto sign-in. |
| Dashboard | `home.html` | Greeting and live local clock, world clocks, live weather + 5-day outlook, US AQI with pollutant breakdown, live gold & silver rates, city search with suggestions, "use my location" and a persistent °C/°F toggle. |
| Contact | `contact.html` | Validated message form (saved to `localStorage` with a reference code), demo address, email and hours, copy-to-clipboard email, LinkedIn / Instagram / Twitter links and an FAQ accordion. |
| Not found | `404.html` | On-brand 404 page with working local clock and quick links back into the app. |

The header and footer are rendered from one place (`assets/js/app.js`), so auth state, navigation and footer links stay consistent on every page. The footer's "Live modules" links jump straight to `#weatherPanel`, `#aqiPanel`, `#clockPanel` and `#metals` on the dashboard.

---

## Demo account

| Field | Value |
| --- | --- |
| Email | `demo@aeris.app` |
| Password | `Aeris@123` |
| Name | Aarav Mehta |

- **Sign-up** saves new users to `aeris.users.v1` and rejects emails that already exist (including the demo account).
- **"Remember me"** on sign-in decides whether the session lives in `localStorage` (persists across browser restarts) or `sessionStorage` (cleared when the tab closes).
- The dashboard, landing page and contact page are all viewable without an account.
- This is a front-end demo — never reuse a real password.

---

## Tech stack

| Layer | What Aeris uses |
| --- | --- |
| Markup | Semantic HTML5 — landmarks, skip link, labelled controls and ARIA states |
| Styling | Hand-written modern CSS — custom properties, Grid, Flexbox, `clamp()`, scroll-snap, print and reduced-motion media queries |
| Behaviour | Dependency-free vanilla JavaScript — small IIFEs, no framework, no bundler and no package step; scripts load with `defer` |
| Data | Keyless public APIs — Open-Meteo, Gold-API and ExchangeRate-API |
| Storage | `localStorage` and `sessionStorage` only — no backend, no cookies, no database |
| Fonts & icons | Google Fonts (Instrument Serif, Manrope, JetBrains Mono) and hand-drawn inline SVG |
| Hosting | Vercel static deployment |

---

## Live data sources

All APIs are public, keyless and CORS-friendly. Requests time out after 12 seconds.

| Data | Source | Endpoint |
| --- | --- | --- |
| Current weather + 5-day forecast | [Open-Meteo](https://open-meteo.com/) | `https://api.open-meteo.com/v1/forecast` |
| Air quality (US AQI, PM2.5, PM10, O₃, NO₂) | [Open-Meteo Air Quality](https://open-meteo.com/en/docs/air-quality-api) | `https://air-quality-api.open-meteo.com/v1/air-quality` |
| City search & suggestions | [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) | `https://geocoding-api.open-meteo.com/v1/search` |
| Gold spot price (XAU) | [Gold-API](https://gold-api.com/) | `https://api.gold-api.com/price/XAU` |
| Silver spot price (XAG) | [Gold-API](https://gold-api.com/) | `https://api.gold-api.com/price/XAG` |
| USD → INR exchange rate | [ExchangeRate-API](https://www.exchangerate-api.com/) | `https://open.er-api.com/v6/latest/USD` |

### How gold & silver are converted

Gold-API returns USD per troy ounce. Aeris converts each quote to Indian rupees using the live USD → INR rate:

```
1 troy ounce   = 31.1034768 g
per gram (₹)   = (USD per troy ounce ÷ 31.1034768) × USD → INR
gold per 10 g  = per gram × 10        (24K equivalent)
silver per kg  = per gram × 1,000     (999 equivalent)
```

Every quote is clearly labelled **indicative & delayed** and is **not investment advice**.

### Resilient loading

Each dashboard module loads independently: weather + forecast, air quality and metals can succeed or fail on their own. While loading, panels show skeleton placeholders; on failure they show a friendly message with a **Try again** button. Refreshing keeps the previous reading visible and reports any failure with a toast. Out-of-order responses are ignored via request sequence counters.

---

## Run it locally

No install or build step is required. Clone the repository and serve the folder over HTTP:

```bash
git clone https://github.com/deeppakhare/aeris.git
cd aeris
python -m http.server 5500
# then open http://localhost:5500
```

Any static server works — for example `npx serve .` or the VS Code Live Server extension — or download the ZIP from GitHub and serve the extracted folder. Opening the HTML files directly with `file://` mostly works too, but a local server is closer to production. An internet connection is needed for Google Fonts and the live APIs.

### Installable web app

`site.webmanifest` gives Aeris an app name, theme colour, standalone display mode and SVG icon. Browsers that support web app installation (Chrome, Edge and others) can pin Aeris as an app from the address bar or share menu; it launches at `home.html`.

---

## Project structure

```text
aeris/
├── index.html          Landing page
├── login.html          Sign in
├── signup.html         Sign up
├── home.html           Live dashboard
├── contact.html        Contact & FAQ
├── 404.html            Not-found page
├── .editorconfig       Shared editor rules (UTF-8, LF, 2-space indent)
├── favicon.svg
├── site.webmanifest    Web app manifest (name, theme colour, SVG icon)
├── README.md
└── assets/
    ├── css/
    │   ├── base.css        Design tokens, reset, shared components, header/footer, toasts
    │   ├── landing.css     Landing page styles
    │   ├── auth.css        Sign-in / sign-up split layout and form styles
    │   ├── dashboard.css   Dashboard grid, widgets, metals, skeletons, responsive rules
    │   ├── contact.css     Contact layout, form, info cards, socials, FAQ
    │   └── 404.css         Not-found page
    └── js/
        ├── app.js          Shared helpers: auth state, header/footer, clocks, toasts, icons
        ├── api.js          Live data layer (Open-Meteo, Gold-API, ExchangeRate-API)
        ├── landing.js      Landing page live preview + newsletter
        ├── auth.js         Sign-in and sign-up validation
        ├── dashboard.js    Dashboard loading, rendering, search, geolocation, units
        └── contact.js      Contact form, socials, copy email, FAQ
```

Scripts are always loaded with `defer`, `app.js` first, then `api.js` (where live data is used), then the page script.

---

## Design system

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#f4f1e8` | Warm ivory page background |
| `--forest` | `#0e2a23` | Deep green for dark panels and primary actions |
| `--lime` | `#c8f169` | Primary accent on dark surfaces |
| `--orange` | `#e36f43` | Editorial italic highlights |
| `--gold` / `--silver` | `#e9ad3c` / `#a9b6c0` | Precious-metal accents |
| `--red` | `#d64d43` | Validation errors |

- **Type:** Instrument Serif for display headlines, Manrope for UI text, JetBrains Mono for numbers, clocks and tickers.
- **Components:** pill buttons, live-status pills, skeletons, toasts, form fields, cards and the auto-generated footer live in `base.css`; page styles compose them.
- **Accessibility:** skip link, semantic landmarks, `aria-current` navigation, labelled icon buttons, `aria-busy` on loading panels, `role="alert"` on errors, keyboard-navigable city search (`ArrowUp` / `ArrowDown` / `Enter` / `Escape`), visible focus rings and `prefers-reduced-motion` support. Password fields on sign-in and sign-up show a live **Caps Lock is on** hint while typing.
- **Responsive:** tuned breakpoints at 1040px, 760px, 700px, 600px and 560px; the forecast becomes a horizontal scroll-snap row on phones and there is no horizontal overflow at 320px.
- **Print-friendly:** a dedicated `@media print` stylesheet hides the header, footer, toasts and skip link, flattens colours and shadows to black on white, and appends the URL after external links.

### Keyboard & print quick reference

| Action | Where | Shortcut / behaviour |
| --- | --- | --- |
| Focus city search | Live dashboard | `/` (when not already typing in a field) |
| Move through city suggestions | Live dashboard search | `ArrowUp` / `ArrowDown` |
| Choose a suggestion | Live dashboard search | `Enter` |
| Dismiss suggestions | Live dashboard search | `Escape` |
| Print any page | Site-wide | Use the browser's Print command; chrome and controls are hidden and content prints cleanly on white |

---

## Browser storage keys

| Key | Written by | Contents |
| --- | --- | --- |
| `aeris.session.v1` | Sign in / sign up | Active session (local or session storage depending on "remember me") |
| `aeris.users.v1` | Sign up | Demo accounts created on this device |
| `aeris.flash.v1` | Auth flows | One-time toast message carried across a redirect (session storage) |
| `aeris.newsletter.v1` | Footer form | Demo newsletter subscription |
| `aeris.messages.v1` | Contact form | Up to 25 most recent demo messages with reference codes |
| `aeris.location.v1` | Dashboard | Last selected city or geolocated coordinates |
| `aeris.unit.v1` | Dashboard | Preferred temperature unit (`"c"` or `"f"`) |

Clearing site data in your browser resets everything to defaults.

---

## Notes & limitations

- This is a frontend demonstration: there is no backend, database, real authentication or email delivery. Do not use real credentials.
- Everything runs client-side, including on the live Vercel deployment — demo accounts, sessions, preferences and contact messages stay in that browser on that device and are never uploaded anywhere.
- Weather, AQI and geocoding come from Open-Meteo; precious-metal and FX figures come from third-party public APIs and may be delayed or temporarily rate-limited.
- Social links point to the platform home pages and are clearly labelled as demo links — replace them with real profiles when adapting the project.
- The demo studio address, email and opening hours on the contact page are illustrative.
- Data and market figures are provided for demonstration only and are **not financial advice**.

---

## Credits

- Weather, air-quality and geocoding data from [Open-Meteo](https://open-meteo.com/).
- Gold and silver spot prices from [Gold-API](https://gold-api.com/).
- USD → INR exchange rates from [ExchangeRate-API](https://www.exchangerate-api.com/).
- Typefaces: [Instrument Serif](https://fonts.google.com/specimen/Instrument+Serif), [Manrope](https://fonts.google.com/specimen/Manrope) and [JetBrains Mono](https://fonts.google.com/specimen/JetBrains+Mono) via Google Fonts.
- Built and maintained by [@deeppakhare](https://github.com/deeppakhare).
