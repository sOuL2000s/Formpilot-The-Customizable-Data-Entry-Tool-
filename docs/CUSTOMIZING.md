# Customizing FormPilot — the cookbook

Everything here is done in the **Map** tab. Each form field has a drop-down listing your columns. You never write code. For anything beyond "this column → this field", choose **✎ Custom text / template…** at the bottom of that drop-down and type a **template** in the box that appears (there is also a **+ column** helper to insert column names).

A template is normal text where `{Column Name}` means "put that column's value here".

---

## Join, split and reshape

| I want… | Write this | Result for *Asha / Rao* |
|---|---|---|
| Full name in one box | `{First Name} {Last Name}` | Asha Rao |
| "Last, First" | `{Last Name}, {First Name}` | Rao, Asha |
| Initials | `{First Name\|initials}` | A |
| Only the first word | `{Full Name\|first}` | (first word) |
| An e-mail from a name | `{First Name\|lower}.{Last Name\|lower}@school.edu` | asha.rao@school.edu |

## Clean up values

| Problem | Template |
|---|---|
| Extra spaces | `{Name\|trim}` |
| Should be CAPITALS | `{Name\|upper}` |
| Should be Title Case | `{Name\|title}` |
| Phone with spaces / +91 | `{Phone\|digits\|slice:-10}` (last 10 digits) |
| Needs a prefix | `{ID\|prefix:EMP-}` |
| Percent sign | `{Marks\|suffix:%}` |
| Round a number | `{Score\|round:1}` |
| Leading zeros | `{Roll\|pad:5,0}` → `00042` |

## Dates

The form wants a different style than your sheet:

```
{Date of Birth|date:DD/MM/YYYY}
{Date of Birth|date:YYYY-MM-DD}
{Joined|date:D MMM YYYY}         → 5 Mar 2024
```
Tokens: `YYYY YY MMMM MMM MM M DD D`. Whether `03/04/2024` means 3 April or 4 March is a setting: **More ▸ Settings ▸ Dates in my data are**. Excel date cells are always understood.

## Same value every time / fallbacks

| I want… | Write |
|---|---|
| Always "India" | `India` |
| "India" only if the cell is empty | `{Country\|default:India}` |
| Fill only when the cell has something | `{Marks\|when:100}` (writes 100 when Marks isn't empty, nothing otherwise) |
| Today's date | `{today}` |
| A running number (1, 2, 3…) | `{#}` or `INV-{#\|pad:4}` → INV-0001 |

## A dropdown or radio button doesn't match

FormPilot already knows common short forms (`M`→Male, `F`→Female, `Y`→Yes, `N`→No, country and state codes…) and tolerates small spelling differences. If a site uses unusual wording:

1. Press **👁 Preview** — it tells you which value found no match.
2. Either fix the cell in your spreadsheet, or translate it in the template:
   `{Category|replace:Gen,General}`
3. For several translations at once, chain them: `{Category|replace:Gen,General|replace:SC,Scheduled Caste}`.

## Tick-boxes and multiple choice

- A single tick-box ticks for `yes / true / 1 / y / x / ✓` and unticks for `no / false / 0` or blank.
- A group of tick-boxes (e.g. *Skills*): put the choices in **one cell separated by `;`** → `JavaScript; Python`.

## Tables with repeated rows (order lines, subjects)

- **One record per row of the table** (e.g. each order line is one record): *Fill tab ▸ Advanced ▸ Grid fill*, choose how many rows, press the button. The next N records land in rows 1…N.
- **One record fills a whole table** (e.g. a student's marks, each subject a different column): see the next section.

## Pages that repeat the same label (Class 10 vs Class 12, Billing vs Shipping)

**You usually don't have to do anything.** When you map a field from the Map tab (or with **🎯 Click fields**), FormPilot automatically remembers *which section* it is in (the heading or legend above it) and *which box in the row* it is (first, second, … last). So mapping the *Mathematics* box under "Class 10" and the one under "Class 12" gives two independent mappings, and they keep working after a reload.

Tip: in a table with several columns (e.g. *Full marks* | *Obtained*), map one box in each column; FormPilot remembers the column heading.

Only if you generate profiles by program (for example hundreds of subject rows) do you write these hints by hand — see [Mapping guide ▸ Rule mappings](MAPPING.md#rule-mappings-for-repeated-names). A ready-made generator is in [`recipes/marksheets`](../recipes/marksheets/README.md).

## Several jobs, several set-ups

**More ▸ Profiles**: *New* creates an empty set-up (own mappings, own settings). Switch between them any time. *Rename* / *Delete* are there too.

## Share a set-up

**More ▸ Backup & share ▸ ⬇ Profile (no data)** downloads a small `.json` file. A colleague imports it from the same place. Your data is never inside it unless you choose *⬇ With data*.

## Hands-free batches (use with care)

1. On the real form, check that one record fills correctly.
2. **More ▸ Automation** → press **🎯 Pick button** and click the website's Save button.
3. **Fill tab ▸ Advanced ▸ Start auto-run…** and enter a small number (try 2).

FormPilot will fill → click Save → go to the next record, and **stops at the first problem** (missing field, nothing filled, the same record coming back). You are responsible for what gets saved; always test with 2 first.

## Keep your data for later

By default data is forgotten when you close the tab. **More ▸ Settings ▸ Keep data ▸ In this browser** keeps it (on this computer only).

## A bookmark that already knows my set-up

**More ▸ Personalised bookmark** builds a bookmark containing FormPilot *and* your mapping (optionally the data). Drag it to the bookmarks bar; one click on any computer and you are ready. If you include data, treat the bookmark as confidential.

---

Not covered here? See [Templates & filters](TEMPLATES.md) (the complete list) and [Mapping guide](MAPPING.md).
