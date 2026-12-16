# How the lunch review works

## From a tray to a weekly comparison

The [source snapshot](../data/synthetic.csv) contains 12,000 item rows for 50 fictional residents over 30 days. The web application selects the 350 lunches from 1 to 7 November 2026. Its [food table](../data/foods.csv) contains eight extracted CoFID records. The four below form the fixed lunch menu.

| Item | Food code | Cooked edible weight | Protein per 100 g |
| --- | --- | ---: | ---: |
| Grilled chicken breast | 18-323 | 100 g | 32 g |
| Baked cod | 16-373 | 100 g | 23.9 g |
| Boiled basmati rice | 11-858 | 150 g | 2.8 g |
| Boiled broccoli | 13-503 | 80 g | 3.3 g |

The portion eaten is a fraction between 0 and 1. For each item, multiply cooked weight by protein per 100 g, divide by 100 and multiply by the observed fraction. Add all three items for the tray total.

A complete tray has one known main and both sides with all three observations present. A zero is valid. The denominator includes every scheduled tray in its main group. The weekly comparison requires at least 70% in **each** group, evaluated before rounding. The worked example requires one complete lunch of each main. Weekly means weight each complete tray equally. The people in the groups may differ.

## When could the ordering change?

Let x and y denote the respective mean fractions of chicken and cod eaten. Sx and Sy are the mean grams of protein eaten from the sides in each group.

```text
D = 32x + Sx − 23.9y − Sy
```

The line D = 0 marks equal estimated intake. For an error bound e, clip each recorded main fraction f to [max(0, f − e), min(1, f + e)] before averaging the lower and upper bounds. Pair low chicken with high cod to minimise D and do the opposite to maximise it. Keep the sides fixed.

At ±25 percentage points, a range containing zero is **Fragile**, even when it only touches zero. Otherwise it is **Robust** under these assumptions. The tolerance is 10⁻⁹ g. Changing the slider explores a different scenario while the classification stays fixed. A bisection search over 0–100 points finds the smallest bound at which a tie is possible.

For R01, the chicken lunch supplied 38.84 g of protein and the cod lunch supplied 30.74 g, including sides. The recorded portions imply 14.84 g and 24.765 g eaten respectively. The first tie is possible near 17.75 points. At 18 points the opposing extremes are 20.60 g and 20.463 g. The ranking can reverse.

The bounds are hypothetical and do not provide a confidence interval. Meeting the coverage rule cannot rule out missingness bias. This prototype cannot establish health outcomes.

## Meal, resident and weekly reports

The [report functions](../src/insights.js) read the trays parsed by the original engine. No result from the test fixtures is read by the site.

- **Meal.** Estimate the protein consumed for a complete tray only. Divide by protein served on that tray for the percentage. A missing portion prompts verification. An untouched main, partly eaten main, sides left or fully eaten meal each lead to a different discussion prompt.
- **Resident.** Show one week of lunches. Each main’s mean share eaten uses every recorded fraction for that main, including an explicit zero even if a side is missing. Each bar for protein requires a complete tray. The resident report highlights a difference in observed shares only with at least two observations of each dish. Repeated untouched mains take priority. These rules are descriptive prompts and cannot show why someone left food.
- **Weekly.** Pool complete trays across the home by day for the mean grams of protein served and eaten. Each day shows its own denominator. Estimate grams of main left as served grams × (1 − recorded fraction), averaged over recorded mains. This excludes sides and unknown main fractions. Do not infer total kitchen waste from this sample.
- **Handover.** A resident with two or more explicitly untouched mains appears in the review list. This is an operational choice with no diagnostic meaning. Weekly chicken and cod protein estimates and their comparison remain withheld until both coverage checks pass. The CSV uses the same decision.
- **Follow-ups.** Each source has at most one task. Staff choose a time and optionally record a predefined outcome. If edits change the underlying suggestion, the list requests review. The list sends no reminders and accepts no free text. Reloading a tab with session storage available keeps the entries. Reset restores the baseline and clears the list.

## Reproducibility

The [JavaScript engine](../src/engine.js) is the source of truth. The build copies it byte for byte into the Skill, alongside the derived menu and one row per scheduled lunch. The app reads the original data, and the Skill reads a rectangular schedule. Both call the same review and sensitivity functions. The independent [Python reference](../verify.py) and [expected values](../expected.json) are test fixtures only.

Food values come from [Public Health England, CoFID 2021](https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid), sheet 1.3 Proximates. Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).
