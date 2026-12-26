package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;
import static com.pokeduelist.engine.TestMatches.accept;
import static com.pokeduelist.engine.TestMatches.assertRejected;
import static org.junit.jupiter.api.Assertions.assertEquals;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.model.GameResult;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.WinReason;
import com.pokeduelist.engine.victory.VictoryConditionChecker;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class VictoryTest {

    private final DefaultGameEngine engine = new DefaultGameEngine(TestCards.CATALOG);
    private final VictoryConditionChecker checker = new VictoryConditionChecker();

    @Test
    void takingTheLastPrizeWins() {
        GameState state = Board.of(3, Board.active("ex-mon").energy("grass-energy").prizes(1),
                Board.active("ex-mon").damage(10).bench("fire-mon"));

        Accepted accepted = accept(engine, state, ASH, new Command.Attack(10, 0));

        assertFinished(accepted, new GameResult(Optional.of(ASH), WinReason.PRIZES));
        // Only one prize was left for the two an EX gives.
        assertEquals(1, accepted.state().first().hand().size());
    }

    @Test
    void leavingTheOpponentWithoutPokemonWins() {
        GameState state = Board.of(3, Board.active("ex-mon").energy("grass-energy"), Board.active("fire-mon"));

        Accepted accepted = accept(engine, state, ASH, new Command.Attack(10, 0));

        assertFinished(accepted, new GameResult(Optional.of(ASH), WinReason.NO_POKEMON));
    }

    @Test
    void bothPlayersMeetingAConditionIsADraw() {
        GameState lastPrizes = Board.of(3, Board.active("water-mon").prizes(0), Board.active("water-mon").prizes(0));
        PlayerState first = lastPrizes.first();
        PlayerState second = lastPrizes.second();

        assertEquals(Optional.of(new GameResult(Optional.empty(), WinReason.PRIZES)), checker.check(first, second));
        assertEquals(Optional.of(new GameResult(Optional.empty(), WinReason.NO_POKEMON)),
                checker.check(withoutPokemon(Board.of(3, Board.active("water-mon"), Board.active("water-mon")).first()),
                        withoutPokemon(Board.of(3, Board.active("water-mon"), Board.active("water-mon")).second())));
        assertEquals(Optional.of(new GameResult(Optional.empty(), WinReason.PRIZES)),
                checker.check(withoutPokemon(first),
                        Board.of(3, Board.active("water-mon"), Board.active("water-mon")).second()));
        assertEquals(Optional.of(new GameResult(Optional.of(GARY), WinReason.PRIZES)),
                checker.check(Board.of(3, Board.active("water-mon"), Board.active("water-mon")).first(), second));
        GameState running = Board.of(3, Board.active("water-mon"), Board.active("water-mon"));
        assertEquals(Optional.empty(), checker.check(running.first(), running.second()));
    }

    private void assertFinished(Accepted accepted, GameResult result) {
        GameState state = accepted.state();
        assertEquals(MatchStatus.FINISHED, state.status());
        assertEquals(Optional.of(result), state.result());
        assertEquals(List.of(), state.pending());
        GameEvent last = accepted.events().get(accepted.events().size() - 1);
        assertEquals(EventType.GAME_ENDED, last.type());
        assertEquals(Optional.empty(), last.actor());
        assertEquals(Map.of("winner", result.winner().orElseThrow(), "reason", result.reason()), last.payload());
        assertRejected(RejectionCode.GAME_FINISHED, engine, state, ASH, new Command.EndTurn(state.version()));
        assertEquals(List.of(), engine.legalActions(state, ASH));
    }

    private static PlayerState withoutPokemon(PlayerState player) {
        return player.withBoard(player.hand(), Optional.empty(), List.of());
    }
}
