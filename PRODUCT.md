# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
Angular 21+ (standalone, signals), Tailwind CSS, Angular CDK drag and drop, Three.js (lazy loaded) for 3D moments. UI in Spanish and English through i18n.

## Users
Two audiences that matter equally. (1) Players: people who know the Pokémon TCG and play long desktop sessions (15 to 30 minute matches), dragging cards constantly, mostly in the evening. (2) Portfolio viewers: recruiters and developers who land on the site from the authors' portfolios and judge it in about a minute. Desktop is the primary device; tablet must also work (base requirement), so no interaction can depend on hover.

## Product Purpose
PokéDuelist is a digital two-player Pokémon TCG (XY1 rules) with real-time matches, a deck builder, a pack store with an in-game currency, a card collection, a player-to-player market (planned after v1.0), and moderation and metrics panels for managers and a superadmin. It exists as a complete, deployed, professionally engineered portfolio product for two developers. Success: a stranger can register, get a starter deck, and finish a real match against another person; a reviewer sees craft in the first minute.

## Positioning
A fan-made, fully playable and fully server-authoritative Pokémon TCG with a catalog it owns (imported once, no runtime dependency on any external card API), and visible engineering rigor (engine isolation, tests, observability) behind a polished interface.

## Operating Context
Backend is the single source of truth: the client sends intents and renders the state the server returns. Hidden information (opponent hand, deck order, prize cards) never reaches the client; only counts do. Matches run over WebSocket/STOMP with reconnection. Three roles: user, manager (bans, gifts, reports), superadmin (metrics via Grafana). Screens in scope: landing and lobby, game board, deck builder, collection and store with pack opening, manager and admin panels.

## Capabilities and Constraints
- Board zones: opponent (Active, Bench, deck, prizes, discard), player (same), shared Stadium, hand. Drag and drop for Basics to Bench, energy to a specific Pokémon, tools, and trainers with target selection.
- Board must show: current HP vs max, damage counters, attached energy, tool, special condition (card rotation for Asleep, Confused, Paralyzed; markers for Burned and Poisoned), prizes remaining, opponent hand count, action log, event notifications.
- Action panel with buttons enabled or disabled by turn phase (Evolve, Attach Energy, Play Trainer, Retreat, Attack, End Turn) and visible Abilities.
- Error messages must be specific and actionable (for example "You can't attack: you need 1 more Fire Energy").
- Deck builder shows a 0/60 counter, copy limits, and descriptive validation errors.
- Card images are the official card art, mirrored locally. The product is fan-made and not affiliated with Nintendo, Creatures, or GAME FREAK; the name "PokéDuelist" is confirmed.
- Code in English; UI in Spanish and English; documentation in Spanish.
- 3D (Three.js) is used for selected moments such as pack opening and card showcase, later an avatar; not required for core play.

## Brand Commitments
Name: PokéDuelist. No logo exists yet. Palette and aesthetic direction are defined in `DESIGN.md` and `docs/decisions/015-direccion-visual-arena-de-batalla.md`.

## Evidence on Hand
No real users, testimonials, or metrics. Card data and art come from the XY1 set (146 cards) via a one-time import; none is imported yet. All demo data in mockups must be labeled synthetic.

## Product Principles
1. The board is the product: nothing competes with the match for attention.
2. The server decides; the interface never guesses. Every state shown is a state the server confirmed.
3. Every blocked action explains itself and says how to unblock it.
4. Impress in one minute without slowing a thirty-minute session.
5. Bilingual from the start: layouts survive longer Spanish strings.

## Accessibility & Inclusion
Keyboard and touch parity for every board action (tablet supported, no hover-only affordances). Do not rely on color alone for conditions and card types. Respect reduced motion. Spanish and English UI.
