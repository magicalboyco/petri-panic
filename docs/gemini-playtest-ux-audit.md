# External playtest UX/UI audit — Gemini

Reported by the project owner on 2026-12-06. Treat the supplied report as tester observations, not a completed independent reproduction. The screenshots and missing-art investigation are tracked in issue #9. The release is not ready.

## P0 — Launch and progression
- Experiment 21 Tomorrow Lab is implemented (era 21, boss Omega Bloom, DNA progression). Regular and Hard completion paths cap unlock progression at 21; the report's exact dead end still needs a browser reproduction. Commit d85bddf puts preparation content in its own scroll region, retains Back/Start in a separate non-scrolling footer, validates the selected era/level at launch, and removes duplicated setup controls. 
- Commit 0f6cb98 adds actual Experiment 20 -> 21 progression via the existing DNA test shortcut, verifies locked 21 before 20 completion, and checks visible, uncovered Start button on 1280x720, 390x844, and 844x390. Browser execution is NOT confirmed. The same commit corrects an obsolete test that expected the old generic intro portrait.
- Welcome CTA explicitly names selected mode; selection no longer silently advances to the difficulty screen. Confirm via browser tests.
- Do not badge Experiment 21 Coming Soon: it is implemented; artwork and end-to-end acceptance remain incomplete.

## P1 — Gameplay and story
| Finding | Source change or remaining work |
|---|---|
| Keepers vs Guardians | d85bddf replaces standalone visible terms in main game. Separate review gallery and docs still need scan. Internal identifiers remain compatible. |
| Dish figure-ground contrast | 8d50f7f adds tinted agar and inner rim; adds distinctive dashed Guardian ground rings including Scuttle. Measure and visually inspect each era on actual devices. |
| First-run watering | 8d50f7f prompts first three successful water drops. Test prompt behavior; no change to biology or economy. |
| Wishie story beat | Missing level20-celine-goose-roadblock.jpg remains a critical asset recovery blocker. Retain the intended gag; do not rewrite to conceal the missing illustration. Existing story guardian card renders newly unlocked Guardians; verify Wishie actually appears and add explicit ability spotlight if necessary. |
| Title and mode text contrast | d85bddf adds dark rose headline and darker active mode text. Actual computed contrast still needs measurement. |
| HUD progress | d85bddf ties bar to DNA count, adds accessible description, removes duplicated corner stamps. Check non-DNA modes. |
| Story cropping | Prior commit 185bf18 uses contain and removes camera zoom. Verify with real approved images; missing source binaries are still unresolved. |

## P2 — Polish
| Finding | Source change or remaining work |
|---|---|
| Audio density | d85bddf collapses controls into a Sound & settings drawer, hides drawer during setup. Contextual Test sound logic and persistent shortcut still pending. |
| Reset | d85bddf and 8d50f7f hide when saved data absent and require two confirmations. Settings placement done; test destructive action only with disposable progress. |
| Decorative handheld buttons | d85bddf simplifies footer badge to avoid fake interactive controls. |
| Duplicate Adventure heading | d85bddf removes inner duplicate. |
| Guardian roster clipping | d85bddf removes nested clipped roster scrolling in preparation and keeps a single scroll region. 8d50f7f adds equipped-slot numbers; explicit target slot swapping remains pending. |
| Shop | d85bddf removes misplaced prep note, replaces green microbe with matching pink Baby Glob vector, adds BioBits mark to prices. Affordability contrast and scrolling/tabs still pending. |
| Mode card icon system | Custom mode vectors (including water gauge), further viewport spacing, idle dish motion, Tomorrow Lab thumbnail and rounded Atomic corners remain pending. |

## Validation gates
- Run full source, Chromium and WebKit tests, confirm latest commit actually deployed; no claim of runtime pass based on JS parsing alone.
- Verify launch footer bounding rectangle, click hit target and scroll reachability, including after regular or hard progress to Experiment 21.
- Verify active mode text >= 4.5:1; measure UI controls and review dish, sprites and all era layouts.
- Inspect all art URL responses and every story page, including level20 and finale; use strict story-art release check (not the beta source-smoke's staged-image warnings).
- Review all outstanding items in existing Monday workstreams before expanding scope. Do not mark any audit item Done until behavior and image delivery are verified.
