package com.pokeduelist.app.game.internal;

import com.pokeduelist.app.game.DemoDecks;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.model.CardId;
import java.util.Collections;
import java.util.List;
import java.util.stream.Stream;
import org.springframework.context.annotation.Fallback;
import org.springframework.stereotype.Component;

/**
 * The demo decks of the MVP (TT-04-01), made only of xy1 cards that {@link CatalogCards} accepts: Basic Pokemon with
 * damage-only attacks and Energy. The definitions are read on each call, not at startup, because the card import may
 * not have finished yet. A {@link Fallback}, so another {@code DemoDecks} bean replaces it.
 */
@Component
@Fallback
class CatalogDemoDecks implements DemoDecks {

    /** Grass, Fire and Metal. */
    private static final List<CardId> HOST_DECK = deck(
            copies(4, "xy1-6"), // Ledyba
            copies(4, "xy1-15"), // Scatterbug
            copies(4, "xy1-24"), // Fennekin
            copies(4, "xy1-83"), // Honedge
            copies(4, "xy1-108"), // Lillipup
            copies(16, "xy1-132"), // Grass Energy
            copies(12, "xy1-133"), // Fire Energy
            copies(8, "xy1-139"), // Metal Energy
            copies(4, "xy1-130")); // Double Colorless Energy

    /** Water, Darkness, Psychic and Fairy. */
    private static final List<CardId> GUEST_DECK = deck(
            copies(4, "xy1-31"), // Shellder
            copies(4, "xy1-69"), // Sandile
            copies(4, "xy1-47"), // Ekans
            copies(4, "xy1-49"), // Spoink
            copies(4, "xy1-94"), // Swirlix
            copies(13, "xy1-134"), // Water Energy
            copies(13, "xy1-138"), // Darkness Energy
            copies(6, "xy1-136"), // Psychic Energy
            copies(4, "xy1-140"), // Fairy Energy
            copies(4, "xy1-130")); // Double Colorless Energy

    private final CatalogCards cards;

    CatalogDemoDecks(CatalogCards cards) {
        this.cards = cards;
    }

    @Override
    public List<CardId> hostDeck() {
        return HOST_DECK;
    }

    @Override
    public List<CardId> guestDeck() {
        return GUEST_DECK;
    }

    @Override
    public CardCatalog catalog() {
        return cards.load(Stream.concat(HOST_DECK.stream(), GUEST_DECK.stream()).toList());
    }

    private static List<CardId> copies(int count, String id) {
        return Collections.nCopies(count, new CardId(id));
    }

    @SafeVarargs
    private static List<CardId> deck(List<CardId>... copies) {
        return Stream.of(copies).flatMap(List::stream).toList();
    }
}
