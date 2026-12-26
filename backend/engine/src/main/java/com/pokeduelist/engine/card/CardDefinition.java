package com.pokeduelist.engine.card;

/** What the rules need to know about a card. */
public sealed interface CardDefinition permits PokemonCard, EnergyCard, TrainerCard {

    String name();
}
