# DESIGN.md — Double Down · Feast Board

Design kit extracted from "Double Down", a Thanksgiving ops board (oven Gantt chained back from dinner, tap-to-swap seating, live carve countdown). Every value below is one the app actually uses.

## Mood

A dark ops room with the lights turned up to data. Everything is a control surface: lime blocks sit proud on hard 3D edges, cyan lines glow like a scanner, numbers are giant and tabular. It feels live and runnable — a countdown ticking in the top bar, a now-line you can grab — never dim, never fussy. Warmth comes from the content (turkey, pies, grandma), not from the palette.

## Colour

| Token | Hex | Job |
|---|---|---|
| `--color-bg` | `#0B0F14` | Page background. Also the text colour *on* lime/cyan chips. |
| `--color-surface` | `#11171F` | Tiles, empty seat, check ring background. |
| `--color-surface-2` | `#181F29` | Inputs, dish tiles, seats, toast — one step up from surface. |
| `--color-surface-gantt-top` / `-bottom` | `#121A22` → `#0F141B` | Vertical gradient on the hero Gantt tile only; border `#243040`. |
| `--color-surface-tooltip` | `#05080C` | Chart tooltip, near-black. |
| `--color-surface-selected` | `#1B2A12` | Selected seat background (lime shadowed into the dark). |
| `--color-line` | `#212B37` | All 1px borders: tiles, ghost buttons, inputs, chart grid. |
| `--color-ink` | `#E6EDF3` | Primary text. |
| `--color-ink-2` | `#A3B0BD` | Secondary text: hints, meta lines, ghost button labels, legend. |
| `--color-muted` | `#7D8B99` | Eyebrows, axis labels, placeholders, seat notes — the quietest text. |
| `--color-lime` | `#C6F53F` | **Primary accent.** Brand dot, countdown chip, giant stat, table disc, primary button, focus ring, carve line, "main" category, bottom rack. |
| `--color-lime-deep` | `#8DB312` | The hard shadow edge under every lime block. Never a fill. |
| `--color-lime-ink` | `#2B3A0C` | Muted label text on lime. |
| `--color-cyan` | `#57E6E6` | **Data accent.** Brand tag, "now" scan line, middle rack / side dishes. |
| `--color-orange` | `#F08A2E` | Top rack / bread. |
| `--color-violet` | `#B48AEE` | Dessert. |
| `--color-steel` | `#8B98A8` | Stovetop / stove lane. |
| `--color-red` | `#FF5D5D` | Late / overdue flags, danger button. Used only for "behind schedule". |
| `--color-table-shadow` | `#0E1319` | Drop under the round table disc. |
| Alpha tints | `rgba(198,245,63,.45/.08)` lime border/bg (OK chip); `rgba(87,230,230,.65/.7)` cyan glows; `rgba(255,93,93,.12/.55/.7)` red hover/pulse/glow; `rgba(255,255,255,.03/.012)` lane stripes; `rgba(11,15,20,.3)` elapsed overlay; `rgba(0,0,0,.5)` soft shadows | Use as-is; don't invent new alphas. |

## Type

- **Display** — `'Space Grotesk', system-ui, sans-serif`, weights **500** and **700**. Headings, brand, names, body, giant numbers.
- **Mono** — `'JetBrains Mono', ui-monospace, monospace`, weights **400 / 600 / 800**. Everything operational: eyebrows, buttons, inputs, chips, legends, stats, tooltips, countdown, seat notes, bar labels. Numbers always `font-variant-numeric: tabular-nums`.
- Base: `16px` / `1.5`, antialiased.

| Step | Size | Weight / tracking | Where |
|---|---|---|---|
| `--text-xxl` | 96px | 700, −.04em, lh 1 | Giant guest count (84px ≤640px) |
| `--text-xl` | 34px | mono 800, lh 1, tabular | Live countdown (28px ≤640px) |
| `--text-h2` | 24px | 700, −.01em | Brand name, tile h2 (19–20px ≤640px) |
| `--text-lg` | 22px | 500, lh 1.05 | Giant label (19px ≤640px) |
| `--text-md` | 15px | 700, .06em | Chart lane name |
| `--text-base` | 16px | 500 | Body, dish name |
| `--text-sm` | 14px | mono 600 (buttons) / 400 (inputs) | Buttons, inputs, toast |
| `--text-xs` | 13px | mono 400 / 600 (`.sm` btn) | Hints, small buttons |
| `--text-xxs` | 12.5px | 500 / 600 | Seat name, bar label |
| `--text-2xs` | 12px | mono 400–600 | Eyebrow (uppercase, .08em), pill, flag chip, legend, stats, tooltip, dish meta, time input (.06em) |
| `--text-3xs` | 11px | mono 600 | Brand tag (.14em), lane sub-label, table time (.08em), stat sub-label (.06em uppercase) |

## Space and shape

**Spacing steps** (`--space-N`, px): 2 · 4 · 6 · 8 · 10 · 12 · 14 · 16 · 18 · 20 · 22 · 24 · 32 · 40.
- Board: `max-width 1280px`, padding `16px 24px 40px` (mobile `12px 12px 32px`), flex column gap `14px`.
- Tile padding `20px 22px` (mobile `14px`). Tile-head margin-bottom `10px`.
- Button `10px 16px` (`.sm` `7px 12px`); input `9px 10px`; dish tile `12px 12px 10px 14px`; flag chip `7px 11px`; pill `4px 10px`; carve chip `8px 18px 8px 14px`.
- Grid gaps: dish grid `10px`; forms / seat-actions / inline-form `8px`; legend `14px`; stats `18px`; brand `12px`; giant row `14px`.

**Radii** (`--radius-*`): `2px` dots/swatches/lane rails · `4px` brand tag · `6px` flag chip + chart chips · `7px` Gantt bars + scan chip · `8px` buttons/inputs/tooltip · `10px` brand dot/dish tile/toast · `12px` carve chip + mobile tile · `14px` tiles · `26px` giant stat (22px mobile) · `999px` pills · `50%` seats, table disc, check buttons.

**Borders**: 1px solid `--color-line` everywhere; seats 2px; dish check ring 1.5px `--color-muted`; toast has a 3px lime left edge. Focus: `outline: 2px solid lime; outline-offset: 1px`. Dashed = "pending/empty" (empty seat border, done-bar outline `4 4`, carve line `6 4`, minor grid `2 5`).

**Shadows** — two families, never mixed:
- *Hard offset* (3D block): brand dot `0 5px 0 lime-deep`; carve chip and giant stat `0 6px 0 lime-deep`; table disc `inset 0 -12px 0 lime-deep, 0 10px 0 #0E1319`.
- *Glow* (live data): scan line `0 0 5px cyan, 0 0 14px rgba(87,230,230,.65)`; scan chip `0 0 8px rgba(87,230,230,.7)`; carve line `0 0 5px rgba(198,245,63,.55)`; late flag `0 0 6px rgba(255,93,93,.7)`; bad chip pulses `0 0 0 0 → 9px rgba(255,93,93,→0)` over 1.2s.
- *Soft dark*: tooltip `0 6px 20px rgba(0,0,0,.5)`, toast `0 10px 24px rgba(0,0,0,.5)`.

## Layout

- **Board**: single column, centred at 1280px, 14px between sections. Topbar is a `1fr auto 1fr` grid (brand · countdown · date/reset).
- **Tiles**: every section is a `.tile` (surface, 1px line, 14px radius). Tile-head = eyebrow + h2 left, tools/pill right, `space-between`, wraps.
- **Hero Gantt**: full-width tile with its own gradient, SVG at 1200×(48+32+4×56), horizontally scrolls under 780px. Four 56px lanes (top/middle/bottom/stove), 4px colour rail at the lane's left edge, alternating `3% / 1.2%` white stripes, 30-min grid (dashed) with hour labels.
- **Two-up row**: `1fr 1fr` grid, gap 14px, stacks at ≤1000px.
- **Seats tile**: `212px` text rail (eyebrow, giant stat, stacked buttons, hint) + a `min(100%, 350px)` round table with 26%-wide seat circles placed around it.
- **Dish grid**: 2 columns, gap 10px (1 column ≤640px). Add-dish form: 3 columns, gap 8px (2 ≤640px).
- **Density**: compact and data-dense — 12px mono labels, 8–10px gaps, big numbers to carry hierarchy. Breakpoints: 1000px, 640px.

## Components

- **Brand lockup** — 42px lime square (radius 10, `0 5px 0 lime-deep`) with emoji; 24px/700 name; 11px mono cyan tag `OVEN OPS` (radius 4, padding 3px 7px, bg-colour text, .14em).
- **Carve chip (live countdown)** — lime fill, bg-colour text, radius 12, `0 6px 0 lime-deep`; mono 12px label in `#2B3A0C` + mono 34px/800 tabular `HH:MM:SS`.
- **Eyebrow** — mono 12px uppercase .08em `muted`. Every tile and the topbar open with one.
- **Tile head** — eyebrow + 24px/700 h2, right side holds a `.pill`, `.flag-chip` or `.btn.ghost.sm`.
- **Buttons** — `.btn` primary: lime fill, bg text, 1px lime border, mono 14/600, radius 8, hover `brightness(1.08)`, active `translateY(1px)`. `.ghost`: transparent, `ink-2` text, `line` border, hover ink/muted. `.danger`: transparent, red text/border, hover `rgba(255,93,93,.12)` fill. `.sm`: 13px, `7px 12px`.
- **Inputs / selects** — mono 14, `surface-2` fill, 1px `line`, radius 8, placeholder `muted`, 2px lime focus outline. `input[type=time]` uses `color-scheme: dark`.
- **Pill** — mono 12, `ink-2`, 1px `line`, radius 999, `4px 10px`.
- **Flag chip** — mono 12/600 .06em, radius 6, `7px 11px`. `.ok`: lime text on `rgba(198,245,63,.08)` with `.45` lime border. `.bad`: red fill, bg text, pulsing ring.
- **Stat line** — mono 12 `.04em` muted `LABEL <b>value</b>`, values in `ink`/600; 18px apart, wraps.
- **Legend** — mono 12 `ink-2`, 12×8 radius-2 swatches in lane colours; "Carve" = 14×0 dashed lime top border; "Now" = 14×2 cyan with `0 0 6px cyan`; "Late" = red swatch.
- **Gantt bars** — 36px tall (18px when stacked), radius 7, lane colour fill, label mono 12.5/600 in bg colour. Done: 22% opacity fill + dashed 1.5px outline + check path. Late: 2.5px red stroke + solid red 50px "LATE / OUT!" flag with red glow. Elapsed portion shaded `rgba(11,15,20,.3)`.
- **Carve marker** — 2px dashed lime vertical line with lime glow; 124×24 radius-6 lime chip `CARVE · 4:00 PM` in bg-colour mono 12/600.
- **Now scan line** — 2.5px cyan line with double glow, 18px wide gradient halo, 26px radius-7 cyan chip with pointer, 36px invisible drag hit area (`cursor: ew-resize`).
- **Tooltip** — `#05080C`, 1px `line`, radius 8, `8px 10px`, mono 12, `0 6px 20px rgba(0,0,0,.5)`; name in lime `b`, warning in red, footer hint in muted.
- **Giant stat** — 96px/700 lime block, radius 26, `0 6px 0 lime-deep`, tabular, `min-width 100px`, padding `8px 20px 14px`; beside it a 22px/500 label with an 11px mono uppercase sub-label.
- **Round table** — lime disc (`inset 0 -12px 0 lime-deep, 0 10px 0 #0E1319`) holding a 56px emoji + mono 11/600 time. Seats: 26% circles, `surface-2`, 2px `line`, 12.5px name + 9.5px mono uppercase note; hover `scale(1.07)` muted border; selected `#1B2A12` + lime border + `scale(1.1)` + lime name; empty = dashed border, muted name.
- **Dish tile** — `surface-2`, 1px transparent border (shows `line` on hover), radius 10; 22px emoji spanning two rows; 16px/500 name; mono 12 meta with 8px radius-2 category dot; 26px circular check ring top-right (lime fill when done); 22px ghost × bottom-right (red on hover). Done = 80% opacity, strikethrough muted name.
- **Hint** — mono 13 `ink-2`, lh 1.45, `8px 0 0`.
- **Toast** — fixed bottom 24px, `surface-2`, 1px `line`, 3px lime left edge, radius 10, mono 14, `12px 18px`, `0 10px 24px rgba(0,0,0,.5)`; slides up over .25s.
- **Confetti** — 8×12px radius-2 pieces in accent colours, 1s pop-out.

## Do and don't

**Do**
- Put a mono eyebrow on every tile and let one giant number carry the hierarchy.
- Use lime for the thing that matters most on screen and cyan for live/now data.
- Give lime blocks their hard `lime-deep` edge — that offset is the whole personality.
- Keep all operational text in JetBrains Mono with tabular numerals.
- Flag lateness in red only, and make it glow.

**Don't**
- Don't add warm autumn palettes, candlelight or dimmed moods — the warmth lives in the content, not the colours.
- Don't use soft blurry shadows on lime blocks; only glows on data lines and the two dark soft shadows.
- Don't mix in new accent colours; five lanes/categories already map to lime, cyan, orange, violet, steel.
- Don't set labels, buttons or numbers in Space Grotesk — mono for everything operational.
- Don't go sparse: tiles are data-dense with 8–14px gaps, 12px labels, and a control on every tile head.

## Use it with a coding agent

Build this in the style of DESIGN.md: a dark ops board (`#0B0F14` page, `#11171F` tiles with 1px `#212B37` borders and 14px radius, 14px gaps, 1280px max) where every section is a tile opened by a mono uppercase eyebrow and a 24px/700 Space Grotesk heading. Primary accent is lime `#C6F53F` always sitting on a hard `0 6px 0 #8DB312` edge (brand dot, countdown chip, giant 96px stat, primary buttons); live/now data is cyan `#57E6E6` with a glow; late/danger is red `#FF5D5D`; other categories are orange `#F08A2E`, violet `#B48AEE`, steel `#8B98A8`. All labels, buttons, inputs, chips, legends and numbers use JetBrains Mono at 11–14px with tabular numerals; Space Grotesk 500/700 is only for headings, names and the giant number. Buttons are radius 8, mono 14/600, `10px 16px`; ghost and danger variants are transparent with a 1px border. Include a live ticking countdown in the top bar, a draggable glowing "now" line, and big hard-edged stat blocks. Use tokens.css for every value — don't invent new colours, radii or shadows.

Companion files: `tokens.css` (CSS custom properties), `tokens.json` (same tokens, W3C format), `design.html` (visual kit page).
