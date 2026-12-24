package com.pokeduelist.engine;

import static com.pokeduelist.engine.card.EnergyType.COLORLESS;
import static com.pokeduelist.engine.card.EnergyType.FIRE;
import static com.pokeduelist.engine.card.EnergyType.GRASS;
import static com.pokeduelist.engine.card.EnergyType.WATER;

import com.pokeduelist.engine.card.Attack;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.card.CardDefinition;
import com.pokeduelist.engine.card.EnergyCard;
import com.pokeduelist.engine.card.EnergyType;
import com.pokeduelist.engine.card.PokemonCard;
import com.pokeduelist.engine.card.TrainerCard;
import com.pokeduelist.engine.model.CardId;
import java.util.List;
import java.util.Map;
import java.util.function.Predicate;

/** Card definitions made up for the tests. */
final class TestCards {

    private static final Map<String, CardDefinition> NAMED = Map.of(
            "grass-mon", new PokemonCard("Leafling", true, false, 70, List.of(GRASS),
                    List.of(new Attack("Tackle", List.of(COLORLESS), 20),
                            new Attack("Vine", List.of(GRASS, GRASS, COLORLESS), 50),
                            new Attack("Growl", List.of(), 0)),
                    List.of(FIRE), List.of(WATER)),
            "fire-mon", new PokemonCard("Embercub", true, false, 60, List.of(FIRE),
                    List.of(new Attack("Ember", List.of(FIRE), 30)), List.of(WATER), List.of()),
            "water-mon", new PokemonCard("Dripper", true, false, 60, List.of(WATER),
                    List.of(new Attack("Splash", List.of(WATER), 10)), List.of(), List.of()),
            "ex-mon", new PokemonCard("Titan-EX", true, true, 180, List.of(COLORLESS),
                    List.of(new Attack("Crush", List.of(COLORLESS), 200)), List.of(), List.of()),
            "stage-one", new PokemonCard("Leafwing", false, false, 90, List.of(GRASS), List.of(), List.of(),
                    List.of()),
            "grass-energy", energy("Grass Energy", GRASS),
            "fire-energy", energy("Fire Energy", FIRE),
            "water-energy", energy("Water Energy", WATER),
            "double-energy", energy("Double Colorless Energy", COLORLESS, COLORLESS),
            "trainer", new TrainerCard("Potion"));

    static final CardCatalog CATALOG = id -> {
        CardDefinition card = NAMED.get(id.value());
        if (card == null) {
            throw new IllegalArgumentException("unknown card " + id.value());
        }
        return card;
    };

    private TestCards() {
    }

    /** For made-up ids: a card is a Basic Pokemon when the predicate says so, and an Energy otherwise. */
    static CardCatalog basicsWhere(Predicate<CardId> basic) {
        return id -> basic.test(id)
                ? new PokemonCard(id.value(), true, false, 60, List.of(COLORLESS),
                        List.of(new Attack("Tackle", List.of(COLORLESS), 10)), List.of(), List.of())
                : energy(id.value(), COLORLESS);
    }

    private static EnergyCard energy(String name, EnergyType... provides) {
        return new EnergyCard(name, List.of(provides));
    }
}
