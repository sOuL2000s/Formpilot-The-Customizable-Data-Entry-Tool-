# Profiles & sharing

A **profile** = settings + one or more **pages** (each with its mappings and optional Save button). Make one per job ("Orders", "Student records"). Switch in *More ▸ Profiles*.

## Storage
| what | where | lifetime |
|---|---|---|
| profiles & mappings | `localStorage` (this browser, this site's origin) | until you clear it |
| your data + progress | `sessionStorage` by default | until the tab closes |
| (optional) data + progress | `localStorage` if *Keep data ▸ In this browser* is on | until you delete it |

Note: browser storage is **per site (origin)**. A profile you made on `a.example.com` is not visible on `b.example.com` — export/import it, or use a personalised bookmark.

## Export / import
*More ▸ Backup & share* downloads `name.fpprofile.json` (mappings only — **no data**). Import it anywhere. The format is plain JSON, version-tagged `{"formpilot":1, …}` and safe to hand-edit or generate (see `recipes/marksheets`).

## Personalised bookmark
Builds a bookmark that contains FormPilot **plus your profile** (and optionally the data). Drag it to the bookmarks bar; one click on a new computer/browser and you are ready. With data included, treat the bookmark as confidential.

## Sharing with colleagues
Export the profile, send the JSON. They import it and load their own data. Never share a profile exported *with data* unless the data is meant to be shared.
