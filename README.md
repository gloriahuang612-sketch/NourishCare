# NourishCare

**Lunch review and follow-up for care homes.** Record the portions eaten at lunch, see the estimated protein eaten and decide what to check at the next lunch. Managers can use the weekly report to plan a handover. A companion [Codex Skill](skills/nourishcare-review/SKILL.md) checks synthetic records using the same calculation engine.

[**Open live demo**](https://gloriahuang612-sketch.github.io/NourishCare/app/) · [Try a sample tray](https://gloriahuang612-sketch.github.io/NourishCare/app/#sample) · [Download ZIP](https://github.com/gloriahuang612-sketch/NourishCare/archive/refs/heads/main.zip) · [Run the Skill](#run-the-skill) · [Methods](docs/methods.md) · [中文说明](docs/zh.md)

![Weekly overview for 50 fictional residents with daily counts, coverage by dish and an actionable list of trays](docs/overview-1440.png)

## Try the app

[Open the live demo](https://gloriahuang612-sketch.github.io/NourishCare/app/) in a browser. It uses fictional residents and a single simulated week, 1–7 November 2026. For offline use, [download the ZIP](https://github.com/gloriahuang612-sketch/NourishCare/archive/refs/heads/main.zip), extract it and double-click `app/index.html`.

1. **Try a sample tray.** On a fresh demo, R02 has a missing cod portion on 1 November. Imagine half was left. Select **50%**. The meal summary estimates 18.79 g of the 30.74 g of protein served. Both sides were finished.
2. **Add follow-up.** The suggestion is to ask how the cod tasted and check the next serving. Open **Follow-ups** to choose a time, mark the task done or reopen it. Under **Completed**, select an outcome.
3. **View R02 report.** Compare seven lunches, review missing observations and check the mean share of each main eaten. Switch to any of the 50 residents.
4. **Weekly report.** Open a resident with repeated untouched mains. Check gaps, estimated leftovers and the comparison decision. Both reports support **Download CSV** and **Print / PDF**.
5. **How it’s calculated.** Explore the independent two-lunch example for R01. Move the sensitivity slider from 17 to 18 points. **Reset demo** restores all trays and clears follow-ups.

![A care worker records half the cod and sees the estimate and a suggested conversation](docs/meal-1440.png)

[Resident report](docs/resident-1440.png) · [Weekly handover](docs/weekly-1440.png) · [Mobile follow-ups](docs/follow-ups-390.png) · [Mobile entry](docs/entry-390.png) · [Mobile result](docs/saved-390.png)

Edits and follow-ups stay in this tab’s session. If storage is unavailable, they last until reload. The app does not send notifications or sync across devices. Exported reports are separate local files.

## Why the comparison can wait

The supplied week contains 350 scheduled lunches. Only 111 of 175 chicken trays and 113 of 175 cod trays are complete. The app withholds the weekly ranking because neither main reaches the prototype’s 70% threshold. This prevents missing observations from silently becoming zero intake.

In the R01 example, the lunch with more protein served has less estimated protein eaten. The map explores how uncertainty in main portions could change that observation. Side estimates stay fixed. [See the calculation and assumptions](docs/methods.md).

## Run the Skill

The [nourishcare-review](skills/nourishcare-review) directory is self-contained. It works with Python 3.9+ and Node.js 18+ without additional runtime packages. From the repository root, try the command directly.

```sh
python3 skills/nourishcare-review/scripts/review.py --gaps 5
python3 skills/nourishcare-review/scripts/review.py --example R01 --points 17 18
python3 skills/nourishcare-review/scripts/review.py --json
```

To enable it in a Codex project, copy the entire `skills/nourishcare-review` directory into that project's `.agents/skills/` directory. Start a new session in that project and try the following prompt.

> Use $nourishcare-review to explain whether the weekly protein comparison is ready. Show three missing observations and suggest one practical next step.

For other fictional schedules, use the [CSV input contract](skills/nourishcare-review/references/input.md). The Skill reads its bundled week or a compatible local CSV. Browser session edits are separate.

## Rebuild and test

From the repository root with Python and Node on the path, run these commands. The build validates the raw CSVs and refreshes both the standalone HTML and the bundled Skill assets.

```sh
python3 build.py
node tests/engine.cjs
node tests/insights.cjs
python3 tests/skill.py
```

The optional browser suite needs Google Chrome, Playwright and axe-core. It opens the actual file offline, checks seven viewport widths, exercises the main workflows and saves screenshots under `evidence/`. See [test notes](docs/testing.md) for the setup and limitations.

## Scope and credits

This is a digital health prototype by **Gloria H**, developed with AI assistance in planning, implementation and testing. It uses simulated tray records. It has not been trialled in a care home or validated for clinical decisions. Do not enter real resident information or share it in issues.

Original code, documentation and synthetic examples are available under the [MIT licence](LICENSE). Food values come from [UK CoFID 2021](https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid). Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). The bundled [DM Sans](src/fonts/dm-sans-LICENSE.txt) and [Newsreader](src/fonts/newsreader-LICENSE.txt) fonts retain their SIL Open Font Licences.
