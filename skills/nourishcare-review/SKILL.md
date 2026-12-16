---
name: nourishcare-review
description: Audit synthetic care-home lunch records for missing portions, check whether a chicken versus cod protein comparison can be shown, and test its sensitivity to visual estimation errors. Use for the NourishCare demo or compatible fictional schedules.
license: MIT for code. CoFID food values are under the Open Government Licence v3.0.
---

# NourishCare Review

Use the bundled read-only command with Python 3.9+ and Node.js 18+. Resolve paths relative to this skill directory. Run locally without uploading data. Use fictional tray records only. If the user supplies a CSV, check [the input contract](references/input.md) first. Never substitute demo results for a failed input.

## Choose the scope

- For a management review, run `python3 scripts/review.py`. Add `--gaps 5` if a short list of missing observations would help.
- For a worked example, run `python3 scripts/review.py --example R01 --points 17 18 25`. This considers the first two dates for the specified resident. Report it separately from the whole schedule.
- For structured output, append `--json`. The CLI reads the CSV on disk. Browser edits stay in their tab.

## Explain the decision

Lead with the scope, the counts and what staff could check next. Reproduce the command's decision before interpreting it.

- **Withheld.** Report each dish's complete and scheduled counts and the number still needed. A dish with no scheduled trays has no valid denominator. Never reconstruct a hidden ranking or impute missing portions. A zero means none eaten. A main can be untouched and also have an unrecorded side.
- **Available.** Compare mean grams served and estimated eaten across complete trays. For a fragile comparison, suggest weighing a sample of portions and leftovers. For a robust one, consider asking residents about preferences. If the result only touches equality, describe a possible tie.
- **Sensitivity.** Keep the fixed assessment at ±25 percentage points separate from requested scenarios. Vary only the mains. Bounds are hypothetical. The 70% rule cannot exclude selection bias. Avoid clinical conclusions.

If validation fails, describe the reported field or schedule problem. Preserve the input unchanged. For methods and data credits, see [the analysis notes](references/input.md#calculation).
