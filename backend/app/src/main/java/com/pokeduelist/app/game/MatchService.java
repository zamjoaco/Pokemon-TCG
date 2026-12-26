package com.pokeduelist.app.game;

import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.PlayerId;
import java.util.Optional;

/**
 * Running matches (Facade over the engine). Safe for concurrent use. The caller authenticates the player: no
 * client message says who sends it.
 */
public interface MatchService {

    /**
     * Applies a command. When accepted, one {@link MatchUpdated} per player is published before this returns.
     *
     * @return the rejection, to be sent to the sender only; empty if the command was applied
     * @throws GameException with {@link GameErrorCode#MATCH_NOT_STARTED}
     */
    Optional<RejectedMessage> submit(MatchId matchId, PlayerId player, Command command);

    /**
     * The current view and legal actions of one player, without events.
     *
     * @throws GameException with {@link GameErrorCode#MATCH_NOT_STARTED}
     */
    MatchUpdate current(MatchId matchId, PlayerId player);
}
