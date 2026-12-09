# Mapping guide

A mapping is `{ to: field descriptor, from: template, fmt }`.

## Field descriptors
FormPilot describes a field by several clues so it can find it again after a reload or on a similar page:

| clue | meaning |
|---|---|
| `label` | visible label (from `<label>`, aria, table row text, placeholder, name…) |
| `sub` | column header when the field sits in a table |
| `ctx` | the section it belongs to (fieldset legend or nearest heading) |
| `id`, `name`, `css` | technical hints, used only as tie-breakers (many frameworks regenerate them) |
| `nth` | which one, when several fields match (0 = first, **-1 = last**) |
| `kind` | text, select, radio, checkbox, checkgroup, rich text, combobox… |

Resolution is scored, not exact: a label that changed slightly still matches; a clearly different field does not (threshold 30). If several fields tie, `nth` picks.

## Rule mappings (for repeated names)
Some pages repeat the same label in several places — e.g. a marks table for Class 10 *and* Class 12, each with *Mathematics*, *Full* and *Obtained* boxes. Write the descriptor by hand (profile JSON or the rule editor):

```json
{ "to": { "label": "mathematics|maths", "ctx": "class 12|higher secondary|!10", "nth": -1 }, "from": "{12th Mathematics}" }
```
- `a|b` = either; `!x` = must **not** match; `nth: -1` = last box in the row ("Obtained"), `0` = first ("Full").
- Matching is case/accent-insensitive.

## Kinds of fields
- **Text/number/date/e-mail/phone/textarea/rich text** — value typed with real events.
- **Select / combobox** — option matched by exact text, value, synonyms (`M`→Male, `Y`→Yes, state codes…), prefix, then fuzzy.
- **Radio group** — the option text is matched the same way.
- **Checkbox** — `yes/true/1/y/x/✓` ticks, `no/false/0/blank` unticks.
- **Checkbox group / multi-select** — separate values with `;` or `,`.
- **Date inputs** — output format is chosen per mapping; native `<input type=date>` always gets `YYYY-MM-DD`.

## Dates
Day-first or month-first is a setting (*More ▸ Settings ▸ Dates in my data are*), because `03/04/2024` is ambiguous. Excel date cells need no setting. See `date:` in [TEMPLATES](TEMPLATES.md).
