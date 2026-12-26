package com.pokeduelist.app.game;

import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.model.CardId;
import java.util.List;

/**
 * The two decks of the MVP and the card definitions the engine needs to play them (TT-04-01). Provide a bean of
 * this type to make matches startable.
 */
public interface DemoDecks {

    /** 60 cards for the player who creates the room. */
    List<CardId> hostDeck();

    /** 60 cards for the player who joins. */
    List<CardId> guestDeck();

    CardCatalog catalog();
}
