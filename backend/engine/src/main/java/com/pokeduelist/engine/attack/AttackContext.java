package com.pokeduelist.engine.attack;

import com.pokeduelist.engine.card.Attack;
import com.pokeduelist.engine.card.PokemonCard;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PokemonInPlay;
import com.pokeduelist.engine.rules.Draft;

/** The attack being resolved: who attacks, with what and with which card. */
record AttackContext(Draft draft, PlayerId attacker, PokemonInPlay pokemon, PokemonCard card, Attack attack) {
}
