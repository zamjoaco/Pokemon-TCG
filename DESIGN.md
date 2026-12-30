---
name: "PokéDuelist: Battle Arena"
description: A dark, serious arena for a card duel. It reads as a fight and still plays as a game.
colors:
  ground: "#0e0f10"
  rail: "#0a0b0c"
  surface: "#151719"
  surface-raised: "#212427"
  line: "#373b3e"
  ink: "#e9e6de"
  ink-soft: "#9fa19c"
  on-accent: "#16120f"
  ember: "#9e2f1f"
  ember-hi: "#e0705a"
  gold: "#b59a62"
  leaf: "#6fae86"
  berry: "#8e2436"
typography:
  display:
    fontFamily: "Saira Condensed, Arial Narrow, system-ui, sans-serif"
    fontSize: "clamp(2.75rem, 5vw, 4.25rem)"
    fontWeight: 800
    lineHeight: 0.92
  headline:
    fontFamily: "Saira Condensed, Arial Narrow, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 800
    lineHeight: 1
  title:
    fontFamily: "Saira Condensed, Arial Narrow, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 800
    lineHeight: 1.1
  body:
    fontFamily: "Saira, Segoe UI, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Saira Condensed, Arial Narrow, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 800
    letterSpacing: "0.05em"
rounded:
  sm: "3px"
  md: "6px"
  lg: "8px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
components:
  button:
    backgroundColor: "{colors.surface-raised}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    height: "44px"
    padding: "8px 24px"
  button-primary:
    backgroundColor: "{colors.ember}"
    textColor: "#ffffff"
  button-danger:
    backgroundColor: "{colors.berry}"
    textColor: "#ffffff"
  input:
    backgroundColor: "#0f1116"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    height: "46px"
  badge:
    backgroundColor: "{colors.gold}"
    textColor: "{colors.on-accent}"
    rounded: "2px"
---

# Design System: PokéDuelist, Battle Arena

## Overview

**Creative North Star: "The arena before the duel"**

A card duel is a confrontation, so the interface is a dim arena: dark steel, one ember signal, hard cut corners and tall condensed capitals. The tone is serious. It stays a game through bright type colors, light printed cards, avatars and rewards in gold. The players use it in long evening sessions on a desktop.

The source of truth is the prototype in `design/prototype/`. The decision is recorded in `docs/decisions/015-direccion-visual-arena-de-batalla.md`.

**Key Characteristics:**
- Dark ground with a single low ember light from above; no drifting patterns.
- Cards are the brightest objects on screen.
- A sidebar, not a top bar.
- Each screen fits one desktop viewport (checked at 1310x714).
- Lists, dropdowns and collapsibles before cards and panels.

## Colors

Cold neutrals with one warm signal.

### Primary
- **Ember** (`ember`): the main action and the current place in the navigation. White text.
- **Ember light** (`ember-hi`): ember used as a line or as text on dark surfaces: active tab, losses, the "VS".

### Secondary
- **Gold** (`gold`): rewards and ownership: coins, XP, badges, copy counts, focus ring.
- **Leaf** (`leaf`): wins, legal decks, quest progress.
- **Berry** (`berry`): destructive actions and invalid states.

### Neutral
- **Ground** (`ground`), **Rail** (`rail`): page and sidebar.
- **Surface** (`surface`), **Surface raised** (`surface-raised`): banners, open rows, controls.
- **Line** (`line`): 1px dividers, the main way to separate content.
- **Ink** (`ink`), **Ink soft** (`ink-soft`): primary and secondary text.
- **On accent** (`on-accent`): dark text on gold, leaf and type colors.

The eleven Pokémon type colors live in `design/prototype/css/tokens.css` as `--type-*`, each paired with an `-ink`. They identify types only.

**The Ember Rule.** Ember means "fight or you are here". A screen has one ember action.

**The Never Color Alone Rule.** Every state pairs its color with a word, an icon, a bar or a shape.

## Typography

**Display and label font:** Saira Condensed (600, 800), self-hosted.
**Body font:** Saira (400 to 700), self-hosted.

Condensed uppercase gives headings the voice of a fight poster; the body face stays quiet.

### Hierarchy
- **Display:** the one battle headline in the lobby.
- **Headline:** page titles, uppercase.
- **Title:** section titles, tabs, navigation, deck names.
- **Body:** reading text. Secondary text is 0.875rem; nothing below 0.75rem outside card faces.
- **Label:** buttons, segmented controls, badges. Uppercase with tracking.

Numbers that change use tabular figures.

## Layout

- **Shell:** a 72px icon rail that opens to 224px over the page on hover or keyboard focus, with no collapse button; a bottom bar at 700px and below (icons only at 440px and below, with the names kept for screen readers). The player block at the foot is the only way into the profile; under it, a settings gear and, once open, log out (always shown on touch; inside settings on the bottom bar).
- **Friends:** a sidebar button, not a page, with the unread count on it. It opens a 320px drawer beside the rail (full width on phones) over the page. The list shows each friend's state by color, shape and words: online (dot), in a match (diamond), offline (ring, dimmed). Choosing a friend swaps the list for the chat in the same drawer. Send is a plain button, so the page keeps its one ember action.
- **Content:** max width 1280px, padding 24px 32px.
- **Heading line:** title, related status and controls share one row. No row exists only to hold a button.
- **One viewport:** long lists paginate (history 5, decks 6). The collection grid is the exception: it scrolls through the whole set (ADR-020). Narrow screens may scroll.
- **One primary action per screen:** Find match (or Create room) in the lobby; New deck as a floating button on the deck list.
- **No repetition:** what the sidebar shows (navigation, level, XP, coins) is not shown again in the content.

## Elevation & Depth

Flat. Depth comes from the step between ground, surface and surface raised, and from 1px lines. Shadows are for things that float: modals, dropdowns, toasts and cards.

**Shadow Vocabulary:**
- `0 6px 18px rgb(0 0 0 / 0.42)`: toasts.
- `0 14px 36px rgb(0 0 0 / 0.5)`: modals and dropdowns.
- `0 14px 28px rgb(0 0 0 / 0.45)`: cards.

## Shapes

Near-square. Radii are 3 to 8px; circles are only for avatars, type icons and medals.

The signature shape is the **cut corner**: top-left and bottom-right clipped diagonally (6 to 14px on buttons, 26px on banners). The lobby banner sits on the stadium art (`design/prototype/img/stadium-arena.svg`).

## Components

- **Button:** condensed caps, cut corners, no border. Hover brightens and lifts 2px; press scales to 0.98; disabled is dark with muted text. Heights 36, 44 and 60px.
- **Sidebar link:** icon and label; the current one is a solid ember cut shape.
- **Tabs:** text on a 1px line, with a 3px ember underline on the selected one.
- **Segmented control:** a bordered strip; the pressed option is ember.
- **Row list:** the default container for quests, decks and history: rows divided by 1px lines, no boxes. A deck row expands to show its actions.
- **Dropdown and collapsible:** native `details`, for secondary information such as set progress. The lobby has a row of two dropdowns (daily quests, recent matches) built as `popover` panels, not `details`: they float over the page, one at a time, so opening one never adds scroll.
- **Banner:** the one large surface per screen (profile trainer with the favorite cards fanned; lobby: title on top and one bar at the bottom with mode, deck and main action. Quick, Ranked and Friend have their own looping video backdrop (only the selected mode downloads its first frame and video and plays it; the first frame shows while it loads and replaces it under reduced motion; a pause button in the banner corner stops it and is remembered). Bot keeps the stadium art; every mode shows three small Pokémon cards of the chosen deck just above the bar. Bot difficulty is asked in a modal after pressing Play vs bot). The lobby remembers the last mode and deck.
- **Card:** a light printed object with dark text, in three sizes. Missing cards are blacked out with a dashed edge. Copies show as a gold count.
- **Collection grid:** every matching card in one scroll, with the filter bar pinned to the top on wide screens.
- **Binder:** the paged view, an open album lying on the table, tilted toward the player under a lamp, nine sleeves a side. The sheet bends as it turns and can be turned back mid-way. Pointing at a sleeve slides its card out. It holds only the cards that match the filters, from the first page.
- **No card found:** a printed card as the notice, with the search and one Clear filters action. It sits over empty card slots in the grid and over the open, empty binder.
- **Modal:** dark, with an ember top edge. For details and short forms.

## Store

One tab per job: Packs, Cards, Card backs and My packs. The balance sits in the heading line, because the folded rail hides it.

- **Packs:** a pick list, the pack on a counter and its contents. Each tier shows its price and EX chance. The three tiers rotate on their own (4.5s); hovering or focusing holds them, choosing anything or the pause button stops them, and they stay still under reduced motion and on touch screens. Arrows move through tiers or type packs.
- **Choose left, pay right:** Cards, Card backs and My packs keep a counter on the right with the choice, its figures and the main action.
- **Odds:** by rarity only, never per card. Packs draws the eleven slots as small cards, then the three best rarities, best first, the lower ones counted with anything better.
- **Cards:** a priced grid and an "Only cards I don't own" switch. Every card says how many copies the player has, zero included; a price over the balance shows a lock. The chosen card sits on the counter and opens its details when pressed.
- **Card backs:** a named, priced grid; the counter has the fan preview and applies one back to all decks or one per deck, with the same deck picker as the lobby.
- **Buying:** purchases of 600 coins or more ask for confirmation. What is bought or pulled counts as owned on every page.
- **My packs:** two modes, switched on the heading line. "One kind" shows each stored pack on its own tile, grouped in arena and type packs, with its count, in even rows that stretch to fill the width so no slot is left empty; choosing one puts it on a narrow counter with how many to open, the chance of each rarity it can give for that amount, and the open button. "Mega opening" sets how many of each kind go in, beside the same list. Odds are by rarity only, never per card, and stay small. The result is saved before anything animates.

## Market

Players sell, trade and auction cards to each other. Three tabs: Browse, My listings and My offers. The balance on the heading line also says how much is set aside. It follows the store: choose on the left, act on the counter on the right, one ember action.

- **Browse:** a priced showcase, ten listings a page. Under each card, what it takes: a price and "Buy now", a card name and "Trade", or the current bid with its time left. An auction also carries a gavel, and in its last two minutes the time turns ember and says "Ending".
- **Counter:** the card and who sells it side by side, then the terms. A trade shows the card asked for and how many the player has. Make an offer is secondary; Message is a text link.
- **My listings and My offers:** a row list, with offers to accept or reject and withdrawals on the counter.
- **Saying what is at stake:** the fee and what the seller receives before publishing or accepting, why a card cannot be listed or offered (a finish level, or the deck that uses it), and a confirmation before anything that cannot be undone (buying, trading, accepting, taking back a listing that has offers). A bid needs none: it comes back if outbid.
- **Phones:** the counter sits under the list and scrolls into view when something is chosen.

## Match board

A fixed 1310x714 scene without the sidebar, scaled to the window, over an animated daytime arena (`design/prototype/media/arena-loop.mp4`, a video rendered from `img/arena.svg`: the crowd, flags and lights move). It keeps its own colors; labels and HP sit on dark chips instead. The art is pinned by its halfway line, so each side of the scene stays on its half in any window, and each trainer stands on a stone platform that belongs to the trainer, not to the art, so the feet are on it in any window. A platform never touches the large circle: when the art grows, the trainer moves away from the center. With reduced motion or card animations off it is a still (`arena-still.webp`).

- **Center first:** the two Active Pokémon face each other diagonally, mirrored through the center of the field: same size and same distance to the halfway line. For that, the opponent's HP and conditions go above the card and yours below. Nothing permanent covers them. Each one stands whole on its own half, HP and conditions included; only the Stadium sits on the halfway line. Benches sit to the side, away from the center: theirs up and left, yours down and right. Only the notices, the plate and the turn controls go over the stands.
- **Sides:** the opponent's plate sits top right and yours bottom left. A plate says whose side it is, whose turn it is and how many Prizes that player still needs to win.
- **Piles:** each player has a deck and a discard pile on their own half, by the halfway line and clear of the Bench, with the count and the label on the pile. The pile gets thinner as it runs out.
- **Your hand:** half of each card shows at the bottom edge of the window. Pointing at it, or reaching it with the keyboard, unfolds all the cards; a tap does it on touch. It folds while you choose a target or drag, so it never covers the Bench you are aiming at.
- **Free Bench spots:** a lit recess. Yours has a plus: pressing it unfolds the hand, dims the rest and brings forward the cards that can go there; the chosen one travels to its spot. The opponent's has no plus because there is nothing to press.
- **Opponent:** the Bench is public and labelled with their name; the hand is a row of card backs on their side of the floor, with the count, apart from the trainer and off the stands. Clicking the trainer or the name opens a profile summary.
- **Cards:** Energy icons overlap the top edge; HP, bar, Tool and conditions sit below on a small dark box, so they read over the bright floor. The opponent's Active is the reverse: Energy on the bottom edge, the rest above.
- **Special conditions:** written as tags next to the HP, each with its own icon and color. The card stays upright and no condition adds an effect on top, so it can always be read. Cosmetic finishes (ADR-016) may go on top, as long as they cover none of the name, HP, attacks, tags, Tool or Energy icons: the frame never overlaps them, and the level 5 light strip only crosses them translucent, keeping a 4.5:1 contrast. Asleep, Confused and Paralyzed exclude each other; Burned and Poisoned add to them, so a Pokémon can have three at once. Turning the card was dropped in ADR-022.
- **Ranked arena:** only in Ranked, the arena breaks down in five stages: cracks, lava, rain and emptier stands. The stage follows the turns (one every 4, provisional) or the Prizes taken by the player who is ahead, whichever is further along, and never goes back. Every other mode keeps the intact arena. The platforms darken with each stage, and shake with the floor during its quake. With reduced motion each stage is a still.
- **Events:** damage jumps off the card that took it, with its cause when it is a condition; a short notice at the top says the rest. Nothing stays on the arena: the history is in the log.
- **New turn:** a comic splash, blue for you and red for the opponent, for under two seconds. It never blocks the pointer.
- **Turn:** one button at the top left holds turn, player and phase. It drops down the phases and the match log, grouped by turn, newest first, with an icon per kind of event and the damage in its own column.
- **Once per turn:** above End turn, a line says whether you still have your Energy, Supporter and Retreat. A used one gets a check and is struck through. On the opponent's turn the button says "Their turn".
- **Stadium:** the slot is visible only when a Stadium is in play or a dragged card can be dropped there.
- **Card menu:** the actions of the card; viewing it is an eye icon.
- **Trainers:** each player stands on a stone platform outside the arena circle. They are 3D by default (ADR-024): the match starts with the 2D figures and fades to 3D once it is ready. The 2D figures come back on their own when there is no WebGL, the 3D does not load, the graphics context is lost or the match runs under 45 frames per second; touch screens and performance mode stay in 2D. The 3D never covers the cards.
- **Settings:** a gear opens the same settings as the sidebar, plus surrender. "3D trainers" sits in Animations and says why it is off when it cannot be used.

## Motion

Short and decelerating (`cubic-bezier(0.23, 1, 0.32, 1)`, 140 to 320ms). The binder page turn, the unfolding hand and the comic turn splash are the authored movements. On the board nothing jumps: every card that changes place travels there, one event at a time with a short pause between them. A Trainer card is held up in the middle, discarded, and only then takes effect. On a collection filter, only the cards that arrive or change place move: the grid glides and staggers them in, the binder drops them into their sleeves. Reduced motion removes travel and keeps fades.

**Settings** are grouped as General (language, with the same rich picker as the lobby), Sound (music and effects volume) and Animations. **Performance mode**, in Animations, removes every animation, fades included, and every moving backdrop, which show their still; it includes the card animations, so that option reads as off while it is on. With performance mode or card animations off, the ADR-016 finish frames show still, with no light strip or shimmer. What is timed on the board (notices, damage, the turn splash) holds still for the same time, and the pauses between events stay.

## Do's and Don'ts

### Do:
- **Do** check every new screen at 1310x714 before calling it done.
- **Do** reach for a row list, dropdown or collapsible before a card or panel.
- **Do** name the opponent wherever a result is shown.
- **Do** say what a button will do ("Copy and edit", not "Copy").

### Don't:
- **Don't** repeat navigation or player data inside a page.
- **Don't** leave a mostly empty row or panel.
- **Don't** filter the collection by more than type, kind and name.
- **Don't** add a navigation entry for the profile.
- **Don't** use militaristic insignia to get the battle tone.

## Not decided yet

- Real card art (placeholders until the XY1 import).
- The admin panels in this direction.
- Store prices and pack odds: the prototype uses placeholders.
- The final look of the board trainers: the 3D trial uses one made in code (ADR-024).
- Google sign-in on the login screen: the button is visual only until it is decided (issue #93).
- Ranked matches: optional in the base spec (RF-03h) and planned for v1.x; the lobby already shows the mode.
- The deck builder layout, which only changed color: it keeps two panels with inner scroll.
- A light theme (none planned).
- Abilities on the board (RF-07h), for the Active and the Bench.
- Opening the discard piles; only their count is shown.
- A tablet layout for the board: today the whole scene scales down and text and targets get too small.
- The 1 ACE SPEC limit (RF-04c) and the free and collection deck modes (ADR-011) in the deck builder.
