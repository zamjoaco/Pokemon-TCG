package com.pokeduelist.engine;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.api.GameSetup;
import com.pokeduelist.engine.api.PlayerSetup;
import com.pokeduelist.engine.model.CardId;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.PlayerId;
import java.util.List;
import java.util.stream.IntStream;

final class TestMatches {

    static final PlayerId ASH = new PlayerId("ash");
    static final PlayerId GARY = new PlayerId("gary");

    private TestMatches() {
    }

    static List<CardId> deck(String prefix) {
        return IntStream.rangeClosed(1, 60).mapToObj(i -> new CardId(prefix + "-" + i)).toList();
    }

    static GameSetup setup(long seed) {
        return new GameSetup(new MatchId("m-1"), seed,
                new PlayerSetup(ASH, deck("a")), new PlayerSetup(GARY, deck("g")));
    }

    /** Every card is a Basic Pokemon, so no hand needs a mulligan. */
    static DefaultGameEngine engine() {
        return new DefaultGameEngine(TestCards.basicsWhere(card -> true));
    }

    static Accepted started(long seed) {
        return (Accepted) engine().start(setup(seed));
    }

    static Accepted accept(DefaultGameEngine engine, GameState state, PlayerId by, Command command) {
        var accepted = assertInstanceOf(Accepted.class, engine.apply(state, by, command));
        GameStateInvariants.check(accepted.state());
        assertEquals(state.version() + 1, accepted.state().version());
        return accepted;
    }

    static void assertRejected(RejectionCode code, DefaultGameEngine engine, GameState state, PlayerId by,
            Command command) {
        assertEquals(code, assertInstanceOf(Rejected.class, engine.apply(state, by, command)).code());
    }

    /** The first card of the hand as Active and the next ones as Bench. Every card must be a Basic. */
    static Command.ChooseOpening opening(PlayerState player, int benched) {
        List<InstanceId> hand = player.hand().stream().map(CardInstance::instanceId).toList();
        return new Command.ChooseOpening(hand.get(0), hand.subList(1, 1 + benched));
    }

    /** A match on its first turn, with only an Active on each side. */
    static GameState active(DefaultGameEngine engine, long seed) {
        GameState state = started(seed).state();
        state = accept(engine, state, ASH, opening(state.first(), 0)).state();
        return accept(engine, state, GARY, opening(state.second(), 0)).state();
    }
}
