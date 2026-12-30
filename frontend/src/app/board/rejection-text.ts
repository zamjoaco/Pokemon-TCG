import { MatchSocketMessage, RejectedCode } from '../match-socket/match.models';

const REASONS: Record<RejectedCode, string> = {
  NOT_YOUR_TURN: 'Wait for your turn.',
  WRONG_PHASE: "You can't do that in this phase.",
  CHOICE_PENDING: 'A choice has to be made first.',
  NOT_YOUR_CHOICE: 'That choice is not yours to make.',
  INVALID_SELECTION: 'That selection is not allowed.',
  GAME_FINISHED: 'The match is over.',
  STALE_VERSION: 'The board changed before your move. Try again.',
  OPENING_ALREADY_CHOSEN: 'You already placed your opening Pokémon.',
  CARD_NOT_IN_HAND: 'That card is not in your hand.',
  NOT_A_BASIC: 'Only Basic Pokémon can go there.',
  NOT_AN_ENERGY: 'That card is not an Energy.',
  INVALID_TARGET: 'Choose one of your Pokémon in play.',
  ENERGY_ALREADY_ATTACHED: 'You already attached an Energy this turn.',
  BENCH_FULL: 'Your Bench is full.',
  ATTACK_ON_FIRST_TURN: "The player who goes first can't attack on the first turn.",
  UNKNOWN_ATTACK: 'Your Active Pokémon does not have that attack.',
  INSUFFICIENT_ENERGY: 'You need more Energy.',
};

/** Why the server blocks or rejected a command, as a sentence. */
export function reasonText(code: RejectedCode, details: Record<string, unknown> | null): string {
  if (code === 'INSUFFICIENT_ENERGY') {
    const missing = missingEnergy(details?.['missing']);
    if (missing) return `You need ${missing} Energy.`;
  }
  return REASONS[code];
}

/** `[{ type: 'Fire', count: 1 }, { type: 'Colorless', count: 2 }]` reads "1 more Fire and 2 more Colorless". */
function missingEnergy(missing: unknown): string {
  if (!Array.isArray(missing)) return '';
  return (missing as { type: string; count: number }[])
    .map(({ type, count }) => `${count} more ${type}`)
    .join(' and ');
}

export function messageText(message: MatchSocketMessage): string {
  if (message.type === 'REJECTED') return reasonText(message.code, message.details);
  switch (message.code) {
    case 'CONNECTION_LOST':
      return 'The connection was lost. Trying to reconnect.';
    case 'MALFORMED_MESSAGE':
      return 'The server and the board did not understand each other. Reload the page.';
    case 'MATCH_NOT_STARTED':
      return 'The match has not started yet.';
    case 'INVALID_KEY':
      return 'This match is not yours anymore.';
    case 'ROOM_NOT_FOUND':
    case 'ROOM_FULL':
      return 'This match is not available.';
  }
}
