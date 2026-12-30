import { CardRef, GameEvent } from '../match-socket/match.models';
import { IconName } from './icon';

export interface EventLine {
  icon: IconName;
  text: string;
  /** Damage, shown in its own column of the log. */
  amount: number | null;
}

/** Points of damage of one counter. */
export const COUNTER = 10;

/**
 * One event as a sentence for `me`, or null for the ones that only repeat what another event or the
 * turn button already says.
 */
export function eventLine(
  event: GameEvent,
  me: string,
  name: (instanceId: string) => string,
): EventLine | null {
  const mine = event.actor === me;
  const who = mine ? 'You' : 'Your opponent';
  const whose = mine ? 'Your' : "Your opponent's";
  const payload = event.payload;
  const target = name(String(payload['target']));
  const line = (icon: IconName, text: string, amount: number | null = null): EventLine => ({
    icon,
    text,
    amount,
  });

  switch (event.type) {
    case 'GAME_STARTED':
      return line('cards', 'The match started.');
    case 'CARDS_DRAWN': {
      const cards = payload['cards'] as CardRef[] | undefined;
      const what =
        cards?.length === 1 ? name(cards[0]!.instanceId) : plural(count(payload), 'card');
      return line('cards', `${who} drew ${what}.`);
    }
    case 'MULLIGAN_DECLARED':
      return line('cards', `${who} had no Basic Pokémon and drew a new hand.`);
    case 'CHOICE_REQUESTED':
      return payload['kind'] === 'PROMOTE_ACTIVE'
        ? line('swap', `${who} ${mine ? 'have' : 'has'} to choose a new Active Pokémon.`)
        : line('cards', `${who} may draw extra cards.`);
    case 'OPENING_PLACED':
      return line('plus', `${who} placed ${count(payload)} Pokémon face down.`);
    case 'POKEMON_REVEALED':
      return line(
        'swap',
        `${whose} Active Pokémon is ${name((payload['active'] as CardRef).instanceId)}.`,
      );
    case 'COIN_FLIPPED':
      return line('coin', `The coin landed on ${payload['heads'] ? 'heads' : 'tails'}.`);
    case 'TURN_STARTED':
      return line('check', mine ? 'Your turn.' : "Your opponent's turn.");
    case 'POKEMON_PLACED':
      return line(
        'plus',
        `${who} put ${name((payload['card'] as CardRef).instanceId)} on the Bench.`,
      );
    case 'ENERGY_ATTACHED':
      return line(
        'energy',
        `${who} attached ${name((payload['card'] as CardRef).instanceId)} to ${target}.`,
      );
    case 'ATTACK_DECLARED':
      return line(
        'attack',
        `${whose} ${name(String(payload['attacker']))} used ${String(payload['attack'])}.`,
      );
    case 'DAMAGE_DEALT': {
      const amount = Number(payload['counters']) * COUNTER;
      const why = [
        'weakness' in payload ? 'Weakness' : '',
        'resistance' in payload ? 'Resistance' : '',
      ].filter(Boolean);
      const cause = why.length ? ` (${why.join(', ')})` : '';
      return line('attack', `${target} took ${amount} damage${cause}.`, amount);
    }
    case 'KNOCKED_OUT':
      return line('close', `${whose} ${target} was Knocked Out.`);
    case 'PRIZE_TAKEN':
      return line('cards', `${who} took ${plural(count(payload), 'Prize card')}.`);
    case 'ACTIVE_PROMOTED':
      return line('swap', `${target} is ${mine ? 'your' : "your opponent's"} new Active Pokémon.`);
    case 'GAME_ENDED':
      return line('check', 'The match ended.');
    default:
      return null;
  }
}

/**
 * One sentence for all the events that were missed: how many lines the log gained, and the
 * knockouts, Prizes and end of the match among them.
 */
export function recoveredText(
  events: readonly GameEvent[],
  me: string,
  name: (instanceId: string) => string,
): string {
  const lines = events.filter((event) => eventLine(event, me, name)).length;
  if (!lines) return '';

  const knockouts = events
    .filter((event) => event.type === 'KNOCKED_OUT')
    .map(
      (event) =>
        `${event.actor === me ? 'your' : "your opponent's"} ${name(String(event.payload['target']))}`,
    );
  const prizes = events.filter((event) => event.type === 'PRIZE_TAKEN');
  const total = (taken: readonly GameEvent[]) =>
    taken.reduce((sum, event) => sum + count(event.payload), 0);
  const mine = total(prizes.filter((event) => event.actor === me));
  const theirs = total(prizes) - mine;

  return [
    `${plural(lines, 'event')} added to the log.`,
    knockouts.length ? `Knocked Out: ${knockouts.join(', ')}.` : '',
    mine ? `You took ${plural(mine, 'Prize card')}.` : '',
    theirs ? `Your opponent took ${plural(theirs, 'Prize card')}.` : '',
    events.some((event) => event.type === 'GAME_ENDED') ? 'The match ended.' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function count(payload: Record<string, unknown>): number {
  return Number(payload['count'] ?? 0);
}

function plural(amount: number, noun: string): string {
  return `${amount} ${noun}${amount === 1 ? '' : 's'}`;
}
