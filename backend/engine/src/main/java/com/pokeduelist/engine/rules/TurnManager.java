package com.pokeduelist.engine.rules;

import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.TurnFlags;
import com.pokeduelist.engine.model.TurnPhase;
import com.pokeduelist.engine.model.TurnState;
import java.util.Map;

/** Moves the match from turn to turn (RF-01b). The phases that wait for no command are resolved here. */
public final class TurnManager {

    /** Starts turn {@code number} of {@code player} and leaves it waiting in the main phase. */
    public void startTurn(Draft draft, PlayerId player, int number) {
        draft.turn(new TurnState(number, player, TurnPhase.MAIN, TurnFlags.NONE));
        draft.emit(player, EventType.TURN_STARTED, Map.of());
        draft.emit(player, EventType.PHASE_CHANGED, Map.of("phase", TurnPhase.MAIN));
    }
}
