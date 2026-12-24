package com.pokeduelist.engine.api;

import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.model.GameState;
import java.util.List;

public record Accepted(GameState state, List<GameEvent> events) implements Result {

    public Accepted {
        events = List.copyOf(events);
    }
}
