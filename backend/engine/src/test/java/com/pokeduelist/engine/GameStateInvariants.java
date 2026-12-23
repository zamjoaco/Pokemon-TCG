package com.pokeduelist.engine;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.PokemonInPlay;
import java.util.ArrayList;
import java.util.List;

/** Checks of design section 15 that must hold after every command. */
final class GameStateInvariants {

    private GameStateInvariants() {
    }

    static void check(GameState state) {
        List<CardInstance> all = new ArrayList<>();
        for (PlayerState player : List.of(state.first(), state.second())) {
            List<CardInstance> cards = cardsOf(player);
            state.stadium()
                    .filter(stadium -> stadium.owner().equals(player.id()))
                    .ifPresent(stadium -> cards.add(stadium.card()));
            assertEquals(60, cards.size(), "cards of " + player.id().value());
            all.addAll(cards);
        }
        assertEquals(120, all.stream().map(CardInstance::instanceId).distinct().count(), "a card is in two zones");
    }

    private static List<CardInstance> cardsOf(PlayerState player) {
        List<CardInstance> cards = new ArrayList<>();
        cards.addAll(player.deck());
        cards.addAll(player.hand());
        cards.addAll(player.prizes());
        cards.addAll(player.discard());
        List<PokemonInPlay> inPlay = new ArrayList<>(player.bench());
        player.active().ifPresent(inPlay::add);
        for (PokemonInPlay pokemon : inPlay) {
            cards.addAll(pokemon.stack());
            cards.addAll(pokemon.energy());
            pokemon.tool().ifPresent(cards::add);
        }
        return cards;
    }
}
