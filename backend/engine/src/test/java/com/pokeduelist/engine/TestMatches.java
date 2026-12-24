package com.pokeduelist.engine;

import com.pokeduelist.engine.api.Accepted;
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
        return new DefaultGameEngine(card -> true);
    }

    static Accepted started(long seed) {
        return (Accepted) engine().start(setup(seed));
    }
}
