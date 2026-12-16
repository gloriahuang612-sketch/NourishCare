# NourishCare

**An offline lunch review for care homes.** A catering manager can see which trays need checking before comparing protein intake. Care staff can record how much of each item was eaten. A companion [Codex Skill](skills/nourishcare-review/SKILL.md) checks synthetic records using the same calculation engine.

[Download ZIP](https://github.com/gloriahuang612-sketch/NourishCare/archive/refs/heads/main.zip) · [Try the app](#try-the-app) · [Run the Skill](#run-the-skill) · [Methods](docs/methods.md) · [中文说明](docs/zh.md)

![Weekly overview for 50 fictional residents with daily counts, coverage by dish and an actionable list of trays](docs/overview-1440.png)

## Try the app

[Download the project](https://github.com/gloriahuang612-sketch/NourishCare/archive/refs/heads/main.zip), extract it and double-click `app/index.html`. The file contains the data, charts, fonts and application code. It works offline without a server, login or installation.

1. **This week** opens on 1–7 November 2026. Select a day or main to filter the tray list. The weekly totals stay in view.
2. **Review** R02 on 1 November. In a simulated shift, suppose half the cod was left. Choose **50%** and return to the overview. The complete count rises from 224 to 225 and both side dishes keep their original values.
3. **Main uneaten** shows an explicit zero for the main. An unobserved portion stays blank. An uneaten main can still have a missing side.
4. **How it’s calculated** explains the rules and includes a separate two-lunch example for R01. Compare 17 and 18 percentage points on the sensitivity map. **Reset demo** restores the original records.

<p>
  <img src="docs/entry-390.png" width="245" alt="Before a simulated edit, cod is unrecorded and the two sides are complete">
  &nbsp;&nbsp;
  <img src="docs/saved-390.png" width="245" alt="After choosing half the cod eaten, the two side portions remain unchanged">
</p>

Edits stay in the current browser tab’s session. If browser storage is unavailable, edits only last until reload. There is no cross-device sync. The screenshots show a simulated workflow.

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
python3 tests/skill.py
```

The optional browser suite needs Google Chrome, Playwright and axe-core. It opens the actual file offline, checks seven viewport widths, exercises the main workflows and saves screenshots under `evidence/`. See [test notes](docs/testing.md) for the setup and limitations.

## Scope and credits

This is a digital health prototype by **Gloria H**, developed with AI assistance in planning, implementation and testing. It uses simulated tray records. It has not been trialled in a care home or validated for clinical decisions. Do not enter real resident information or share it in issues.

Original code, documentation and synthetic examples are available under the [MIT licence](LICENSE). Food values come from [UK CoFID 2021](https://www.gov.uk/government/publications/composition-of-foods-integrated-dataset-cofid). Contains public sector information licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). The bundled [DM Sans](src/fonts/dm-sans-LICENSE.txt) and [Newsreader](src/fonts/newsreader-LICENSE.txt) fonts retain their SIL Open Font Licences.
