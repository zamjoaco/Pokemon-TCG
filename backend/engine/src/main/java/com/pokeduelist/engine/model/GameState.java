package com.pokeduelist.engine.model;

import com.pokeduelist.engine.choice.PendingChoice;
import com.pokeduelist.engine.random.RngState;
import java.util.List;
import java.util.Optional;

/**
 * Complete match state. It never leaves the backend: clients receive a {@code PlayerView}.
 *
 * @param turn empty until the match becomes active
 * @param pending queue of choices; only the first one is open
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
        List<PendingChoice> pending,
        SetupState setup,
        int suddenDeathRound,
        Optional<GameResult> result,
        long nextEventSeq) {

    public GameState {
        pending = List.copyOf(pending);
        if ((status == MatchStatus.FINISHED) != result.isPresent()) {
            throw new IllegalArgumentException("a result exists only in a finished match");
        }
    }
}
