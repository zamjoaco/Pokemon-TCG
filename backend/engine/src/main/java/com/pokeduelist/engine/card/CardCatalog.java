package com.pokeduelist.engine.card;

import com.pokeduelist.engine.model.CardId;

/** Card definitions, loaded before the match. Implementations are immutable. */
public interface CardCatalog {

    boolean isBasicPokemon(CardId card);
}
