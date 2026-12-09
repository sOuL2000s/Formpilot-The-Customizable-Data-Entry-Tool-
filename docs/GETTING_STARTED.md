# Getting started (no technical knowledge needed)

FormPilot is a **bookmark that types for you**. You give it a spreadsheet, it fills a web form from one row at a time. You check the result and press the website's own Save button.

> **Time needed:** about 5 minutes the first time, seconds after that.

---

## 1 · Put the button on your browser (once)

1. Open the FormPilot web page (the *installer page*; your administrator or the repository owner gives you the link — it ends in `github.io/…`). If you only have the files, open `site/index.html` in your browser.
2. Show your bookmarks bar: **Ctrl + Shift + B** (Mac: **⌘ + Shift + B**).
3. **Drag the purple FormPilot button** from the page up onto the bookmarks bar.

That is the whole installation. Nothing was downloaded, nothing was installed, and nothing needs administrator rights.

*Button won't drag?* On the same page open "The button won't drag", copy the code, create a bookmark by hand and paste the code as its address.

---

## 2 · Practise on the practice form

1. On the installer page click **Try the practice form** (or open `site/playground.html`).
2. Click the **FormPilot** bookmark. A purple panel appears on the right.
3. **Data tab** → click **Try demo data** → click **Use 3 records →**.
4. **Map tab** → click **✨ Auto-map**. Rows turn green when a column is matched to a field.
5. **Fill tab** → click **▶ Fill this record**. The form fills in. Try **👁 Preview** and **↩ Undo** too.

You have just done everything you will ever do, on a form where mistakes don't matter.

---

## 3 · Do it for real

### Prepare the spreadsheet
| Do | Example |
|---|---|
| One row per person / order / record | each student on its own row |
| First row = column names | `First Name`, `Email`, `Joining Date` |
| Name columns like the form's labels | the form says *Mobile number* → column `Mobile number` or `Phone` |
| Save as `.xlsx` or `.csv` | |

### Run it
1. Open the website's form, click the **FormPilot** bookmark.
2. **Data** → drop your file onto the panel (or *Choose file…*). Check the preview and press *Use N records →*.
3. **Map** → *✨ Auto-map*. Look through the list:
   - A wrong column? Pick another from the drop-down on that row.
   - A field missing? Press **🎯 Click fields**, click that box on the page, choose the column.
   - A field you never want filled? Choose **— don't fill —** in its drop-down.
4. **Fill** → find the person (type part of a name in the search box) → **👁 Preview** (optional) → **▶ Fill this record**.
5. Look at the page. If it is right, press the **website's** Save button.
6. FormPilot jumps to the next person automatically. Repeat 4–5.

### If the page reloads after saving
The FormPilot panel disappears (that is how browsers work). **Click the bookmark again.** Your data, mapping and your place in the list are still there.

---

## 4 · Everyday tips

- **Keyboard:** `Alt+Shift+Enter` fills · `Alt+Shift+←` / `→` previous / next · `Alt+Shift+F` shows / hides the panel.
- **Lost your place?** Press **🔎 Detect** — FormPilot looks at the page and finds which record it is showing.
- **Wrong values typed?** **↩ Undo** restores what was there before.
- **Come back tomorrow:** the mapping is remembered per website. Load the new data and fill.
- **Different job, different form?** *More ▸ Profiles ▸ New* keeps each job's mapping separate.
- **Colleague needs the same set-up?** *More ▸ Backup & share ▸ Profile* gives you a small file (no data inside). They import it in the same place.

## 5 · When something isn't right

| Problem | What to do |
|---|---|
| Nothing happens when I click the bookmark | Some sites block bookmarks — use the **Tampermonkey userscript** option on the installer page. |
| "Field not found" | Press **↻** on the Map tab, or re-pick that field with **🎯 Click fields**. |
| A drop-down stays on "Select" | The words in your sheet don't match the site's options. **👁 Preview** tells you which. Fix the sheet or see [Customizing](CUSTOMIZING.md#a-dropdown-or-radio-button-doesnt-match). |
| Dates come out reversed (03/04 vs 04/03) | *More ▸ Settings ▸ Dates in my data are* → choose day-first or month-first. |
| The site says the box is empty although I see text | *More ▸ Settings ▸ Type like a human*. |

More: [Troubleshooting](TROUBLESHOOTING.md) · [Customizing cookbook](CUSTOMIZING.md) · [Full user guide](USER_GUIDE.md)

## Is it safe?
Yes. FormPilot has no server and makes no network requests. Your spreadsheet is read inside your browser tab and is forgotten when you close it (unless you switch on "keep data in this browser"). It never presses Save or Submit by itself.
