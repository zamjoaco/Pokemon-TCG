package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;

import com.pokeduelist.engine.model.CardId;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.PokemonInPlay;
import com.pokeduelist.engine.model.SetupState;
import com.pokeduelist.engine.model.SpecialConditions;
import com.pokeduelist.engine.model.TurnFlags;
import com.pokeduelist.engine.model.TurnPhase;
import com.pokeduelist.engine.model.TurnState;
import com.pokeduelist.engine.random.RngState;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;

/**
 * A hand-made match in Ash's main phase. Each side holds 60 cards of {@link TestCards}: whatever is not placed
 * fills the discard pile.
 */
final class Board {

    static final class Side {

        private final String active;
        private final List<String> activeEnergy = new ArrayList<>();
        private final List<String> bench = new ArrayList<>();
        private final List<String> hand = new ArrayList<>();
        private int damage;
        private int prizes = 6;
        private int deck = 20;

        private Side(String active) {
            this.active = active;
        }

        Side energy(String... cards) {
            activeEnergy.addAll(Arrays.asList(cards));
            return this;
        }

        Side bench(String... cards) {
            bench.addAll(Arrays.asList(cards));
            return this;
        }

        Side hand(String... cards) {
            hand.addAll(Arrays.asList(cards));
            return this;
        }

        /** Damage counters already on the Active. */
        Side damage(int counters) {
            damage = counters;
            return this;
        }

        Side prizes(int count) {
            prizes = count;
            return this;
        }

        Side deck(int count) {
            deck = count;
            return this;
        }
    }

    private Board() {
    }

    static Side active(String card) {
        return new Side(card);
    }

    static GameState of(int turn, Side ash, Side gary) {
        return new GameState(new MatchId("m-1"), 10, MatchStatus.ACTIVE, new RngState(1, 0),
                player(ASH, "p1", ash), player(GARY, "p2", gary),
                Optional.of(new TurnState(turn, ASH, TurnPhase.MAIN, TurnFlags.NONE)), Optional.empty(), List.of(),
                new SetupState(0, 0), 0, Optional.empty(), 100);
    }

    private static PlayerState player(PlayerId id, String prefix, Side side) {
        List<CardInstance> all = new ArrayList<>();
        CardInstance active = add(all, prefix, side.active);
        List<CardInstance> energy = side.activeEnergy.stream().map(card -> add(all, prefix, card)).toList();
        List<PokemonInPlay> bench = side.bench.stream()
                .map(card -> PokemonInPlay.entering(add(all, prefix, card), 0))
                .toList();
        List<CardInstance> hand = side.hand.stream().map(card -> add(all, prefix, card)).toList();
        List<CardInstance> prizes = fill(all, prefix, side.prizes);
        List<CardInstance> deck = fill(all, prefix, side.deck);
        List<CardInstance> discard = fill(all, prefix, 60 - all.size());
        var pokemon = new PokemonInPlay(List.of(active), side.damage, energy, Optional.empty(), SpecialConditions.NONE,
                0, 0);
        return new PlayerState(id, deck, hand, prizes, discard, Optional.of(pokemon), bench);
    }

    private static CardInstance add(List<CardInstance> all, String prefix, String card) {
        var instance = new CardInstance(new InstanceId(prefix + "-" + (all.size() + 1)), new CardId(card));
        all.add(instance);
        return instance;
    }

    private static List<CardInstance> fill(List<CardInstance> all, String prefix, int count) {
        List<CardInstance> added = new ArrayList<>();
        for (int i = 0; i < count; i++) {
            added.add(add(all, prefix, "water-energy"));
        }
        return added;
    }
}
