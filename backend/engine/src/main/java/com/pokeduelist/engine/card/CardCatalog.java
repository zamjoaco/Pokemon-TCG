package com.pokeduelist.engine.card;

import com.pokeduelist.engine.model.CardId;

/**
 * Card definitions, loaded before the match. Implementations are immutable and know every card of both decks.
 */
public interface CardCatalog {

    CardDefinition card(CardId id);

    default boolean isBasicPokemon(CardId id) {
        return card(id) instanceof PokemonCard pokemon && pokemon.basic();
    }
}
