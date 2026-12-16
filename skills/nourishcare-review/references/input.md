# Input contract

Use one UTF-8 CSV row for every scheduled lunch. Pass a fictional roster size and consecutive date range independently so missing rows are detected. Only the derived tray format below is accepted by this command. The application build converts its original item-level CSV to this format.

```csv
resident,date,main_code,main_eaten,rice_eaten,broccoli_eaten
R01,2026-11-01,18-323,0.25,1,1
R01,2026-11-02,16-373,0.75,1,1
```

```sh
python3 scripts/review.py --csv two-lunches.csv --residents 1 --start 2026-11-01 --days 2 --example R01 --points 17 18
```

- Use only simulated resident codes R01, R02, …, R99, R100, up to R999, starting with R01. Use 1–31 consecutive days. Keep the exact header and column order. Include every resident on every date exactly once.
- Fractions range from 0 to 1. Use 0.5 for half eaten. Leave a missing observation empty, including the last field when appropriate. Do not use percentage signs, names, free text or real records.
- Code 18-323 denotes 100 g grilled chicken breast. Code 16-373 denotes 100 g baked cod. Each tray includes 150 g boiled basmati rice and 80 g boiled broccoli. These are cooked edible weights. Use this workflow only for this fixed menu.
- Each example needs both lunches complete and one of each main. Whole-schedule means weight complete trays equally, regardless of resident. Both mains must reach 70% coverage. If no tray is scheduled for a group, the required count is undefined.
- A successful run prints Markdown or JSON even if the comparison is withheld. Invalid data or command options produce non-zero exit status. Optional gap details are limited to 20 rows.

## Calculation

Protein eaten for each item equals edible grams × protein per 100 g × fraction eaten ÷ 100. D is mean chicken-lunch protein minus mean cod-lunch protein, in grams. A positive D favours chicken. Round only for display.

For a bound e, constrain each observed main fraction f to [max(0, f − e), min(1, f + e)] before averaging the endpoints. Keep side estimates fixed. Compare low chicken against high cod for the lower endpoint of D, and the opposite for the upper endpoint. At ±25 points an interval containing zero is Fragile, including contact within 10⁻⁹ g. Otherwise it is Robust. A bisection search across 0–100 points finds first contact. A null result means unreachable.

Food values come from [UK CoFID 2021](https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid), sheet 1.3 Proximates. Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). The example records are synthetic.
