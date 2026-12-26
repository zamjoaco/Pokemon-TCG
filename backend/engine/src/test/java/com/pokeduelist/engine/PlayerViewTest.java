package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.PokemonInPlay;
import com.pokeduelist.engine.model.SpecialConditions;
import com.pokeduelist.engine.view.PlayerView;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;
import org.junit.jupiter.api.Test;

class PlayerViewTest {

    private final DefaultGameEngine engine = TestMatches.engine();

    @Test
    void showsTheOwnHandAndOnlyCountsForHiddenZones() {
        GameState state = TestMatches.started(42).state();

        PlayerView view = engine.view(state, ASH);

        assertEquals(state.first().hand(), view.own().hand());
        assertEquals(53, view.own().deckCount());
        assertEquals(GARY, view.opponent().id());
        assertEquals(7, view.opponent().handCount());
        assertEquals(53, view.opponent().deckCount());
    }

    /** Scans the whole view, so a field added later cannot leak a hidden card unnoticed. */
    @Test
    void neverContainsTheOpponentsHandAnyDeckOrPrizes() {
        GameState state = withPrizes(TestMatches.started(42).state());

        String view = engine.view(state, ASH).toString();

        List<CardInstance> hidden = new ArrayList<>(state.second().hand());
        hidden.addAll(state.second().deck());
        hidden.addAll(state.second().prizes());
        hidden.addAll(state.first().deck());
        hidden.addAll(state.first().prizes());
        for (CardInstance card : hidden) {
            assertFalse(contains(view, card.instanceId().value()), "leaked " + card.instanceId().value());
            assertFalse(contains(view, card.cardId().value()), "leaked " + card.cardId().value());
        }
        assertFalse(view.contains("RngState"), "the generator state would reveal future draws");
    }

    @Test
    void hidesTheOpponentsPlacementsDuringSetupOnly() {
        GameState setup = TestMatches.started(42).state();
        GameState placed = withOpponentActive(setup, MatchStatus.SETUP);

        assertEquals(Optional.empty(), engine.view(placed, ASH).opponent().active());
        assertEquals(1, engine.view(placed, ASH).opponent().faceDownCount());
        assertEquals(placed.second().active(), engine.view(placed, GARY).own().active());
        var conceded = (Accepted) engine.apply(placed, ASH, new Command.Concede());
        assertEquals(Optional.empty(), engine.view(conceded.state(), ASH).opponent().active());
        GameState active = TestMatches.active(engine, 42);
        assertEquals(active.second().active(), engine.view(active, ASH).opponent().active());
        assertEquals(0, engine.view(active, ASH).opponent().faceDownCount());
    }

    private static boolean contains(String text, String id) {
        return Pattern.compile("\\b" + Pattern.quote(id) + "\\b").matcher(text).find();
    }

    private static GameState withPrizes(GameState state) {
        return replace(state, state.status(), prizesFromDeck(state.first()), prizesFromDeck(state.second()));
    }

    private static PlayerState prizesFromDeck(PlayerState player) {
        return new PlayerState(player.id(), player.deck().subList(6, player.deck().size()), player.hand(),
                player.deck().subList(0, 6), player.discard(), player.active(), player.bench());
    }

    private static GameState withOpponentActive(GameState state, MatchStatus status) {
        PlayerState player = state.second();
        var pokemon = new PokemonInPlay(player.hand().subList(0, 1), 0, List.of(), Optional.empty(),
                SpecialConditions.NONE, 0, 0);
        var placed = new PlayerState(player.id(), player.deck(), player.hand().subList(1, player.hand().size()),
                player.prizes(), player.discard(), Optional.of(pokemon), player.bench());
        GameStateInvariants.check(replace(state, status, state.first(), placed));
        return replace(state, status, state.first(), placed);
    }

    private static GameState replace(GameState state, MatchStatus status, PlayerState first, PlayerState second) {
        return new GameState(state.matchId(), state.version(), status, state.rng(), first, second, state.turn(),
                state.stadium(), state.pending(), state.setup(), state.suddenDeathRound(), state.result(),
                state.nextEventSeq());
    }
}
