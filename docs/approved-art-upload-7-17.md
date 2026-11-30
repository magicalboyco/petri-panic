# Approved story artwork delivery — Experiments 7 and 17

The two user-approved illustrations were supplied in the ChatGPT conversation on 2026-11-30. They were optimized from the uploaded originals at 1122×1402 into WebP (quality 88) and packaged for transfer.

## Exact game-ready asset locations
- `assets/story/level7-distillery-busker.webp` — 440,994 bytes; cheerful Trung in burgundy holding Scott's video call, roses, gifts and tickets, with fictional accordion busker in the Distillery District. Scott appears as depicted in user's approved final artwork.
- `assets/story/level17-kensington-avril.webp` — 428,686 bytes; Avril Lavigne returning gift to Trung on skateboard in Kensington Market.

## Current integration state
GitHub commit `3b644c3` adds these keys to the `storyArt` map in `index.html` and upgrades the image-error fallback to the original Professor Trung portrait when the expected asset is absent.

**Important: This commit does not include the actual image binaries.** Both files must be placed at the paths above before either appears in the live game. Do not mark the task Done until verified.

## Finishing steps
1. Extract the attached file pack `petri-panic-approved-scenes-7-17.zip` from the November 30 ChatGPT conversation. Its internal paths begin with `assets/story/`.
2. On GitHub, open `assets/story/` in the `magicalboyco/petri-panic` repository, choose **Add file → Upload files**, and drag the two extracted `.webp` files there. Commit on main.
3. Verify the URLs:
   - `https://magicalboyco.github.io/petri-panic/assets/story/level7-distillery-busker.webp`
   - `https://magicalboyco.github.io/petri-panic/assets/story/level17-kensington-avril.webp`
4. Re-run the source/browser/Safari CI tests; test the two scene portraits in portrait and landscape on actual phones and confirm the intended character designs remain legible.
5. Mark the two Monday tasks **Done** only after file availability and runtime check. Until then, label them **In Progress — binary asset transfer pending**.

No new image should be substituted for the two approved uploaded originals. Do not confuse the earlier rejected accordion sign variation with the user-accepted image.
