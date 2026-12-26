package com.pokeduelist.app.game;

import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.PlayerId;

/**
 * Application event, one per player after every change (Observer). Send {@code update} to {@code player} only.
 *
 * <p>It is published while the match is locked, so a synchronous {@code @EventListener} receives the updates of a
 * match in order. Listeners must not block.
 */
public record MatchUpdated(MatchId matchId, PlayerId player, MatchUpdate update) {
}
