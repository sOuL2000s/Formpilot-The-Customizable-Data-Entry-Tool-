# Recipes

Ready-made ways to use FormPilot. Each is "load data → map → fill".

## Contacts into a CRM
Columns: `First Name, Last Name, Email, Phone, Company`. Auto-map handles it. Use `{Phone|digits|slice:-10}` if the CRM wants ten digits, `{Email|lower}` for clean e-mails.

## Orders with repeated line items
Columns `Item, Qty, Price`, one row per line. Open the order page, **Grid fill 5** → the next five records land in rows 1–5. Increase the number for longer orders.

## Spreadsheet with dates in Excel
Import the `.xlsx` directly — dates arrive as `YYYY-MM-DD`; pick the output notation per mapping (`date:DD/MM/YYYY`).

## Same form, daily batch (hands-off)
Map once → More ▸ Automation ▸ pick **Save** → *Start auto-run…* (20). Check the first two by hand. It stops on any problem (missing field, validation message that keeps the same record on screen).

## Student/marks entry (tables repeated per class)
See [`recipes/marksheets`](../recipes/marksheets/README.md): a Python helper turns collected marks into a wide CSV **and** a FormPilot profile that uses rule mappings for the Class 10 / Class 12 tables.

## Anything unusual?
1. Try Auto-map. 2. Click-to-map what is left. 3. If a label repeats, add a `ctx` rule or `nth` ([MAPPING](MAPPING.md)). 4. Still stuck → [TROUBLESHOOTING](TROUBLESHOOTING.md).
