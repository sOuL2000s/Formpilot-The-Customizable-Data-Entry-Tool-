# Templates & filters

In a mapping's "from" box write a column name, or a template mixing text and `{Column}` placeholders.

```
{First Name} {Last Name|upper}          → Asha RAO
{Phone|digits|slice:-10}                → last ten digits
{Date of Birth|date:DD/MM/YYYY}         → 14/03/1995
{#|pad:4}                               → 0001, 0002 … (record number)
{Country|default:India}                 → India when the cell is empty
{Marks|when:100}                        → 100 only if Marks is not empty
REF-{Last Name|slice:0,3|upper}-{today} → REF-RAO-2026-12-09
```
Column names are case/space/punctuation-insensitive. Filters chain left to right with `|`; arguments follow `:`. Unknown columns turn the row red in the Map tab and block that field (nothing wrong is typed).

**Specials:** `{#}` record number (1-based) · `{today}` today as `YYYY-MM-DD`.

## Filters
| filter | effect |
|---|---|
| `trim` `collapse` `nospace` | whitespace clean-up |
| `upper` `lower` `title` `upperfirst` | case |
| `digits` `num` `int` `round:2` | numbers |
| `pad:6` `pad:6,0` | left-pad |
| `slice:0,3` `slice:-10` | substring (negative = from the end) |
| `first` `last` `rest` `initials` | words |
| `replace:a,b` | swap text |
| `default:x` `when:x` | fallback / conditional output |
| `prefix:x` `suffix:x` | add text |
| `date:FMT` | reformat dates; tokens `YYYY YY MMMM MMM MM M DD D` |
| `phone10` `yes` | last 10 digits · normalise to yes/no |

The **Format** dropdown on each mapping applies a final pass (UPPERCASE, number only, date…) after the template.
