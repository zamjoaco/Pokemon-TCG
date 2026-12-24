package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.PlayerSetup;
import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.event.Visibility;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameResult;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.WinReason;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class GameEngineTest {

    private final DefaultGameEngine engine = TestMatches.engine();

    @Test
    void startShufflesAndDrawsSevenLeavingTheMatchInSetup() {
        Accepted started = TestMatches.started(42);
        GameState state = started.state();

        GameStateInvariants.check(state);
        assertEquals(MatchStatus.SETUP, state.status());
        assertEquals(0, state.version());
        for (var player : List.of(state.first(), state.second())) {
            assertEquals(7, player.hand().size());
            assertEquals(53, player.deck().size());
            assertEquals(0, player.prizes().size());
        }
        // The first player consumes the first 59 draws of the seeded sequence (see RandomSourceTest).
        assertEquals(List.of("p1-60", "p1-58", "p1-32", "p1-13", "p1-2", "p1-30", "p1-16"),
                state.first().hand().stream().map(card -> card.instanceId().value()).toList());
        assertEquals("a-60", state.first().hand().get(0).cardId().value());
        assertEquals(118, state.rng().counter());
    }

    @Test
    void startEmitsTheMatchingEvents() {
        Accepted started = TestMatches.started(42);
        List<GameEvent> events = started.events();

        assertEquals(List.of(EventType.GAME_STARTED, EventType.DECK_SHUFFLED, EventType.DECK_SHUFFLED,
                EventType.CARDS_DRAWN, EventType.CARDS_DRAWN), events.stream().map(GameEvent::type).toList());
        assertEquals(List.of(0L, 1L, 2L, 3L, 4L), events.stream().map(GameEvent::seq).toList());
        assertEquals(5, started.state().nextEventSeq());
        GameEvent draw = events.get(3);
        assertEquals(Optional.of(ASH), draw.actor());
        assertEquals(Visibility.OWNER_FULL_OTHERS_COUNT, draw.visibility());
        assertEquals(Map.of("cards", started.state().first().hand(), "count", 7), draw.payload());
    }

    @Test
    void sameSetupAndCommandsGiveIdenticalResults() {
        Accepted first = TestMatches.started(42);
        Accepted second = TestMatches.started(42);

        assertEquals(first, second);
        assertEquals(engine.apply(first.state(), ASH, new Command.Concede()),
                engine.apply(second.state(), ASH, new Command.Concede()));
        assertNotEquals(first.state().first().deck(), TestMatches.started(43).state().first().deck());
    }

    @Test
    void concedeFinishesTheMatchForTheOpponent() {
        GameState state = TestMatches.started(42).state();

        var accepted = assertInstanceOf(Accepted.class, engine.apply(state, GARY, new Command.Concede()));

        GameState finished = accepted.state();
        GameStateInvariants.check(finished);
        assertEquals(state.version() + 1, finished.version());
        assertEquals(MatchStatus.FINISHED, finished.status());
        assertEquals(Optional.of(new GameResult(Optional.of(ASH), WinReason.CONCEDE)), finished.result());
        assertEquals(state.nextEventSeq() + 1, finished.nextEventSeq());
        assertEquals(EventType.GAME_ENDED, accepted.events().get(0).type());
        assertEquals(state.nextEventSeq(), accepted.events().get(0).seq());
    }

    @Test
    void commandsOnAFinishedMatchAreRejected() {
        var finished = (Accepted) engine.apply(TestMatches.started(42).state(), ASH, new Command.Concede());
        GameState state = finished.state();
        GameState before = copy(state);

        var rejected = assertInstanceOf(Rejected.class, engine.apply(state, GARY, new Command.Concede()));

        assertEquals(RejectionCode.GAME_FINISHED, rejected.code());
        assertEquals(before, state);
        assertEquals(List.of(), engine.legalActions(state, GARY));
    }

    @Test
    void outsidersAreRejected() {
        GameState state = TestMatches.started(42).state();
        GameState before = copy(state);
        var outsider = new PlayerId("brock");

        var rejected = assertInstanceOf(Rejected.class, engine.apply(state, outsider, new Command.Concede()));

        assertEquals(RejectionCode.NOT_YOUR_TURN, rejected.code());
        assertEquals(before, state);
        assertEquals(List.of(), engine.legalActions(state, outsider));
        assertThrows(IllegalArgumentException.class, () -> engine.view(state, outsider));
    }

    @Test
    void concedeIsOfferedWhileTheMatchRuns() {
        GameState state = TestMatches.started(42).state();

        assertEquals(List.of(new Command.Concede()),
                engine.legalActions(state, ASH).stream().map(option -> option.command()).toList());
    }

    @Test
    void stateCollectionsCannotBeModified() {
        List<CardInstance> hand = TestMatches.started(42).state().first().hand();

        assertThrows(UnsupportedOperationException.class, () -> hand.remove(0));
    }

    @Test
    void setupRequiresSixtyCardsAndTwoDifferentPlayers() {
        var sixty = TestMatches.deck("a");

        assertThrows(IllegalArgumentException.class, () -> new PlayerSetup(ASH, sixty.subList(1, 60)));
        assertThrows(IllegalArgumentException.class, () -> new com.pokeduelist.engine.api.GameSetup(
                new com.pokeduelist.engine.model.MatchId("m"), 1,
                new PlayerSetup(ASH, sixty), new PlayerSetup(ASH, sixty)));
    }

    private static GameState copy(GameState state) {
        return new GameState(state.matchId(), state.version(), state.status(), state.rng(), state.first(),
                state.second(), state.turn(), state.stadium(), state.pending(), state.setup(), state.suddenDeathRound(),
                state.result(),
                state.nextEventSeq());
    }
}
