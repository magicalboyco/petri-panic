# Experiment 7 — Distillery District busker illustration (review candidate)

**Status:** Generated for review on 2026-11-29; **NOT imported or live**. Do not mark illustration integrated until a verified image asset exists in `assets/story/`, the renderer maps level7, deployment passes, and user gives art signoff.

## Existing canon (source: `index.html`)
- Story ID `level7`, place “Distillery District”, visual “A street performer waves at Trung for the third time.”
- Current dialogue: “Meet Orbit! Orbit draws nearby BioBits closer.” / “Oh! Haven't we met before?”
- Experiment 6 established burgundy suit, pink roses and concert tickets; Experiment 8 later has gifts rescued in Church–Wellesley.

## Newly generated image candidate
- Working title: *The Encore Nobody Ordered*
- Trung cheerfully talks to Scott on his smartphone while an exuberant accordionist starts serenading him again.
- Outfit: silver-lilac swept hair, black glasses, goatee, burgundy jacket and scarf, messenger satchel.
- Continuity: roses, tickets and secured romantic cake box, before Gordon eats some roses in Experiment 10.
- Props: accordion, open instrument case, “SORRY, CASH ONLY” tip bucket.
- Place cues: Distillery District brick lanes, Gooderham & Worts overhead industrial lettering and warm festoon lights. Canadian heritage complex details grounded in Parks Canada and Destination Toronto descriptions.
- Final generated preview saved in conversation as `petri-panic-level7-distillery-busker-review.webp`, **not present in GitHub**. Preserve this original source before import.

## Art QA before approval
- Ensure Scott's face and outfit on phone match established Scott reference (pink shirt, dark vest/blue music-office era); currently face is generic enough to require comparison.
- Verify legibility of the tip jar, hand geometry and romantic props at in-game story-panel crop.
- Match high-detail Kensington/Drake anime benchmark, but avoid unnecessary extra flags or contradictory architecture.
- Tone: Trung is happy and amused, not afraid or humiliated; musician friendly, not threatening.

## Exact implementation acceptance
1. Obtain approved clean original candidate as binary asset; optimize to portrait WebP/JPEG without losing facial details.
2. Add `assets/story/level7-distillery-busker.webp` to GitHub.
3. Add level7 mapping in `storyArt` in `index.html` and confirm story line correctness; preserve Orbit tutorial.
4. Run source/browser tests and visually check mobile story card for cropping/legibility.
5. Verify GitHub Pages deploy and image URL then update Monday status to **Done**. Until then keep **Ready for Review**.

Sources: `index.html`, `docs/toronto-production-sequence.md`, Distillery District heritage references.
