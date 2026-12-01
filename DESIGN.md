# Celly v0.3 — Instrument Futurist Glass Polish

**Scope:** src/ui/*, src/styles/main.css, UI copy, tracking guidance, responsive layout
**Files to avoid:** app.ts, types.ts, scene/*, offline/CI files
**No new dependencies, no external assets** — polish what exists

---

## 1. Design intent

Transform the interface into an **instrument-grade futurist glass** aesthetic while preserving every study mode, language, and control selector. The visual language is:

- **Glass depth:** upgrade `--glass` / `--glass-2` / `--glass-hi` with stronger contrast at the edges and a subtle vector-frame inset.
- **Vector accents:** crisp 1-px stroke accents (currentColor-based) on panels, buttons, and hover states — no raster images.
- **Futurist cueing:** violet/cyan accent gradient on active elements, reduced opacity on inactive.
- **Tracking guidance:** a persistent, localized HUD strip that reads tracking quality, hand presence, and pinch state in plain language, updated in real time.
- **Keyboard accessibility:** focus-visible outlines that use the `--cyan` token, logical tab order, and aria-live regions for tracking-status changes.
- **Responsive collapse:** bottom-sheet peeks and topbar adjustments that work from 360px to 1440px width.

---

## 2. Design tokens (update src/styles/main.css)

| Token | Current | New | Reason |
|---|---|---|---|
| `--glass` | `rgba(9, 18, 32, 0.62)` | `rgba(9, 18, 32, 0.72)` | Tighten opacity for "instrument" depth |
| `--glass-2` | `rgba(12, 24, 40, 0.78)` | `rgba(12, 24, 40, 0.82)` | Consistently denser |
| `--glass-hi` | `rgba(24, 46, 72, 0.7)` | `rgba(24, 46, 72, 0.78)` | Highlight layer |
| `--line` | `rgba(122, 196, 255, 0.16)` | `rgba(122, 196, 255, 0.28)` | Visible enough on glass without overpowering |
| `--line-strong` | `rgba(122, 196, 255, 0.34)` | `rgba(122, 196, 255, 0.44)` | Stronger focus/selection outline |
| `--cyan` | `#4fd8ff` | `#6dd5ff` | Slightly brighter for instrument accent |
| `--violet` | `#8b6cff` | `#a27bff` | Cleaner violet shift |
| `--radius` | `16px` | `14px` | tighter corners for vector feel |
| `--radius-sm` | `10px` | `8px` | |
| `--radius-lg` | `24px` | `28px` | subtle largish rounding on panels |
| `--shadow` | `0 22px 60px rgba(0,0,0,0.55)` | `0 24px 70px rgba(0,0,0,0.55)` | marginally deeper |
| `--shadow-soft` | `0 10px 30px rgba(0,0,0,0.35)` | `0 12px 36px rgba(0,0,0,0.35)` | |
| `--topbar-h` | `72px` | `68px` | slightly compact topbar |
| `--sheet-peek` | `84px` | `80px` | compact peek |

**New tokens:**

- `--accent-active: var(--cyan)` — active button / focused element
- `--accent-muted: rgba(79,216,255,0.16)` — hover / disabled state tint
- `--vector-inset: 1px 1px 0 currentColor` — thin inset frame on glass panels

Add these at the top of the `:root {}` block, after the existing tokens.

---

## 3. Component polish

### 3.1 Topbar (fixed, always visible)

- Reduce height to `--topbar-h` (68px).
- Increase gap to `24px` for breathing room.
- Add `--vector-inset` as `border-bottom: var(--vector-inset)` on `.topbar` so it feels anchored to the glass stage.
- Keep `pointer-events: none` so it never blocks hand/cursor interaction.

### 3.2 Panel glass

All `.glass` elements (panels, control draws) gain:

- `border: var(--vector-inset)` — a 1-px currentColor inset that reads as a vector frame.
- `backdrop-filter: blur(20px) saturate(150%)` — slightly sharper than the existing `18px/140%`.
- `:focus-visible` outline: `2px solid var(--cyan)` + `outline-offset: 2px` (already in reset, keep as-is).

### 3.3 Buttons & controls

- Buttons retain `font: inherit; color: inherit; cursor: pointer.`
- Add `background: transparent;` explicitly (already the flow, but ensure no accidental fill).
- Hover: `background: var(--accent-muted);`
- `::focus-visible`: keep the existing `2px solid var(--cyan)` + `outline-offset: 2px`.
- Disabled: `opacity: 0.4; pointer-events: none;` (no new CSS needed if already present).

### 3.4 HUD strip (new — tracking guidance)

Add a persistent, aria-live HUD strip **below the topbar, above the stage**:

```html
<div class="hud-strip" aria-live="polite" aria-atomic="true" role="status">
  <span class="hud-quality" data-quality></span>
  <span class="hud-hands" data-hands></span>
  <span class="hud-pinch" data-pinch></span>
  <span class="hud-status" data-status></span>
</div>
```

CSS (add to main.css):

```css
.hud-strip {
  position: fixed;
  bottom: 0; left: 0; right: 0;
  padding: 6px 12px;
  font-size: 12px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--ink-dim);
  background: var(--glass-2);
  border-top: 1px solid var(--line);
  z-index: 20;
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 28px;
}

.hud-strip [data-quality],
.hud-strip [data-hands],
.hud-strip [data-pinch],
.hud-strip [data-status] {
  flex: 1;
  text-align: center;
}

.hud-strip .good   { color: var(--green); }
.hud-strip .poor   { color: var(--rose); }
.hud-strip .waiting { color: var(--ink-dim); }
```

**JS integration:** In `src/ui/hud.ts`, the `HUDState` already has `quality: TrackingQuality` (good/medium/poor/none/waiting) and `tracking: boolean`. Add a `dom-update` step that writes these into the strip spans. The `hud-quality` span gets a class of `good|medium|poor|none|waiting`; `hud-hands` shows `"0 hands"` / `"1 hand"` / `"2 hands"`; `hud-pinch` shows `"pinching"` / `"relaxed"`; `hud-status` shows `"tracking"` / `"no signal"`.

Place the strip element in `index.html` (or have the JS inject it on mount — either works, keep it unobtrusive).

### 3.5 Control panel

- Keep the existing layout but tighten padding: `padding: 16px 18px;` (was 16px 22px in the topbar, analogous).
- Labels use `--ink-dim` on inactive sections, `--ink` on active.
- Add `--vector-inset` to the control panel's glass background.

### 3.6 Mode gate & study pages

- No layout changes — only visual refresh: update background glass, focus outlines.
- Ensure every button and interactive element has a meaningful `aria-label` or accessible text content. The existing COPY strings already cover this; just verify no interactive element is missing accessible text.

### 3.7 Onboarding / guided tour

- The tour overlay already dims the rest of the screen. Keep it as-is; only ensure the tour card background uses the updated `--glass-2` and the close button uses `--cyan` focus state.

### 3.8 Error boundary & debug overlay

- No changes needed — these are internal/debug.

---

## 4. Accessibility & keyboard fixes (genuinely useful)

| Issue | Fix |
|---|---|
| Focus-visible not on all interactive elements | The CSS `:focus-visible { outline: 2px solid var(--cyan); outline-offset: 2px }` in reset already targets `button`, `[href]`, `[tabindex]`. Verify no custom component overrides this. |
| Tracking-status changes not announced | Add `aria-live="polite"` to the new `.hud-strip`. The strip spans update innerHTML, and the aria-live region will announce quality/hand/pinch changes for screen-reader users. |
| Touch target size | Keep minimum 44px hit area for buttons. The existing layout already satisfies this; no scaling changes. |
| Color contrast | The `--high-contrast` media switch already flips tokens. The new `--accent-active` contrasts sufficiently on both `--bg` (#04080f) and `--bg-2` (#050c17). Verify with a contrast check if needed. |
| Language switch | The COPY already has `en`/`fr` full translations. No new strings required. |

---

## 5. UI fixes (genuinely useful, no breaking changes)

| Fix | Location | Description |
|---|---|---|
| **Camera-status readability** | `src/ui/hud.ts` + CSS | Ensure `tracking: boolean` in HUD state maps to a clear `"Camera live"` / `"Camera off"` label in the strip, color-coded green/gray. |
| **Hand-count clarity** | `src/ui/hud.ts` | The `hud-hands` span shows `"No hands"` / `"1 hand"` / `"2 hands"` — ensure the copy matches the existing `HUDState.hands` logic. |
| **Pinch state** | `src/ui/hud.ts` | `hud-pinch` shows `"Pinching"` / `"Relaxed"` based on `pinchingLeft/pinchingRight`. |
| **Quality badge** | `src/ui/hud.ts` + CSS | Map `TrackingQuality` to color classes (`good`=green, `poor`=rose, `none`=ink-dim, `waiting`=ink-dim). |
| **Responsive topbar** | `src/styles/main.css` | Topbar uses `padding: 8px 12px` on narrow screens (`max-width: 600px`) via a media query, peeking the sheet to 68px. |
| **`prefers-reduced-motion`** | `src/styles/main.css` | Add `transition: none !important` for all animated tokens when `prefers-reduced-motion: reduce` is set, keeping the glass look static. |

---

## 6. What is NOT changed (boundaries)

- ✅ `app.ts` — not touched
- ✅ `src/types.ts` — not touched
- ✅ `scene/` directory — not touched
- ✅ `index.html` structural changes only (add the hud-strip template)
- ✅ No new npm packages, no external SVG/assets
- ✅ All study modes ('hands', 'mouse', 'keyboard') remain functional
- ✅ All language copies (`en`/`fr`) remain as-is; only visual polish
- ✅ All control selectors (pinch sensitivity, quality mode, reduced motion, high contrast) untouched

---

## 7. Implementation order

1. **Write DESIGN.md** (this file) — ✅ done
2. **Update `src/styles/main.css`** — tokens, new classes, HUD strip styling
3. **Add HUD strip DOM** — inject in `index.html` or via JS on mount
4. **Update `src/ui/hud.ts`** — wire quality/hands/pinch/status into the strip spans
5. **Update `src/ui/controlPanel.ts`** — tighten padding, verify glass background
6. **Run tests:** `pnpm test` or `pnpm vitest` — verify 198 unit tests still pass
7. **Manual verification:** open the app, confirm: glass polish, tracking HUD updates, focus-visible on all controls, keyboard tab order, reduced-motion respect.

---

*End of DESIGN.md*