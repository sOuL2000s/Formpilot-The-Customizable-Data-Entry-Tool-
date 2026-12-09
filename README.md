# FormPilot

**Fill any web form from your spreadsheet — with one bookmark.** No extension, no server, no account, nothing leaves your browser.

Data-entry work is the same loop all day: look at a row, type it into a form, click Save, repeat. FormPilot does the typing.

1. **Load your data** — drop a CSV / Excel (.xlsx) / JSON file, or paste cells straight from a spreadsheet.
2. **Map the fields** — click *✨ Auto-map*, or click a field on the page and pick the column. Teach it once; it is remembered per site.
3. **Fill** — type a name or ID, press Enter. FormPilot fills the form, you check it, you click Save. Next record.

It works on ordinary forms and on awkward ones: React/Angular/ASP.NET forms, radio and checkbox groups, dropdowns, rich-text boxes, tables of repeated rows, Shadow DOM and same-origin iframes.

## Start here

| I am… | Go to |
|---|---|
| **A person who just wants to use it** | open the installer page (`site/index.html`, or its GitHub Pages address) and follow the three steps, or read [**Getting started**](docs/GETTING_STARTED.md) |
| **Customizing it for my work** | [Customizing cookbook](docs/CUSTOMIZING.md) |
| **Publishing / developing** | [GitHub setup](docs/GITHUB_SETUP.md) · [Architecture](docs/ARCHITECTURE.md) · [Contributing](docs/CONTRIBUTING.md) |

### Install in 30 seconds
Open the installer page and **drag the FormPilot button to your bookmarks bar** (show the bar with Ctrl+Shift+B). Click it on any page with a form. That is all — no extension, no account.

> Some sites forbid bookmark scripts. Use the Tampermonkey userscript option (also on the installer page) for those. See [TROUBLESHOOTING](docs/TROUBLESHOOTING.md).

## What it can do

| | |
|---|---|
| **Data** | CSV, TSV, Excel `.xlsx` (multiple sheets, real dates), JSON, paste from clipboard; search by any column; first-row-is-header option |
| **Mapping** | auto-map by name / synonyms / data type · click-to-map · *Learn from a filled form* · rule mappings (section + column position) for repeated tables |
| **Transform** | templates like `{First} {Last\|upper}`, `{Phone\|digits\|slice:-10}`, `{DOB\|date:YYYY-MM-DD}`, `{#\|pad:4}` — 30+ filters ([TEMPLATES](docs/TEMPLATES.md)) |
| **Fill** | native-setter + events (React-safe), option matching with synonyms (`M` → *Male*), human typing mode, preview, **undo** |
| **Flow** | auto-advance, hotkeys, *🔎 Detect*, grid fill for repeated rows, opt-in **auto-run** (fill → Save → next) |
| **Reuse** | profiles per job, export/import as JSON, **personalised bookmark** that carries your mapping (and optionally data) |
| **Privacy** | everything stays in your browser; data in `sessionStorage` by default ([SECURITY_PRIVACY](docs/SECURITY_PRIVACY.md)) |

## Docs

- [**Getting started**](docs/GETTING_STARTED.md) — plain-language walkthrough, start here
- [Customizing cookbook](docs/CUSTOMIZING.md) — templates, dates, dropdowns, tables, sharing
- [User guide](docs/USER_GUIDE.md) — every feature
- [Mapping guide](docs/MAPPING.md) · [Templates & filters](docs/TEMPLATES.md) · [Profiles & sharing](docs/PROFILES.md)
- [Recipes](docs/RECIPES.md) — ready-made setups (orders, CRM, student records, …) · [Marksheets recipe](recipes/marksheets/README.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md) · [Security & privacy](docs/SECURITY_PRIVACY.md)
- [Architecture](docs/ARCHITECTURE.md) · [Contributing](docs/CONTRIBUTING.md) · [Publishing on GitHub](docs/GITHUB_SETUP.md) · [Changelog](CHANGELOG.md)

## Develop

```bash
npm install
npm run build      # src/*.js → dist/ (bundle, minified bundle, bookmarklet, userscript) + site/ (installer page)
npm test           # 13 jsdom unit tests
npm run test:e2e   # real-browser tests (pip install playwright openpyxl; playwright install chromium)
npm run serve      # http://localhost:8080 — installer + practice form
```

## Responsible use

FormPilot **never submits a form on its own** unless you switch on Auto-run and pick the Save button yourself. It can type wrong values if your data is wrong — always review. Only use it on systems you are authorised to enter data into.

MIT licensed.
