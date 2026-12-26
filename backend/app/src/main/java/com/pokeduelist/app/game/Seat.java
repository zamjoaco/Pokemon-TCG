package com.pokeduelist.app.game;

import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.PlayerId;

/** Who a secret key stands for. */
public record Seat(MatchId matchId, PlayerId playerId) {
}
