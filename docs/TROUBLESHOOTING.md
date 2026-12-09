# Troubleshooting

**Nothing happens when I click the bookmark.** The page's Content-Security-Policy may block `javascript:` URLs (some banking/GitHub-like sites). Use the **userscript** (Tampermonkey/Violentmonkey, in `dist/formpilot.user.js`) instead — it is not subject to that rule.

**The bookmark won't save (Firefox: Save does nothing).** Firefox rejects bookmark addresses over 65,536 characters. Since 1.0.2 the FormPilot bookmark is compressed to ~43 KB and saves fine; if you still see this, you are using an older copy of the button — reload the installer page and drag it again. (A personalised bookmark with a lot of data can exceed the limit; use *Export profile* instead.)

**Other "won't save" cases:** Use *Copy* on the installer page and paste it as the bookmark's URL by hand, or use the small **loader** bookmark (needs the site to allow loading scripts from your GitHub Pages).

**Field shows "not found".** The page changed or loaded late. Press *↻*; if the label differs, re-map it (click-to-map). For repeated labels see rule mappings.

**Value appears but the site says the field is empty.** The site validates on its own events. Turn on *Type like a human* (More ▸ Settings) — it types key by key.

**A dropdown stays on "Select".** The option text differs from your data. Open Preview, see the "no matching option" note, and either change the data or use `replace:` in the template.

**Wrong dates (03/04 vs 04/03).** Set *Dates in my data are* (More ▸ Settings). Excel date cells are not affected.

**My data disappeared.** By default data lives in `sessionStorage` (cleared when the tab closes). Set *More ▸ Settings ▸ Keep data* to *In this browser* or use the personalised bookmark.

**The page reloads after Save and I lose the panel.** Your mapping and data survive; click the bookmark again (or use the userscript so it re-appears automatically).

**Auto-run stopped.** It stops on purpose when a field is missing, nothing was filled, or the same record comes back after Save (the site probably rejected it). Fix the cause, then run again.

**Inside an iframe from another site.** Browsers forbid access to cross-origin frames. Open the frame's URL in its own tab and run FormPilot there.

**`Deploy site` workflow fails with `HttpError: Not Found` / `Failed to create deployment (status: 404)`.** GitHub Pages is not enabled for the repo. Settings ▸ Pages ▸ Source ▸ **GitHub Actions**, then re-run the workflow. (Private repos need a plan that includes Pages.)
