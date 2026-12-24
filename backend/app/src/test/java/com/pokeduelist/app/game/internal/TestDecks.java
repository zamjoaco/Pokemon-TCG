package com.pokeduelist.app.game.internal;

import com.pokeduelist.app.game.DemoDecks;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.model.CardId;
import java.util.List;
import java.util.stream.IntStream;

/** Every card is a Basic Pokemon, so no hand needs a mulligan. */
final class TestDecks implements DemoDecks {

    @Override
    public List<CardId> hostDeck() {
        return deck("host");
    }

    @Override
    public List<CardId> guestDeck() {
        return deck("guest");
    }

    @Override
    public CardCatalog catalog() {
        return card -> true;
    }

    private static List<CardId> deck(String prefix) {
        return IntStream.rangeClosed(1, 60).mapToObj(i -> new CardId(prefix + "-" + i)).toList();
    }
}
