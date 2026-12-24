package com.pokeduelist.engine.model;

import com.pokeduelist.engine.random.RngState;
import java.util.Optional;

/**
 * Complete match state. It never leaves the backend: clients receive a {@code PlayerView}.
 *
 * @param turn empty until the match becomes active
 * @param nextEventSeq sequence number of the next event to be emitted
 */
public record GameState(
        MatchId matchId,
        long version,
        MatchStatus status,
        RngState rng,
        PlayerState first,
        PlayerState second,
        Optional<TurnState> turn,
        Optional<StadiumInPlay> stadium,
        int suddenDeathRound,
        Optional<GameResult> result,
        long nextEventSeq) {

    public GameState {
        if ((status == MatchStatus.FINISHED) != result.isPresent()) {
            throw new IllegalArgumentException("a result exists only in a finished match");
        }
    }
}
