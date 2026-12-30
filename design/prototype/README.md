# PokéDuelist interactive prototype

Static HTML, CSS and vanilla JavaScript. No build step (except the 3D trial, whose output is committed), no network requests. Open
`index.html` by double click (`file://`). All data is synthetic. Fan-made project.
Visual rules live in `../../DESIGN.md`.

Fonts in `fonts/` are Saira and Saira Condensed, from Google Fonts, under the SIL Open Font License 1.1
(https://openfontlicense.org); each family's copyright notice and license are in `fonts/OFL-*.txt`.
UI icons are from Lucide (ISC); the notice is in `LICENSE-lucide.txt`.
The 3D trial uses Three.js (MIT); the notice is in `LICENSE-three.txt`.

## File map

| File | Contents |
|---|---|
| `css/tokens.css` | Variables: palette, 11 type colors, radii, outlines, shadows, spacing, z-index, motion, reduced motion |
| `css/base.css` | Reset, typography, page ground, focus ring, scrollbars |
| `css/components.css` | All shared components, app shell and card |
| `js/mock-data.js` | `PD.data` and `PD.validateDeck` |
| `js/card.js` | Card, modal, icons, avatars |
| `js/shell.js` | Sidebar, pager, page transitions, toast, tabs, progress, store |
| `js/friends.js`, `css/friends.css` | Friends drawer opened from the sidebar: list with presence and one chat per friend. Replies are canned. Load after `shell.js` and `components.css` on every page with a sidebar |
| `board.html`, `js/pages/board.js`, `css/pages/board.css`, `css/pages/board-arena.css` | Match board with a scripted demo duel (no sidebar). Only enough rules to show the states |
| `store.html`, `js/pages/store.js`, `js/pages/store-common.js`, `css/pages/store.css` | Store: packs, single cards, card backs, stored packs and the mega opening. `store-common.js` holds the catalog, odds, purchases and opening; draws run in the browser only for the demo |
| `market.html`, `js/pages/market.js`, `css/pages/market.css` | Market between players: sales, trades, auctions, counter-offers and a seller chat. Reuses `store.css` and `store-common.js`. State in `pd:market`; what it holds is subtracted from the collection and the balance |
| `media/arena-loop.mp4`, `img/arena-still.webp` | Animated board backdrop (16 s loop, H.264, no audio) and its still for loading and reduced motion |
| `img/platform-me.svg`, `img/platform-foe.svg` | Stone platform under each trainer. Provisional, like the trainers |
| `img/arena.svg` | Source art of that video. No page loads it: animating it live keeps the browser's main thread busy |
| `board-ranked.html`, `js/pages/board-ranked.js`, `css/pages/board-ranked.css` | Ranked match: the arena breaks down in five stages, by turns or Prizes taken, whichever is further along |
| `trainers-3d/`, `js/pages/trainers-3d.js` | Trial of the board trainers and platforms in 3D (Three.js): source and committed bundle. After a change in the source, run `npm ci && npm run build` inside `trainers-3d/` |
| `js/pages/trainers-toggle.js`, `css/pages/trainers-3d.css` | Board trainers: the match starts in 2D and switches to the 3D once it has downloaded and compiled; back to 2D when it fails or runs slow (ADR-024). The "3D trainers" setting turns it off |
| `media/arena-ranked-*.mp4`, `img/arena-ranked-*-still.webp` | Each Ranked stage: its change, the loop that follows, and a still for reduced motion |
| `media/lobby-*.mp4`, `media/lobby-*-poster.jpg`, `js/pages/lobby-video.js` | Lobby video backdrops for Quick, Ranked and Friend (H.264, no audio; Ranked uncompressed to keep its detail), their first frames, and the script that loads and plays only the selected one and handles the pause button |
| `_foundation-demo.html` | Every component on one page |

## Page template

Screen pages live next to the demo and are named `lobby.html`, `collection.html`, `decks.html`,
`store.html`, `profile.html` (the sidebar links to these names). `board.html` is reached from the lobby. Do not edit the shared files from a screen task;
put page-only styles in the page.

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Lobby · PokéDuelist</title>
  <link rel="stylesheet" href="css/tokens.css">
  <link rel="stylesheet" href="css/base.css">
  <link rel="stylesheet" href="css/components.css">
</head>
<body data-shell>
  <main class="pd-main">
    <h1 class="pd-page-title">Lobby</h1>
  </main>
  <script src="js/mock-data.js"></script>
  <script src="js/card.js"></script>
  <script src="js/shell.js"></script>
  <script>PD.mountShell({ active: 'lobby' });</script>
</body>
</html>
```

Script order matters. A page without the sidebar (login) omits `data-shell` and `mountShell`;
call `PD.initTabs()` there if it uses tabs.

## Public API

| Signature | Notes |
|---|---|
| `PD.renderCard(card, {size, owned, missing, draggable, interactive}) -> HTMLElement` | `size`: `'sm'`, `'md'` (default), `'lg'`. `<button>` unless `interactive: false`. No click handler attached. Drag data is `text/plain` = card id |
| `PD.openCardModal(card) -> {el, close()}` | Large tilting card with attacks |
| `PD.openModal({title, body, actions, className, onClose}) -> {el, close()}` | `body`: Node or plain string. `actions`: `[{label, variant, onClick(close)}]` |
| `PD.icon(name) -> SVGElement` | Type names, `trainer`, `lobby`, `collection`, `decks`, `profile`, `store`, `coin`, `search`, `close`, `lock`, `check`, `plus`, `minus`, `circle`, `diamond`, `eye`, `gear`, `market`, `gavel`, `clock` |
| `PD.typeIcon(type, size?) -> HTMLElement` | Round labelled type badge; `size` in px |
| `PD.pickOption(value, name, lead, note?) -> HTMLOptionElement` | Option with an icon and a second line for `select.pick` (lobby mode and deck, store card backs); plain text where the browser cannot style selects |
| `PD.avatar(key, size?) -> HTMLElement` | `ember`, `ripple`, `sprout`, `volt`, `dusk` |
| `PD.mountShell({active}) -> HTMLElement` | `active`: `lobby`, `collection`, `decks`, `store`, `profile` |
| `PD.renderPager(host, {page, pages, onChange})` | `page` is 0-based; renders nothing for a single page |
| `PD.go(url)` | Scripted navigation with the page transition. Plain `.html` links already get it |
| `PD.settings()`, `PD.settingsFields(body, onChange?)` | Stored settings (`language`, `music`, `effects`, `animations`, `performance`) and their grouped form |
| `PD.reducedMotion` | `{matches, addEventListener}`, true under the system preference or performance mode. Ask it before any script-driven motion, instead of `matchMedia`. Performance mode also sets `data-performance` on the root, which switches CSS motion off |
| `PD.toast(message, kind?) -> {close()}` | `info` (default), `success`, `warning`, `error` |
| `PD.initTabs(root?)` | Call after rendering new tabs. Tabs emit `pd:tabchange` with `{id}` |
| `PD.setProgress(element, value, max?)` | `element` is a `.pd-progress`; `max` defaults to 100 |
| `PD.store.get(key, fallback?)`, `PD.store.set(key, value)`, `PD.store.remove(key)` | JSON values, keys prefixed `pd:`, memory fallback |
| `PD.getDecks() -> Deck[]`, `PD.saveDeck(deck) -> Deck`, `PD.deleteDeck(id)` | Use these instead of `PD.data.decks`, so saved decks show up on every page |
| `PD.syncCollection()` | Adds cards bought or pulled in the store to `PD.data.collection`; runs on load and after each purchase |
| `PD.getProfile() -> Profile`, `PD.setProfile(patch) -> Profile` | `setProfile` refreshes the sidebar |
| `PD.validateDeck(cardIds) -> {valid, total, errors[]}` | 60 cards, max 4 copies by name except basic Energy, at least one Basic Pokémon |

Some browsers isolate `localStorage` per file under `file://`. Chrome and Edge share it.

## Data (`PD.data`)

- `types`: the 11 type keys, lowercase.
- `cards` (48), `cardsById`, `getCard(id)`. Card: `{id, number, set, name, supertype, subtype, types, hp, stage, rarity, attacks: [{name, cost, damage, text}], weakness: {type, value} | null, retreat, text}`. `supertype`: `Pokemon`, `Trainer`, `Energy`. Trainers have `types: []`.
- `collection`: `{cardId: ownedCount}` (0 means missing).
- `decks` (4): `{id, name, coverType, updatedAt, cardIds}`. Three are legal, `deck-glitter` is an unfinished draft.
- `profile`: `{name, avatar, level, xp, xpToNext, coins, rank, wins, losses, streak, favoriteType}`.
- `friends` (6): `{id, name, avatar, status: 'online'|'match'|'offline', lastSeen, unread, messages: [{from: 'me'|'them', at, text}]}`. Sent messages and unread counts are stored under `pd:friends`.
- `history` (8, newest first): `{id, date, opponent, opponentAvatar, deckId, result: 'win'|'loss', minutes, turns, prizesTaken, prizesLost, coins, xp}`.
- `badges` (10): `{id, name, description, icon, unlocked, progress, goal}`.
- `rooms` (6): `{id, name, host, hostAvatar, hostLevel, mode, deckType, status: 'open'|'private', players, capacity, minutesAgo}`.

## CSS classes

- Layout: `pd-main`, `pd-page-title`, `pd-stack`, `pd-row` (`--between`), `pd-grid` (set `--grid-min`), `pd-card-grid`, `pd-muted`, `pd-sr-only`.
- Buttons: `pd-btn` plus `--primary`, `--secondary`, `--danger`, `--sm`, `--lg`, `--icon`.
- Surfaces: `pd-panel` (`--white`, `--sky`, `--flush`), `pd-panel__title`, `pd-empty`.
- Labels: `pd-chip` (toggle with `aria-pressed`, color with `data-type`), `pd-badge` (`--success`, `--danger`, `--info`, `--neutral`), `pd-medal` + `pd-medal__disc` (`is-locked`), `pd-type`, `pd-avatar`.
- Data: `pd-progress` (`--sun`, `--danger`), `pd-stat` + `__value` / `__label`, `pd-table-wrap` > `pd-table`.
- Forms: `pd-field`, `pd-label`, `pd-input`, `pd-select`, `pd-search` (icon then input), `pd-error` with `aria-invalid`.
- Tabs: `pd-tablist` > `pd-tab[role=tab][aria-controls]`, panels `pd-tabpanel`.
- Tooltip: `pd-tip` wrapping a control and `pd-tooltip[role=tooltip]` (`--below`), linked by `aria-describedby`.
- Card: `pd-card` (`--sm`, `--md`, `--lg`), states `is-missing`, `is-dragging`. Override `--card-w` for other widths.

Any element with `data-type="<type>"` gets `--type-color` and `--type-ink`.
