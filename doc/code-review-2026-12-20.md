# Code review: 2026-12-20

Scope: automated gates, a quick browser fuzz, and a source review of the physics core
(`kinematics.ts`), the four screen models, and the view code for i18n, lifecycle and
preference wiring. This was not a full release CRC. Not run: a manual `?ea` session outside the
fuzz harness, `?stringTest`, `?listenerOrder=random`, `?showPointerAreas`, axe, a heap
comparison, and designer sign-off.

Revision reviewed: `ac6c668` on `main`, 4 commits ahead of `origin/main` (not pushed). Node
v26.13.0, which matches `devEngines`. Every finding was then fixed in a follow-up commit on `main`;
see [Resolution](#resolution).

## Gates

| Check | Result |
| --- | --- |
| `npm run lint` (Biome, `--error-on-warnings`) | pass, 87 files |
| `npm run check` (app, scripts, tests) | pass |
| `npm run check:architecture` | pass: 79 modules, 384 deps, 0 violations |
| `npm run check:unused` (Knip) | pass |
| `npm test` | pass: 5 files, 52 tests |
| `npm run test:architecture` | pass: 54 tests |
| `npm run build` | pass: one 2.73 MB JS chunk (882 kB gzip) |
| `npm run test:fuzz:quick` (pointer + keyboard, with `?ea`) | pass |
| `check-repo-compliance.sh RelativisticDynamics` | pass |
| `check-template-drift.sh RelativisticDynamics` | no drift |

Source greps found no `TODO`/`FIXME`, no native `Number.toFixed`, no stray `Sim*` names, and no
`setTimeout`/`setInterval`. Every screen's `*KeyboardHelpContent` is filled in, not the template
stub.

## Physics

No defects found. Checked by reading and by probe:

- `FourMomentum.boosted` is the correct general pure boost. `elasticCollision` (boost to CM,
  rotate, boost back) and the inelastic composite (√s > m₁ + m₂) are right.
- Fixed-target and collider threshold formulas are right. For example, triplet production gives
  K = (9 − 1)/2 · mₑ = 4mₑc², as expected.
- In the derivation preset, Σp_y is exactly zero because γ(total) = γ(v)·γ(w₀). The CM frame
  therefore moves along x, as `transverseReversalAngle` assumes.
- Probe across the three presets and three frames: Σγmu is conserved to about 1e-16
  everywhere. In the derivation, Newton's Σmu_y goes 0.12 → −0.12 in the lab and the mirror
  image in the moving frame, as the chapter says.
- The preset velocities (|u₁| = 0.82, |u₂| = 0.3) are inside the pad's 0.95 limit. The angle
  slider and `cmAngleProperty` share the range [−180°, 180°], and `setUp`'s wrap lands inside it.
  `FIELD_MIN_MV_PER_M` is 0.1, so a run's duration is never infinite.

## Findings

### 1. Display strings built by concatenation (confirmed, i18n)

About 25 places in `src/*/view` build visible or spoken text with template literals instead of
`PatternStringProperty` / `StringUtils.fillIn`. Translators cannot reorder these strings, and
the units are not localizable. Grouped by kind:

- **Hardcoded units and word order:** `" c"` after a speed (`EnergyMomentumControls.ts:158,188`,
  `EnergyMomentumReadoutNode.ts:39`, `AccelerateScreenView.ts:173`, `AvailableEnergyNode.ts:72`,
  `VelocityPadNode.ts:119`), `" ns"` and `" m"` (`AccelerateScreenView.ts:167,171`), and `°`
  (`CollisionsScreenView.ts:88`, even though `degreesPatternStringProperty` already exists and is
  used three lines further down).
- **Summary-content units passed pre-joined into patterns:** `AccelerateScreenSummaryContent.ts:38-43`
  and `EnergyMomentumScreenSummaryContent.ts:55,62`. A screen reader in French or Spanish hears
  "ns" and "m" as written in English.
- **Sentences joined with a space:** `CollisionsScreenSummaryContent.ts:55`,
  `EnergyMomentumScreenSummaryContent.ts:66`, and the Thresholds title
  (`ThresholdsScreenView.ts:70`, `"name:   equation"`). These belong in one pattern each, with
  the optional part as a second pattern.
- **Label + value:** `AccelerateTrackNode.ts:155-161` (`u = … c, {fasterThanLight}`),
  `EnergyTriangleNode.ts:156-158`, `AvailableEnergyNode.ts:144,147`, `ConservationPanel.ts:97`
  (`before → after`), and `CollisionsScreenView.ts:93` (`composite (sum)`).

Physics notation (`c`, `pc`, `mc²`, `E`, particle symbols in the reaction equation) is fine to
leave untranslated. Only the unit placement and the joining text need patterns.

### 2. `toLowerCase()` on localized strings (confirmed, a11y)

`CollisionsScreenSummaryContent.ts:41` lower-cases the frame name, and
`ThresholdsScreenSummaryContent.ts:74` lower-cases the configuration name. The checklist bans
ASCII case transforms on translated text: German nouns, for one, must stay capitalized. Add
lower-case variants to the a11y string files instead.

### 3. The "Show Newton's predictions" preference skips the Collisions screen (confirmed)

The sim preference (`?hideNewton`) reaches Accelerate and Energy–Momentum only. Collisions has
its own `model.showNewtonProperty` checkbox, which defaults to off, and the derivation preset
turns it on. The "Newton's prediction: 90°" readout row (`CollisionsScreenView.ts:95-112`) shows
whatever the preference says. So with `?hideNewton`, Newton still appears on Collisions.

Either pass the preference in and AND it with the screen checkbox (and with the 90° row), or
change the preference's label and `doc/model.md` to say it covers only the first two screens.

### 4. Mode-change announcement doubles up (confirmed by reading, minor)

`CollisionsScreenView.ts:389-394` announces every `modeProperty` change. The presets and Reset
All change the mode too. As a result:

- The head-on preset announces both "preset loaded" and "inelastic".
- Reset All after an inelastic run announces "elastic".

Announcing only when the mode radio buttons change the mode (an input-driven response) avoids
this.

### 5. Newton's 90° reference vanishes after dragging body 2 (suspected, minor UX)

`newtonReferenceVisibleProperty` requires `m1 === m2` and `u2.magnitude === 0` exactly. Keyboard
steps can return the pad to exactly zero. A pointer drag almost never can. Once a student has
touched pad 2 with the mouse, the row stays hidden until a preset or Reset All. A small tolerance
(or snapping the pad to the origin within one handle radius) would fix it. Not verified in a
browser.

### 6. `formatSignificant` uses native `toPrecision` (latent)

`chartUtils.ts:64` uses `String(Number(value.toPrecision(digits)))`. Rounding there is not
cross-browser stable, which is the reason the fleet bans `Number.toFixed`. It also prints
exponent notation for very small or very large values. The probe showed raw totals such as
`5.55e-17`. Every caller that can hit round-off cleans the value first (`ConservationPanel` and
the summary's `f` zero anything below 1e-9), so nothing wrong reaches the screen today. A new
caller would not be protected. Consider building it on dot's `toFixed` with a computed decimal
count, as `formatTickValue` and `formatBeta` already do.

### 7. Smaller items

- `main.ts` `credits` fields are all empty, so Help → About shows a blank credits block. This
  is a release gap, separate from `CREDITS.md`.
- No class sets `isDisposable: false`. Most view nodes link to their screen's model and are
  never disposed, which is fine for nodes that live as long as the screen. Marking them would
  make a stray `dispose()` fail loudly instead of silently leaking.
- The memory-leak suite covers only the two Energy–Momentum nodes that implement `dispose()`.
  Its header explains why (nothing is created at runtime), so this is a coverage note, not a
  defect.
- `ReactionFrameNode.ts:213` hardcodes `font-size:11px` inside RichText markup. Use a `FONTS`
  entry.
- A few layout offsets are still inline: `CollisionsScreenView.ts:137-138,142,203` (22, 18,
  16, 10), `stepTime(1 / 15)` at line 332, `VelocityPadNode.ts:103` (`/ 5`), and
  `EnergyMomentumDiagramNode` zoom headroom `1.08`.

## Resolution

All findings were fixed in one commit on `main`, after the review.

1. **Concatenated strings.** New patterns in all three locales:
   - `common`: `timeValuePattern`, `distanceValuePattern`, `labelValuePattern`, `beforeAfterPattern`,
     `sentencesPattern`.
   - `accelerate.fasterThanLightPattern`, which replaces `fasterThanLight`.
   - `collisions`: `compositeMassPattern`, `velocityValuePattern`.
   - `thresholds.titlePattern`.

   Every site listed above now uses `StringUtils.fillIn`, and its DerivedProperty or Multilink
   depends on the pattern, so a locale switch updates it. Two template literals remain, both
   documented notation: the reaction equation and `formatEnergy`'s value plus SI unit.
2. **`toLowerCase()`.** Replaced by `a11y.collisions.frameNames` and
   `a11y.thresholds.configurationNames`, which hold lower-case forms in each language. This also
   fixed a bug: the moving-frame summary read "Viewed from the frame moving at." with no speed. It
   now gives the speed.
3. **Newton preference.**
   - `CollisionsScreen` takes the sim preferences.
   - Newton's Σmu rows and the summary follow the screen checkbox AND the preference.
   - The checkbox and the 90° reference row are hidden when the preference is off.
   - Verified in Chromium with `?hideNewton`.
4. **Double announcement.** Presets and Reset All run with the mode announcement silenced. Only the
   radio buttons announce a mode change.
5. **90° reference.** A pointer release within 0.02 c of the pad's centre snaps the body to rest.
   Keyboard drags never snap, so fine steps away from rest still work. Equal masses are compared
   with a tolerance.
6. **`formatSignificant`.** Rebuilt on dot's `roundSymmetric` and `toFixed`. It never prints
   exponent notation or `-0`. Covered by `tests/formatting.test.ts`.
7. **Smaller items.**
   - Credits are filled in.
   - Screen-lifetime view nodes set `isDisposable: false`.
   - The forbidden-reaction message is two `Text` nodes using `FONTS`, with no inline style.
   - The inline offsets, the step-forward dt, the shift-drag divisor and the zoom headroom are now
     named constants.

Checks after the fix:
- lint, check, architecture and Knip all pass.
- `npm test`: 6 files, 58 tests. `test:architecture`: 54 tests. The headless soak passes.
- The build passes, and so do compliance, template drift and `test:fuzz:quick`.
- Chromium probes of the English, French and Spanish screens and summaries show correct text.

## Repository state

- `main` is 4 commits ahead of `origin/main` and has not been pushed.
- Local branch `template-sync-2026-12-20` holds the same four commits as `main` minus the
  `d1810f4` comment fix. It is superseded.
- Remote branch `origin/chore/template-sync` is already in `main` (`git cherry` shows `-`).
- Both branches can be deleted.

## Not covered

Pointer areas, `?stringTest` variants (relevant to finding 1), RTL rendering,
`?listenerOrder=random`, axe, a DevTools heap comparison, performance, and the companion sign-offs
(model.md designer review, credits).
