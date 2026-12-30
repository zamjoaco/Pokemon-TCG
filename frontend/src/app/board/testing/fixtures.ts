import { CardAttack, CardData } from '../../cards/card.models';
import {
  ActionOption,
  CardRef,
  Command,
  GameEvent,
  MatchUpdate,
  PlayerView,
  PokemonInPlay,
} from '../../match-socket/match.models';

/* Match updates for the tests and the dev-only board. The numbers of the cards are made up. */

function card(id: string, name: string, extra: Partial<CardData>): CardData {
  return {
    id,
    name,
    supertype: 'POKEMON',
    subtypes: ['Basic'],
    hp: null,
    types: [],
    attacks: [],
    weaknesses: [],
    resistances: [],
    retreatCost: [],
    imageUrl: `/api/cards/${id}/image`,
    ...extra,
  };
}

function attack(name: string, cost: string[], damage: string): CardAttack {
  return { name, cost, damage, text: null };
}

export const CARDS: CardData[] = [
  card('t-1', 'Froakie', {
    hp: 60,
    types: ['Water'],
    attacks: [
      attack('Pound', ['Colorless'], '10'),
      attack('Water Drip', ['Water', 'Colorless', 'Colorless'], '30'),
    ],
  }),
  card('t-2', 'Pikachu', {
    hp: 60,
    types: ['Lightning'],
    attacks: [attack('Nuzzle', ['Lightning'], '20')],
  }),
  card('t-3', 'Slugma', {
    hp: 70,
    types: ['Fire'],
    attacks: [attack('Flare', ['Fire', 'Colorless'], '20')],
  }),
  card('t-4', 'Fennekin', {
    hp: 60,
    types: ['Fire'],
    attacks: [attack('Will-O-Wisp', ['Fire', 'Colorless'], '20')],
  }),
  card('t-5', 'Water Energy', { supertype: 'ENERGY' }),
  card('t-6', 'Fire Energy', { supertype: 'ENERGY' }),
  card('t-7', 'Frogadier', { subtypes: ['Stage 1'], hp: 80, types: ['Water'] }),
];

const ref = (instanceId: string, cardId: string): CardRef => ({ instanceId, cardId });

function pokemon(card: CardRef, extra: Partial<PokemonInPlay> = {}): PokemonInPlay {
  return {
    stack: [card],
    damageCounters: 0,
    energy: [],
    tool: null,
    conditions: { rotation: 'NONE', paralyzedOnTurn: null, burned: false, poisoned: false },
    enteredPlayOnTurn: 0,
    lastEvolvedOnTurn: 0,
    ...extra,
  };
}

const free = (command: Command): ActionOption => ({ command, blockedBy: null, details: {} });
const CONCEDE = free({ type: 'Concede' });

const HAND = [ref('p1-21', 't-2'), ref('p1-31', 't-5'), ref('p1-22', 't-7'), ref('p1-23', 't-1')];

function event(
  seq: number,
  turn: number,
  actor: string | null,
  type: string,
  payload: Record<string, unknown> = {},
): GameEvent {
  return { seq, turn, actor, type, visibility: 'PUBLIC', payload };
}

function update(
  view: Partial<PlayerView>,
  actions: ActionOption[],
  events: GameEvent[],
): MatchUpdate {
  return {
    type: 'MATCH_UPDATE',
    view: {
      matchId: 'm-1',
      version: 0,
      status: 'ACTIVE',
      own: {
        id: 'p1',
        hand: HAND,
        deckCount: 44,
        prizeCount: 6,
        discard: [],
        active: pokemon(ref('p1-12', 't-1'), {
          damageCounters: 2,
          energy: [ref('p1-30', 't-5')],
        }),
        bench: [pokemon(ref('p1-13', 't-3'))],
      },
      opponent: {
        id: 'p2',
        handCount: 6,
        deckCount: 45,
        prizeCount: 5,
        discard: [ref('p2-40', 't-6')],
        active: pokemon(ref('p2-4', 't-4'), {
          damageCounters: 1,
          energy: [ref('p2-41', 't-6')],
          conditions: { rotation: 'ASLEEP', paralyzedOnTurn: null, burned: true, poisoned: false },
        }),
        bench: [pokemon(ref('p2-8', 't-2')), pokemon(ref('p2-9', 't-3'))],
        faceDownCount: 0,
      },
      turn: turn(3, 'p1'),
      stadium: null,
      choice: null,
      result: null,
      ...view,
    },
    actions,
    events,
  };
}

function turn(
  number: number,
  current: string,
  extra: Partial<NonNullable<PlayerView['turn']>> = {},
): NonNullable<PlayerView['turn']> {
  return {
    number,
    current,
    phase: 'MAIN',
    flags: {
      energyAttached: false,
      supporterPlayed: false,
      stadiumPlayed: false,
      retreated: false,
    },
    ...extra,
  };
}

const base = update({}, [], []).view;

/** SETUP, before the opening. The opponent already placed two Pokémon. */
export const SETUP = update(
  {
    version: 2,
    status: 'SETUP',
    turn: null,
    own: { ...base.own, prizeCount: 0, active: null, bench: [] },
    opponent: {
      ...base.opponent,
      prizeCount: 0,
      discard: [],
      active: null,
      bench: [],
      faceDownCount: 2,
    },
  },
  [CONCEDE],
  [
    event(0, 0, null, 'GAME_STARTED'),
    event(1, 0, 'p1', 'DECK_SHUFFLED'),
    event(3, 0, 'p1', 'CARDS_DRAWN', { cards: HAND, count: 4 }),
    event(4, 0, 'p2', 'CARDS_DRAWN', { count: 7 }),
    event(11, 0, 'p2', 'OPENING_PLACED', { count: 2 }),
  ],
);

/** SETUP, after a mulligan of the opponent. */
export const EXTRA_DRAWS: MatchUpdate = {
  ...SETUP,
  view: {
    ...SETUP.view,
    version: 1,
    opponent: { ...SETUP.view.opponent, faceDownCount: 0 },
    choice: {
      kind: 'EXTRA_DRAWS',
      details: {
        id: 'p1-extra-draws',
        chooser: 'p1',
        kind: 'EXTRA_DRAWS',
        options: ['0', '1', '2'],
        min: 1,
        max: 1,
      },
    },
  },
  events: [event(5, 0, 'p2', 'MULLIGAN_DECLARED', { cards: [ref('p2-9', 't-3')] })],
};

/** My turn, with an attack I can pay, one I can't, and everything else free. */
export const MY_TURN = update(
  { version: 7 },
  [
    free({ type: 'PlaceBasic', expectedVersion: 7, card: 'p1-21' }),
    free({ type: 'PlaceBasic', expectedVersion: 7, card: 'p1-23' }),
    free({ type: 'AttachEnergy', expectedVersion: 7, card: 'p1-31', target: 'p1-12' }),
    free({ type: 'AttachEnergy', expectedVersion: 7, card: 'p1-31', target: 'p1-13' }),
    free({ type: 'Attack', expectedVersion: 7, attackIndex: 0 }),
    {
      command: { type: 'Attack', expectedVersion: 7, attackIndex: 1 },
      blockedBy: 'INSUFFICIENT_ENERGY',
      details: { missing: [{ type: 'Colorless', count: 2 }] },
    },
    free({ type: 'EndTurn', expectedVersion: 7 }),
    CONCEDE,
  ],
  [
    event(28, 3, 'p1', 'TURN_STARTED'),
    event(29, 3, 'p1', 'CARDS_DRAWN', { cards: [HAND[3]], count: 1 }),
    event(30, 3, 'p1', 'PHASE_CHANGED', { phase: 'MAIN' }),
  ],
);

/** The same turn once the Energy was attached. */
export const ENERGY_USED: MatchUpdate = {
  ...MY_TURN,
  view: {
    ...MY_TURN.view,
    version: 8,
    turn: turn(3, 'p1', { flags: { ...turn(3, 'p1').flags, energyAttached: true } }),
  },
  actions: MY_TURN.actions.map((option) => {
    const command: Command =
      'expectedVersion' in option.command
        ? { ...option.command, expectedVersion: 8 }
        : option.command;
    return command.type === 'AttachEnergy'
      ? { command, blockedBy: 'ENERGY_ALREADY_ATTACHED', details: {} }
      : { ...option, command };
  }),
  events: [event(31, 3, 'p1', 'ENERGY_ATTACHED', { card: ref('p1-30', 't-5'), target: 'p1-12' })],
};

export const THEIR_TURN = update(
  { version: 10, turn: turn(4, 'p2') },
  [CONCEDE],
  [
    event(35, 3, 'p1', 'ATTACK_DECLARED', { attacker: 'p1-12', attack: 'Pound' }),
    event(36, 3, 'p1', 'DAMAGE_DEALT', { target: 'p2-4', base: 10, counters: 1 }),
    event(37, 3, 'p1', 'TURN_ENDED'),
    event(38, 4, 'p2', 'TURN_STARTED'),
  ],
);

/** The opponent Knocked Out my Active and I have to choose the next one. */
export const KNOCKOUT = update(
  {
    version: 14,
    turn: turn(4, 'p2', { phase: 'ATTACK' }),
    own: {
      ...base.own,
      active: null,
      bench: [pokemon(ref('p1-13', 't-3')), pokemon(ref('p1-14', 't-2'))],
      discard: [ref('p1-12', 't-1'), ref('p1-30', 't-5')],
    },
    opponent: { ...base.opponent, prizeCount: 4 },
    choice: {
      kind: 'PROMOTE_ACTIVE',
      details: {
        id: 'p1-promote-14',
        chooser: 'p1',
        kind: 'PROMOTE_ACTIVE',
        options: ['p1-13', 'p1-14'],
        min: 1,
        max: 1,
      },
    },
  },
  [CONCEDE],
  [
    event(40, 4, 'p2', 'ATTACK_DECLARED', { attacker: 'p2-4', attack: 'Will-O-Wisp' }),
    event(41, 4, 'p2', 'DAMAGE_DEALT', { target: 'p1-12', base: 20, weakness: 40, counters: 4 }),
    event(42, 4, 'p1', 'KNOCKED_OUT', { target: 'p1-12', cards: [ref('p1-12', 't-1')] }),
    event(43, 4, 'p2', 'PRIZE_TAKEN', { count: 1 }),
    event(44, 4, 'p1', 'CHOICE_REQUESTED', { kind: 'PROMOTE_ACTIVE' }),
  ],
);

export const FINISHED = update(
  { version: 30, status: 'FINISHED', result: { winner: 'p1', reason: 'PRIZES' } },
  [],
  [event(90, 3, null, 'GAME_ENDED', { winner: 'p1', reason: 'PRIZES' })],
);

export const FIXTURES: Record<string, MatchUpdate> = {
  'extra-draws': EXTRA_DRAWS,
  setup: SETUP,
  'my-turn': MY_TURN,
  'energy-used': ENERGY_USED,
  'their-turn': THEIR_TURN,
  knockout: KNOCKOUT,
  finished: FINISHED,
};
