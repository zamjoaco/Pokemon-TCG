package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;
import static com.pokeduelist.engine.TestMatches.accept;
import static com.pokeduelist.engine.TestMatches.assertRejected;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameResult;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.TurnFlags;
import com.pokeduelist.engine.model.TurnPhase;
import com.pokeduelist.engine.model.TurnState;
import com.pokeduelist.engine.model.WinReason;
import com.pokeduelist.engine.view.ActionOption;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class TurnTest {

    private final DefaultGameEngine engine = TestMatches.engine();
    private final GameState turnOne = TestMatches.active(engine, 42);
    private final PlayerId starter = turnOne.turn().orElseThrow().current();
    private final PlayerId other = starter.equals(ASH) ? GARY : ASH;

    @Test
    void theStarterDoesNotDrawOnTheFirstTurn() {
        assertEquals(6, player(turnOne, starter).hand().size());
        assertEquals(47, player(turnOne, starter).deck().size());
    }

    @Test
    void endingTheTurnMakesTheOpponentDraw() {
        Accepted accepted = accept(engine, turnOne, starter, new Command.EndTurn(turnOne.version()));

        GameState state = accepted.state();
        assertEquals(new TurnState(2, other, TurnPhase.MAIN, TurnFlags.NONE), state.turn().orElseThrow());
        assertEquals(List.of(EventType.TURN_ENDED, EventType.TURN_STARTED, EventType.CARDS_DRAWN,
                EventType.PHASE_CHANGED), accepted.events().stream().map(GameEvent::type).toList());
        assertEquals(player(turnOne, other).deck().get(0), player(state, other).hand().get(6));
        assertEquals(Map.of("count", 1), accepted.events().get(2).visibleTo(starter).orElseThrow().payload());
        assertEquals(List.of(1, 2, 2, 2), accepted.events().stream().map(GameEvent::turn).toList());
    }

    @Test
    void onlyTheCurrentPlayerEndsTheTurnWithTheCurrentVersion() {
        assertRejected(RejectionCode.NOT_YOUR_TURN, engine, turnOne, other, new Command.EndTurn(turnOne.version()));
        assertRejected(RejectionCode.STALE_VERSION, engine, turnOne, starter,
                new Command.EndTurn(turnOne.version() - 1));
        GameState setup = TestMatches.started(42).state();
        assertRejected(RejectionCode.WRONG_PHASE, engine, setup, ASH, new Command.EndTurn(0));
    }

    @Test
    void onlyTheCurrentPlayerIsOfferedTurnActions() {
        List<ActionOption> offered = engine.legalActions(turnOne, starter);
        assertEquals(new Command.EndTurn(turnOne.version()), offered.get(offered.size() - 2).command());
        assertEquals(List.of(new ActionOption(new Command.Concede())), engine.legalActions(turnOne, other));
    }

    @Test
    void anEmptyDeckAtDrawTimeLoses() {
        GameState state = turnOne;
        while (state.status() == MatchStatus.ACTIVE) {
            state = accept(engine, state, state.turn().orElseThrow().current(),
                    new Command.EndTurn(state.version())).state();
        }

        // Both decks hold 47 cards; the second player draws first and runs out first at their 48th draw.
        assertEquals(Optional.of(new GameResult(Optional.of(starter), WinReason.DECK_OUT)), state.result());
        assertEquals(List.of(), player(state, other).deck());
        assertFalse(player(state, other).hand().isEmpty());
        assertEquals(List.of(), engine.legalActions(state, starter));
    }

    @Test
    void drawnCardsNeverReachTheOpponent() {
        GameState state = accept(engine, turnOne, starter, new Command.EndTurn(turnOne.version())).state();

        String seen = engine.view(state, starter).toString();

        for (CardInstance card : player(state, other).hand()) {
            assertFalse(seen.contains(card.toString()), "leaked " + card);
        }
    }

    private static PlayerState player(GameState state, PlayerId id) {
        return state.first().id().equals(id) ? state.first() : state.second();
    }
}
