/** Public data of one card, as `GET /api/cards?ids=` returns it (docs/match-contract.md §2, "Cartas"). */
export type Supertype = 'POKEMON' | 'TRAINER' | 'ENERGY';

export interface CardAttack {
  readonly name: string;
  readonly cost: readonly string[];
  /** As printed, for example `20+`; may be empty. */
  readonly damage: string;
  readonly text: string | null;
}

export interface TypeValue {
  readonly type: string;
  readonly value: string;
}

export interface CardData {
  readonly id: string;
  readonly name: string;
  readonly supertype: Supertype;
  readonly subtypes: readonly string[];
  readonly hp: number | null;
  readonly types: readonly string[];
  readonly attacks: readonly CardAttack[];
  readonly weaknesses: readonly TypeValue[];
  readonly resistances: readonly TypeValue[];
  readonly retreatCost: readonly string[];
  /** Path without a query, for example `/api/cards/xy1-1/image`. Use `CardCatalog.imageUrl` to add the size. */
  readonly imageUrl: string;
}

/** `small` (~245x342) for the board, `large` (~734x1024) for the zoom. */
export type CardImageSize = 'small' | 'large';
