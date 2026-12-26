package com.pokeduelist.app.game;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.view.ActionOption;
import com.pokeduelist.engine.view.PlayerView;
import java.util.List;

/** What one player may receive after a change. It is already filtered for that player. */
public record MatchUpdate(PlayerView view, List<ActionOption> actions, List<GameEvent> events) {

    public MatchUpdate {
        actions = List.copyOf(actions);
        events = List.copyOf(events);
    }

    @JsonProperty
    public String type() {
        return "MATCH_UPDATE";
    }
}
