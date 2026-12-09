# User guide

> New here? Read [Getting started](GETTING_STARTED.md) first; recipes for common wishes are in the [Customizing cookbook](CUSTOMIZING.md).

## The three steps

Click the **FormPilot** bookmark on the page where you enter data. A small panel appears (drag its header to move it; ✕ hides it, the round pill brings it back).

### 1 · Data
- **Drop a file** (CSV, Excel, JSON) or **paste** cells copied from a spreadsheet. First row = column names (untick "first row is a header" in the import options if yours has none).
- Excel files with several sheets show a sheet picker. Dates are converted to text like `2024-03-05`.
- No data handy? **Try the demo data** and the practice form (`playground.html`).

### 2 · Map
Each *mapping* says: "this field on the page ← this column (or template) from my data".
- **✨ Auto-map** guesses by label, synonyms (*mobile* ≈ *phone*) and the kind of data (looks like an e-mail → e-mail field). It always shows an **Undo** toast.
- **Click-to-map**: press *🎯 Click fields*, click the field on the page, choose a column. Works on fields Auto-map missed.
- **Learn from a filled form**: fill one record by hand, then press *🎓 Learn* — FormPilot matches what you typed to your data and builds the mapping.
- Edit any row: change the column, write a template, pick a format (date, number, UPPERCASE…), or choose "— don't fill —".

Mappings belong to a **page** (matched by site + path, `*` wildcards allowed) inside a **profile**. Open the same site tomorrow and everything is still there.

### 3 · Fill
- Search by any column (all words must match), or use ◀ ▶.
- **▶ Fill this record** types everything. Check the page. Click the site's own Save button.
- **Preview** shows what *would* be typed, without typing. **Undo** restores the previous values.
- By default FormPilot moves to the next pending record after a fill; statuses (done / flagged / skipped) are remembered.

**Hotkeys:** `Alt+Shift+Enter` fill · `Alt+Shift+←/→` previous/next · `Alt+Shift+F` show/hide.

## Special situations
- **Tables of repeated rows** (order lines, marks tables): use *Grid fill* (More ▸ Advanced on the Fill tab) to put the next N records into rows 1…N, or use rule mappings — see [MAPPING](MAPPING.md).
- **The page already shows a record** and you lost your place: *🔎 Detect*.
- **Same data, many pages** (a wizard): add another page in the Map tab; each page keeps its own mappings.
- **Long runs**: More ▸ Automation ▸ pick the Save button, then *Start auto-run…*. It stops on the first problem. You are responsible for what it saves — test with 2 records first.

## Keeping your work
Profiles live in this browser. Use **More ▸ Backup & share** to export them, or **Personalised bookmark** to make a bookmark that already contains your mapping — and optionally your data (then treat the bookmark like the data itself). See [PROFILES](PROFILES.md).
