package com.pokeduelist.engine.victory;

import com.pokeduelist.engine.model.GameResult;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.WinReason;
import java.util.Optional;

/**
 * Victory conditions after a knockout (RF-01f). Both players meeting one at once is a draw until sudden death exists.
 * Losing for not being able to draw is decided on its own by the {@code TurnManager}.
 */
public final class VictoryConditionChecker {

    /** Only for a match whose prizes have been placed. */
    public Optional<GameResult> check(PlayerState first, PlayerState second) {
        Optional<WinReason> firstWins = winReason(first, second);
        Optional<WinReason> secondWins = winReason(second, first);
        if (firstWins.isPresent() && secondWins.isPresent()) {
            WinReason reason = firstWins.equals(secondWins) ? firstWins.get() : WinReason.PRIZES;
            return Optional.of(new GameResult(Optional.empty(), reason));
        }
        if (firstWins.isPresent()) {
            return Optional.of(new GameResult(Optional.of(first.id()), firstWins.get()));
        }
        return secondWins.map(reason -> new GameResult(Optional.of(second.id()), reason));
    }

    private static Optional<WinReason> winReason(PlayerState player, PlayerState opponent) {
        if (player.prizes().isEmpty()) {
            return Optional.of(WinReason.PRIZES);
        }
        return opponent.inPlay().isEmpty() ? Optional.of(WinReason.NO_POKEMON) : Optional.empty();
    }
}
