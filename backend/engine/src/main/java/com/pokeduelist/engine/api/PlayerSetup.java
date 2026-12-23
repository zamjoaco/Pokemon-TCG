package com.pokeduelist.engine.api;

import com.pokeduelist.engine.model.CardId;
import com.pokeduelist.engine.model.PlayerId;
import java.util.List;

/** @param deck 60 cards; deck-building rules are validated before reaching the engine */
public record PlayerSetup(PlayerId id, List<CardId> deck) {

    public static final int DECK_SIZE = 60;

    public PlayerSetup {
        deck = List.copyOf(deck);
        if (deck.size() != DECK_SIZE) {
            throw new IllegalArgumentException("a deck has " + DECK_SIZE + " cards, got " + deck.size());
        }
    }
}
