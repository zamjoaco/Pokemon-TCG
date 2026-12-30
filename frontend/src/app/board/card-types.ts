import { CardData } from '../cards/card.models';

export const ENERGY_TYPES = [
  'grass',
  'fire',
  'water',
  'lightning',
  'psychic',
  'fighting',
  'darkness',
  'metal',
  'fairy',
  'dragon',
  'colorless',
] as const;

export type EnergyType = (typeof ENERGY_TYPES)[number];

/** From the names the contract uses (`Grass`). Anything unknown reads as Colorless. */
export function energyType(name: string): EnergyType {
  return ENERGY_TYPES.find((type) => type === name.toLowerCase()) ?? 'colorless';
}

/** Energy cards come with no `types`: a basic one says its type only in the name (`Grass Energy`). */
export function energyCardType(card: CardData | undefined): EnergyType {
  return energyType(card?.types[0] ?? card?.name.split(' ')[0] ?? '');
}

export function isBasicPokemon(card: CardData | undefined): boolean {
  return card?.supertype === 'POKEMON' && card.subtypes.includes('Basic');
}
