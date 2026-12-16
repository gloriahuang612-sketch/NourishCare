# Test notes

From the root, run `python3 build.py`, `node tests/engine.cjs` and `python3 tests/skill.py`. No third-party packages are required for those commands.

| Check | Behaviour under test |
| --- | --- |
| Coverage | 69/100 and 122/175 fail. 70/100 and 123/175 pass if the other main qualifies. |
| Observations | An unknown main blocks the example. Zero eaten is valid. Filling and undoing a tray restores the exact prior state. |
| Sensitivity | R01 cannot reverse at 17 points and can at 18. Touching equality is fragile. Per-tray clipping of [0, 1] yields [0.375, 0.625] at 25 points. |
| Invalid input | Reject duplicate trays, unknown codes, incomplete schedules, out-of-range fractions and unsupported portions. |
| Standalone Skill | Copy the Skill to a temporary directory. Test the supplied week, two-day examples, alternate simulated rosters and errors. Verify that blocked output omits the comparison and that the CSV is unchanged. |

## Optional browser suite

With Google Chrome installed, use an isolated checkout and run the following commands.

```sh
npm install --no-save --no-package-lock --ignore-scripts playwright@1.62.1 axe-core@4.14.1
node tests/browser.cjs
```

The suite loads the bundled HTML via a local file URL with network access disabled. It checks widths of 320, 390, 768, 820, 1024, 1280 and 1440 pixels. The 390 and 1440 pixel runs also exercise filters, editing, undo, reset, session reload, the sensitivity slider, scope changes, keyboard focus and the coverage gate. The 390 pixel run uses touch emulation. Screenshots and logs go to an ignored evidence directory.

The December 2026 local run with Chrome 159 found no external page requests, uncaught JavaScript errors or axe violations in the scanned views. Automated checks do not certify accessibility. Physical phones, other browser engines, screen readers and care-home field use remain untested.

Use only fictional examples for tests and bug reports. Changes to the app's source or sample data require rebuilding the HTML and Skill assets. Re-run the tests and check relevant screenshots before proposing a change.
