package com.pokeduelist.engine.rules;

import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.TurnFlags;
import com.pokeduelist.engine.model.TurnPhase;
import com.pokeduelist.engine.model.TurnState;
import com.pokeduelist.engine.model.WinReason;
import java.util.Map;
import java.util.Optional;

/** Moves the match from turn to turn (RF-01b). The phases that wait for no command are resolved here. */
public final class TurnManager {

    /**
     * Starts turn {@code number} of {@code player}: draws and leaves it waiting in the main phase. The player who
     * starts the match does not draw on turn 1, and one who cannot draw loses (RF-01f).
     */
    public void startTurn(Draft draft, PlayerId player, int number) {
        draft.turn(new TurnState(number, player, TurnPhase.DRAW, TurnFlags.NONE));
        draft.emit(player, EventType.TURN_STARTED, Map.of());
        if (number > 1) {
            if (draft.player(player).deck().isEmpty()) {
                draft.finish(Optional.of(draft.opponent(player).id()), WinReason.DECK_OUT, Optional.empty());
                return;
            }
            draft.draw(player, 1);
        }
        draft.turn(new TurnState(number, player, TurnPhase.MAIN, TurnFlags.NONE));
        draft.emit(player, EventType.PHASE_CHANGED, Map.of("phase", TurnPhase.MAIN));
    }

    /** Ends the current turn and starts the opponent's. */
    public void endTurn(Draft draft) {
        TurnState turn = draft.turn().orElseThrow();
        draft.emit(turn.current(), EventType.TURN_ENDED, Map.of());
        startTurn(draft, draft.opponent(turn.current()).id(), turn.number() + 1);
    }
}
