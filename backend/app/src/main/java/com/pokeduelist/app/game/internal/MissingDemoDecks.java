package com.pokeduelist.app.game.internal;

import com.pokeduelist.app.game.DemoDecks;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.model.CardId;
import java.util.List;

/** Default until the demo decks exist: fails when a match would start. */
final class MissingDemoDecks implements DemoDecks {

    @Override
    public List<CardId> hostDeck() {
        throw missing();
    }

    @Override
    public List<CardId> guestDeck() {
        throw missing();
    }

    @Override
    public CardCatalog catalog() {
        throw missing();
    }

    private static IllegalStateException missing() {
        return new IllegalStateException("No match can start: there is no DemoDecks bean. The demo decks (#106) "
                + "need the card import (#21).");
    }
}
