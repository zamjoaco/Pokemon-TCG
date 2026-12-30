/** Message shapes from docs/match-contract.md, sections 3–7. */
import type { RoomErrorCode, ServerError } from '../rooms/room.models';

export interface CardRef {
  instanceId: string;
  cardId: string;
}

export interface Conditions {
  rotation: 'NONE' | 'ASLEEP' | 'CONFUSED' | 'PARALYZED';
  paralyzedOnTurn: number | null;
  burned: boolean;
  poisoned: boolean;
}

export interface PokemonInPlay {
  stack: CardRef[];
  damageCounters: number;
  energy: CardRef[];
  tool: CardRef | null;
  conditions: Conditions;
  enteredPlayOnTurn: number;
  lastEvolvedOnTurn: number;
}

export interface OwnPlayerView {
  id: string;
  hand: CardRef[];
  deckCount: number;
  prizeCount: number;
  discard: CardRef[];
  active: PokemonInPlay | null;
  bench: PokemonInPlay[];
}

export interface OpponentPlayerView {
  id: string;
  handCount: number;
  deckCount: number;
  prizeCount: number;
  discard: CardRef[];
  active: PokemonInPlay | null;
  bench: PokemonInPlay[];
  faceDownCount: number;
}

export interface TurnView {
  number: number;
  current: string;
  phase: 'DRAW' | 'MAIN' | 'ATTACK' | 'BETWEEN_TURNS';
  flags: {
    energyAttached: boolean;
    supporterPlayed: boolean;
    stadiumPlayed: boolean;
    retreated: boolean;
  };
}

export interface ChoiceView {
  kind: 'PROMOTE_ACTIVE' | 'EXTRA_DRAWS';
  details: {
    id: string;
    chooser: string;
    kind: 'PROMOTE_ACTIVE' | 'EXTRA_DRAWS';
    options: string[];
    min: number;
    max: number;
  } | null;
}

export interface MatchResult {
  winner: string | null;
  reason: 'PRIZES' | 'NO_POKEMON' | 'DECK_OUT' | 'CONCEDE';
}

export interface PlayerView {
  matchId: string;
  version: number;
  status: 'SETUP' | 'ACTIVE' | 'FINISHED';
  own: OwnPlayerView;
  opponent: OpponentPlayerView;
  turn: TurnView | null;
  stadium: StadiumInPlay | null;
  choice: ChoiceView | null;
  result: MatchResult | null;
}

export interface StadiumInPlay {
  card: CardRef;
  owner: string;
}

export type Command =
  | { type: 'ChooseOpening'; active: string; bench: string[] }
  | { type: 'ResolveChoice'; expectedVersion: number; choiceId: string; selection: string[] }
  | { type: 'PlaceBasic'; expectedVersion: number; card: string }
  | { type: 'AttachEnergy'; expectedVersion: number; card: string; target: string }
  | { type: 'Attack'; expectedVersion: number; attackIndex: number }
  | { type: 'EndTurn'; expectedVersion: number }
  | { type: 'Concede' };

export interface ActionOption {
  command: Command;
  blockedBy: RejectedCode | null;
  details: Record<string, unknown>;
}

export interface GameEvent {
  seq: number;
  turn: number;
  actor: string | null;
  type: string;
  visibility: 'PUBLIC' | 'OWNER_FULL_OTHERS_COUNT';
  payload: Record<string, unknown>;
}

export interface MatchUpdate {
  type: 'MATCH_UPDATE';
  view: PlayerView;
  actions: ActionOption[];
  events: GameEvent[];
}

export type RejectedCode =
  | 'NOT_YOUR_TURN'
  | 'WRONG_PHASE'
  | 'CHOICE_PENDING'
  | 'NOT_YOUR_CHOICE'
  | 'INVALID_SELECTION'
  | 'GAME_FINISHED'
  | 'STALE_VERSION'
  | 'OPENING_ALREADY_CHOSEN'
  | 'CARD_NOT_IN_HAND'
  | 'NOT_A_BASIC'
  | 'NOT_AN_ENERGY'
  | 'INVALID_TARGET'
  | 'ENERGY_ALREADY_ATTACHED'
  | 'BENCH_FULL'
  | 'ATTACK_ON_FIRST_TURN'
  | 'UNKNOWN_ATTACK'
  | 'INSUFFICIENT_ENERGY';

export interface RejectedMessage {
  type: 'REJECTED';
  code: RejectedCode;
  details: Record<string, unknown> | null;
  command: Command;
}

export type ErrorCode = RoomErrorCode;

export type ErrorMessage = ServerError;

/** Client-side transport errors; these codes are not part of the server contract. */
export interface ClientErrorMessage {
  type: 'ERROR';
  code: 'CONNECTION_LOST';
  details: Record<string, unknown>;
}

export type MatchSocketMessage = RejectedMessage | ErrorMessage | ClientErrorMessage;
