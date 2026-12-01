# Changelog

All notable changes to Celly. The format follows [Keep a Changelog](https://keepachangelog.com/),
and the project uses `MAJOR.MINOR.PATCH` with a `v0.2` product label.

## Offline hand-tracking upgrade

- **Offline Windows launch:** the production build ships the model, WASM and fonts. Double-click
  `Launch Celly Offline.cmd` to start the loopback server with an installed Node.js 24 runtime.
- **Holographic hands:** continuous finger surfaces deform from the same landmarks as the pointer.
  The tracking HUD displays localized guidance and recovery states.
- Tracking interruptions cancel unfinished gestures without synthesizing clicks. Worker errors
  and stalled inference surface a retry instead of leaving tracking silently busy.

## [Unreleased] — study build

The research instrument: three selectable learning conditions, a mandatory end-of-session quiz and
survey, and per-participant profiles that can be exported and compared.

### Added

- **Mode gate** on first launch: hand tracking, mouse, or a text-only textbook. The choice is a
  recorded data field, not a preference.
- **Guided tour** that spotlights each region of the real interface and explains it in the
  participant's own mode; steps whose anchor is hidden (the whole 3D app in text mode) are skipped.
- **Textbook condition**: eight chapters, a table of contents, figures described in words, a
  glossary and a reading timer — no 3D, no camera, and the render loop is stopped.
- **Study quiz** (10 questions from the same bank as the Test page) with per-answer timing.
- **Post-experience survey**: three Likert scales, a five-point preference, a 0–10 recommendation
  and a free-text comment.
- **Research panel** (`G` or the chart button): every participant on the device, a per-mode
  comparison table, and CSV / per-answer CSV / JSON exports.
- Participant profiles persisted under `celly:v03:session` and `celly:v03:archive`, with
  field-by-field sanitisation on read.
- `S` opens the study quiz; `G` opens the study data.
- **Reset view** in the control panel: rotation, scale and selection back to the default framing
  in one press, so a participant who has spun or zoomed the cell far from home is not stuck.
- **Isolate** and **Undo** on the organelle card, and a gentle focus dim on the rest of the cell
  when a part is selected.
- **Mobile & touch support** (`src/core/pointerControls.ts`): one-finger / mouse drag to rotate,
  two-finger pinch and mouse wheel to zoom, tap to select/dismiss, and horizontal swipe on quiz and
  flashcard cards.
- **Responsive phone & tablet shell**: `viewport-fit=cover` for iOS safe areas, two-row top bar
  below 820 px, 44 × 44 px minimum touch targets under `pointer: coarse`, readable ≥ 12 px intro
  copy, visible gesture/pointer hint above the structure rail, and landscape phone framing.

### Fixed

- `CellyApp.dispatch()` now forwards `state` intents to the active page, clearing `rotateAnchor` on
  release so auto-rotate resumes and preserving `scaleBase` across a zoom gesture instead of
  compounding.
- Mouse-mode copy across onboarding, guided tour, mode gate and 3D pages now matches actual
  pointer/touch controls.

- Switching language mid-quiz or mid-survey no longer discards the answers already given.
- "Start a new participant" no longer deletes the archive of earlier participants.
- The tour no longer spotlights hidden elements in the text condition.
- The webcam preview is no longer stretched: the frame takes the stream's own aspect ratio
  instead of forcing 16:9 with `object-fit: fill`.
- Rotation no longer spins on a trembling hand: the palm delta is deadzoned, eased and capped,
  and the gain dropped from 7 to 4.5.
- Two-hand scale starts reliably (a stale click candidate no longer vetoes it) and only reacts to
  a real change in hand separation.
- Hand detection no longer flashes: tracking confidence 0.5 → 0.35 and the hand-loss window
  420 → 550 ms, so a held hand survives one weaker frame.
- Isolation and focus dimming now actually render: three.js bakes `transparent` into the shader,
  so the flag change needs `needsUpdate` to take effect.
- The camera preview no longer overlaps the switches (the control panel is a flex column).
- The onboarding's last step is reachable on a short window: the overlay scrolls and Skip is
  pinned to the overlay root.
- The info card is short enough to keep its buttons visible; a pinch that lands on the cell while
  it is open dismisses it instead of selecting through.
- Article link updated to the new post.

## [0.2.2] — 2026-10-31

A hand-overlay and onboarding pass. The 3D hand meshes are gone: the hands are now a light
21-joint / 21-bone skeleton in the Cellab style, the first-run flow runs the real camera preview,
and the surrounding chrome yields to the scene on small screens.

### Added

- **Skeleton hand renderer** (`src/scene/skeletonHand.ts`): 21 rounded joints and 21 bone segments,
  including the four palm links (`0→17`, `5→9`, `9→13`, `13→17`). Left is mint `#7ee0c3`, right is
  amber `#ffd166`; the index tip is white, the pinch tips warm white, and an additive glow marks the
  pinch contact. A dark 4.5 px underlay and a rimmed joint shader keep it readable over the membrane
  and bloom, and joints keep a constant CSS-pixel size.
- **Live onboarding hands check** — the hands step embeds the mirrored webcam preview with the
  skeleton and landmark counters, an inline **Enable camera** / retry button, a visible **Skip**, a
  12 s camera timeout and inline permission/insecure-context errors. Escape and the backdrop close
  the flow, and focus is trapped while it is open.
- **Per-page narrow-viewport framing** — the lab caps its pullback at 1.7×, Test at 1.8× and
  Knowledge at 2.35×, so the cell stays large on a 390×844 screen instead of shrinking to fit the
  graph's wider layout.
- **Distance-compensated knowledge labels** — labels target ~19 px and clamp to 1–2.4× with padded
  collision boxes, so they stay legible when the camera pulls back.

### Changed

- **Hand placement** now uses display-oriented world landmarks: the app mirrors MediaPipe world once
  at the frame boundary, `HandLayer` places every joint on the camera ray through its world delta,
  anchors landmark 8 to the cursor, and scales from metric `handScale / 0.094` (clamped 0.7–1.4).
  The old palm-basis retarget, skinning and bone display are unused, so the skeleton tip and pinch
  contact now project exactly under their tracked points.
- **`showFeedback`** is now the skeleton visibility toggle, labelled **Hand skeleton + landmarks**.
- **Toasts** dock top-right under the topbar on desktop and above the collapsed sheet/structure rail
  at ≤1080 px; camera/tracking toasts stay hidden while onboarding carries the same message inline.
- **HUD** keeps only its header and hand count while no hands are in frame, and the Test page hides
  the left rail entirely; the structure rail and overlays reserve the sheet band.
- **`scripts/fetch-assets.mjs`** now removes stale `public/hands_*.glb` files instead of copying them.
- **`scripts/verify-hands.mjs`** measures the skeleton (`skeletonIndexOffsetPx`, point/segment counts,
  source) and settles the pre-pinch aim before each selection attempt.

### Removed

- `src/scene/handRig.ts`, `src/scene/lowPolyHand.ts`, `src/scene/handMath.ts` and their unit tests.
- The `?hands=glb` path, the procedural-hand setting and the generated low-poly mesh.
- The deployed `public/hands_*.glb` meshes (9 MB total) and the GLB copy step in asset provisioning.

### Fixed

- Onboarding could stall on "No hands yet" with the camera action elsewhere and no visible way
  forward; the hands step now owns the preview, the enable/retry action and the status copy, so the
  check and the control are in the same place.
- The hands step no longer scrolls at 1440×900; the card grows to `min(760px, 92vh)`.
- A pinch glow could land off-screen because the thumb and index screen coordinates were added to
  already-absolute values.
- The skeleton wrist was mirrored twice on its way to the renderer; mirroring now happens once, at
  the frame boundary.
- The cell was cropped or reduced to a thumbnail on portrait phones; the lab now pulls back only
  as far as the cell needs.
- Toasts could cover the structure rail or the control sheet on small screens.
- Knowledge labels became unreadable specks when the camera pulled back.
- The control-panel thumbnail showed its LIVE badge over an empty "Camera off" frame before the
  camera started; the idle row now reads **Camera off** and the badge appears only when live.

### Verification

- `npm run typecheck`, `npm run lint`, `npm test` (91 unit tests) and `npm run build` pass.
- Playwright e2e: 10/10, including skeleton source/counts, index-tip placement and two-hand scale.
- Deterministic skeleton suite: 0 page errors, 21 points / 21 segments in every sample, 0 px drawn
  index-tip offset, ≤0.5 px wrist offset, selection 10/10 with 1.6 px mean aim error (the first
  approach from 110 px away dominates the mean; the other nine attempts are ≤1.4 px).

## [Unreleased] — 2026-10-24

An efficiency and touch pass: the startup hand is now generated low-poly geometry, rendering follows
an explicit phone/tablet/desktop budget, and the control panel becomes a bottom sheet on small
screens without changing the 21-bone tracking or selection contract.

### Added

- **Device profiles** (`src/core/device.ts`) for phone, tablet and desktop: default quality, DPR
  caps, antialias, shadows, bloom, shadow-map size, floor/ring tessellation, dust count and camera
  constraints. Six unit tests cover portrait/landscape phones, tablets, touch laptops, desktops and
  DPR clamping.
- **Live render stats** — `window.__celly.renderStats` reports quality, device class, DPR, draw
  calls, triangles, points, geometry/texture counts and whether shadows/bloom are active.
- **Collapsible control sheet** at ≤1080 px with a sticky header, safe-area padding, touch targets
  and a gesture-registered toggle. The structure rail sits above the collapsed peek and overlays
  reserve the sheet band.
- **GPU dust** — a `ShaderMaterial` `Points` field with time-driven drift and a circular sprite in
  the shader.
- **Low-poly hand generation** — one connected 1,149-vertex skinned hand per side, 21 bones.
- **Vercel deployment config** — `vercel.json` and `.vercelignore` define the static Vite build
  (Node 24, `npm ci`, `dist/`), same-origin camera permissions, security headers, immutable caching
  for hashed assets and bounded caching for the unhashed WASM/model/GLB files. `prebuild` re-runs
  asset preparation so WASM/model files exist even when install scripts are cached. No environment
  variables or server functions.
- **Project links** — the GitHub source and the companion learn article are one click away from the
  top bar (desktop), the control-panel footer and the onboarding welcome card, in EN and FR.
  `ui/projectLinks.ts` owns the canonical URLs and the external-link anchor builder.
- **Social and search metadata** — canonical URL, Open Graph/Twitter cards, `SoftwareApplication`
  JSON-LD, repository/homepage/bugs package metadata and a 1200×630 social preview
  (`public/og-celly.jpg`).

### Changed

- **Default hand source** is now the generated low-poly mesh. The 1.3 MB authored GLB is opt-in with
  `?hands=glb`; the procedural glass hand remains the diagnostic fallback.
- **Renderer setup** uses the device profile for antialias, pixel ratio, shadow map size, floor/ring
  segments and dust count. `low` renders at DPR 1 with no shadows/bloom and about half the dust;
  phones keep bloom off even at high. Desktop defaults to high, phones/tablets to low.
- **Camera capture** requests 640×480@24 on phones, 960×540@30 on tablets and 1280×720@30 on
  desktop. The tracker now reports the delegate that actually initialised instead of always saying
  GPU after a CPU fallback.
- **Render loop** reuses camera look-at, projection and ray scratch vectors; `renderer.info` is
  reset once per frame; the webcam thumbnail draws at ~15 fps and only while visible.
- **Hand solver** reuses the palm basis and per-finger chain tables instead of allocating them each
  frame.
- **Small-screen shell** hides the HUD at ≤820 px, compacts the topbar, scales the test shell,
  onboarding, overlay and toasts, and gives toggle rows/hit areas, tabs and icon buttons a 44 px
  touch target on coarse pointers.
- **Mobile control sheet** is nearly opaque and disables backdrop blur over the canvas; its grid
  uses `max-content` rows so the preview cannot overlap settings, and a short landscape viewport
  hides the preview entirely. Open/close animates a composited `transform` on a fixed-height panel
  instead of animating `max-height`, which re-laid out the whole panel every frame and could stall
  behind a busy WebGL loop.

### Fixed

- The on-screen pointer now rides the **index fingertip** (landmark 8) instead of the thumb/index
  midpoint. The midpoint sits in the gap between two fingers on an open or pointing hand — 28–41 px
  from the fingertip — so the dot read as detached from the 3D hand, while pointing at organelles
  felt offset. The index tip is also where the thumb converges during a pinch, so aiming and
  selecting now happen on the same spot, and it matches the CellLab reference behaviour.
- The gesture travel budget is measured against the thumb/index contact point instead of the
  fingertip: closing the fingers slides the index tip by up to ~40 px, which is a pinch closing,
  not a drag.
- The 3D hand was drawn roughly 30 % smaller than the tracked palm because the mesh used a fixed
  visual scale. The mesh now scales to the filtered wrist → middle-MCP span at its actual camera-ray
  depth: the wrist stays exactly on landmark 0, and the mesh index tip sits within ~10 px of the
  pointer across the deterministic pose suite.
- The generated hand's bone inverses were all identity because the armature world matrices had not
  been updated before `Skeleton` construction; each part detached to its bone origin. The bind now
  runs after `updateMatrixWorld(true)`, giving a connected palm, four fingers, thumb and forearm.
- The desktop control panel no longer shows the mobile sheet toggle.
- Opening the sheet no longer leaves the header below the preview; the header is first in the panel
  and stays sticky while scrolling.
- On 821–1080 px tablet layouts the HUD is retained, so the page intro now caps its width to clear
  the left rail instead of running underneath it.
- Switching the interface language now updates `<html lang>` as well as the visible copy, so screen
  readers and browser translation follow the chosen language.
- The README now matches the Node 24 requirement used by `package.json` and Vercel.

### Verification

- `npm test` 104/104, `npm run test:e2e` 10/10, `npm run typecheck`, `npm run lint` and
  `npm run build` pass.
- Deterministic hand suite: 0 page errors, skin audit 1,149 vertices / 0 unweighted / 0 over-four
  influences / 21 bones, 0 px wrist offset, ≤9.8 px pointer-to-mesh index-tip offset on static poses
  (≤15.2 px incl. motion), ≤0.2° static joint error, selection 10/10 with a 2 px mean aim error, and
  a clean procedural→rigged fallback round trip.
- Responsive audits at 390×844, 1024×768 and 1440×900: zero page errors and no horizontal overflow;
  phones/tablets default to low, tablet sheet is 560 px wide, phone sheet is 374 px wide, and the
  structure rail/overlay clear the collapsed sheet.

## [0.2.1] — 2026-10-24

A real-device pass: the synthetic hand pinched to a geometric zero, which hid everything a physical
hand does differently. Pinch now saturates on a natural pad-to-pad contact, the pointer reaches the
screen edges, and the left overlays no longer collide. A second pass then fixed the hand rig and the
selection pipeline at their root causes (see `DIAGNOSIS_ROUND2.md`).

### Added

- **Pinch sensitivity** — Firm / Normal / Light in the control panel, persisted with the other
  settings and included in the control-state snapshot.
- **Reach mapping** — the middle 84 % of the camera frame drives the full viewport; the usable box
  is shown in the webcam preview and the onboarding hands check.
- **Camera-distance guidance** — the hands check now asks for 60–80 cm at eye level.
- **Realistic pinch regression** — a touching-but-offset hand, plus a case where metric world z is
  deliberately wrong and the 2D ratio must win.
- **Hand-selection debug view** — `D` toggles raw/filtered/locked cursors, the pick radius, the
  armed target, the rig rest/angle/skin readout and the last 20 pinch events.
- **Built-in Selection test** — `T` runs ten organelles through the real pinch pipeline and reports
  hit rate and mean aim error. The final run is 10/10 with 0.5 px mean error.
- **Deterministic hand pose suite** — open, fist, pinch, point, peace, thumbs-up, OK, spread, wiggle,
  slow wrist rotation, palm, back and fast movement; 14 replay fixtures and screenshots in
  `docs/screenshots/hand-tests/`.
- **Skin audit and procedural fallback** — load-time weight/bind checks, rest-pose calibration, and
  a diagnostic control-panel switch between the rigged GLB and the procedural hand.
- **Verification harness** — `scripts/verify-hands.mjs` writes screenshots and the raw wrist/joint/
  latency/bone-stability metrics used in the final report.

### Changed

- **Pinch metric** — tip gap over palm width (MCP 5 → 17), mapped through a `0.10–0.55` smoothstep.
  Enter **0.55** / exit **0.38**, 70 ms hold. Image-space ratio is primary; world landmarks are
  blended only when they agree.
- **Left rail** — HUD and gesture legend now share one flex column; the legend auto-collapses below
  860 px and on the Test page instead of covering cards.
- **Knowledge labels** draw above nodes and edges but below the hands (`renderOrder`).
- **Screenshots** wait for the camera tween to finish, so the knowledge graph is captured at its
  configured framing, and use ANGLE SwiftShader with a matching window size instead of software
  compositing, which was producing ghost copies of the page. Stills also freeze CSS transitions and
  keyframes and wait on the overlay's computed visibility, because a late compositor start could
  otherwise capture the knowledge card while it was still fully transparent.
- **Knowledge labels** use near-white text with a dark halo and a category glow, so a label that
  crosses a node or its bloom stays readable.
- **Overlay placement** now measures the fixed HUD rail and control panel and picks the side of the
  anchor that fits between them. A left-hand knowledge node no longer opens its card over the
  gesture legend.
- **Flashcard backs** repeat the question above the answer, so a revealed card is self-contained
  and can be graded without remembering the front.
- **Shadow map** uses `PCFShadowMap`; Three r186 removed `PCFSoftShadowMap` and warned on every
  page load before falling back to the same mode.
- **Hand root** is the wrist, not the GLB armature origin. The armature translation is neutralised;
  `root.position` is the mapped wrist and `root.quaternion` is the shortest-arc palm delta. Position
  is direct; only orientation and fingers are damped, so fast movement does not drag the wrist.
- **Retargeting** uses an orthonormal palm basis, a per-bone rest table, parent-first local rotations
  and soft joint limits. Mirroring remains a screen-position transform rather than a reflection of
  the orientation data; left and right meshes are driven separately with positive scales.
- **Selection commits on release**, not pinch start, after a ≥100 ms hold and within a 36 px travel
  budget. The aim is locked to the position ~100 ms before pinch start (recent fallback after fast
  movement), and scene hover is frozen during the pinch.
- **Picking is per instance.** Every organelle instance has its own anchor and enlarged invisible
  proxy; screen-space proximity is primary and exact ray picking is the fallback. Sticky armed hover
  uses ~220 ms / ~96 px with 20 px hysteresis, and test/overlay anchors follow one instance instead
  of jumping to whichever instance is largest that frame.
- **Finger smoothing** uses shortest-arc quaternion damping with a confidence fallback to the rest
  pose; a missing or invalid GLB switches to the procedural hand.

### Fixed

- A pinch could never activate on a real hand because the world-only ratio saturated around 0.6.
- Screen corners were unreachable without leaning out of the camera frame.
- The HUD and legend overlapped on short viewports; the legend covered Test cards.
- Node spheres painted over their own labels; labels now stay legible.
- The hands check was frozen on “No hands yet”: `setHands` was never called, and its selector wrote
  the label into the second hand dot instead of the status text. The count is now fed from the HUD
  snapshot, so the onboarding sees the tracker live.
- The hand orbited around the armature origin during wrist rotation; it now rotates around the
  tracked wrist (0 px projection offset in the final suite).
- Fingers collapsed or tore because bone directions were applied without rest-pose calibration or
  parent-first rotations; the rest table and solver keep bone lengths constant (worst CV 0.039 %).
- Picking used aggregate centres for multi-instance organelles, so a pinch near a mitochondrion or
  lysosome could select the nucleus/nucleolus; each instance now owns its pick anchor and proxy.
- A pinch could commit the wrong target because the old aim lock re-picked during the gesture, or
  because a multi-instance marker jumped to another instance; the target is frozen and anchors have
  screen-space instance memory.
- The procedural-hand switch is verified in both directions through the real control; it follows the
  same wrist pose and restores the rigged GLB without a reload.

## [0.2.0] — 2026-10-22

A ground-up rebuild of the v0.1 cell viewer into a complete, gesture-driven learning app.

### Added

- **Hand tracking** — MediaPipe Tasks Vision `HandLandmarker` (1.1.0) with a locally served WASM
  runtime and float16 model. One-Euro landmark filter, 0–100 quality score, side resolution with
  debouncing, manual L/R swap, and display-only mirroring on both axes.
- **Gesture engine** — page-agnostic state machine (`IDLE`, `HOVER_UI`, `SELECTING`, `ROTATING`,
  `SCALING`, `SWIPING`, `COOLDOWN`) with pinch hysteresis (thresholds revised in 0.2.1),
  fist rejection, 250 ms hand-loss tolerance, click travel/time budgets, 150 ms post-scale cooldown,
  two-hand override, and swipe thresholding.
- **Interactive Lab** — procedural cell with 15 named, raycastable organelles, fresnel membrane,
  bloom, instanced ribosomes, auto-rotation with a Stop control, select-to-isolate with ghosting,
  focus tween, scale clamps, anchored info overlay and a full structure rail.
- **3D hands** — rigged GLB retargeting (21 bones per hand), translucent glass material, pinch glow,
  position damping, and a procedural glass-hand fallback. The container is anchored on the pinch
  midpoint so fingertips meet the virtual cursor.
- **Knowledge network** — 36 authored nodes and ~90 edges, deterministic 3D force layout, billboard
  labels, category colours, animated edges, focus fly-in, neighbour dimming, related-concept hops and
  cross-links into the Lab and Test sections.
- **Testing knowledge** — 48 MCQs with explanations, 36 flashcards on a Leitner 1–5 schedule, three
  10-question guided sets, shuffled options, scoring, review of mistakes, and persistent progress.
- **Onboarding** — three steps (camera consent, hands check, gesture primer), skippable, with
  camera-denied / insecure-context handling and a mouse-only path.
- **HUD & control panel** — hands, L/R chips, pinch value and bar, landmarks, quality, mirror state,
  tracker and render FPS, debug landmark view, webcam preview, language, swap, mirror, feedback,
  reduced motion, high contrast and dwell-to-click toggles.
- **Bilingual content** — every content string is `{ en, fr }`; the interface switches live.
- **Test harness** — 53 Vitest unit tests and 8 Playwright specs. A synthetic 21-landmark hand
  (`window.__celly.injectHand`) drives the real pipeline for gesture e2e tests and the screenshot
  harness.
- **Docs** — `README.md`, `PLAN.md`, `DECISIONS.md` (D-01…D-35), `ASSET_INVENTORY.md`,
  `CREDITS.md`, this changelog, and 11 regenerated screenshots.

### Changed

- The whole application was rebuilt on Vite 8 + TypeScript 6.0 with strict compiler settings,
  Three.js 0.186, and no UI framework.
- One renderer and one scene serve all three sections; pages are toggled groups, and the 3D hands
  persist across navigation.
- DOM replaces canvas text for the HUD, overlays, quizzes and labels.
- The v0.1 cell/lab modules, `src/app/App.ts`, `src/cell/*`, `src/util/math.ts`, `src/scene/
  LabEnvironment.ts` and `src/scene/Lighting.ts` were replaced by the modular v0.2 tree.

### Fixed

- Pinch state could never activate when the clock started at 0 because `candidateSince === 0` was
  used as the "no candidate" sentinel. The sentinel is now `-1`.
- The 3D hand drifted away from the cursor because it was anchored on the wrist; it is now
  corrected in screen space against the camera projection every frame.
- A dropped CSS transition could leave the virtual cursor or gesture hint painted after the hand had
  gone; hiding now uses `visibility: hidden` in addition to opacity.
- MediaPipe world landmarks were rendered upside-down; the image-aligned axes are now converted once
  in the tracker.
- The nuclear envelope swallowed every nucleus pick; ray hits are now resolved by specificity, with
  the nearest hit breaking ties.
- The HUD and gesture legend could intercept clicks and pinches aimed at the scene or at page
  controls; both are now pointer-transparent (interactive children opt back in).
- Stale gesture state (cursor, mid-pinch, swipe session) could persist when the last hand left the
  frame; the engine now resets to `IDLE` and clears in-flight candidates.
- Playwright's `devices['Desktop Chrome']` silently overrode the configured viewport; the project
  viewport is now applied after the device spread.
- Screenshot captures could contain stale, tiled page copies under GPU compositing; the harness uses
  software rasterisation (`--disable-gpu`) with an emulated viewport.

### Removed

- The v0.1 cell viewer, laboratory set dressing, osmosis experiment scaffolding and its probe
  scripts (preserved in git history).
- All scratch screenshots and one-off probe scripts from the v0.2 build.

### Notes

- No audio in this release (D-29).
- The rigged hand GLB is optional at build time. When it is absent, the procedural hand is used and
  every gesture still works.
