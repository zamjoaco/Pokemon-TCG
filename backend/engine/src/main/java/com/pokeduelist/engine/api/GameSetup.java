package com.pokeduelist.engine.api;

import com.pokeduelist.engine.model.MatchId;

public record GameSetup(MatchId matchId, long seed, PlayerSetup first, PlayerSetup second) {

    public GameSetup {
        if (first.id().equals(second.id())) {
            throw new IllegalArgumentException("the two players must be different");
        }
    }
}
