package com.pokeduelist.app.game;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.RejectionCode;
import java.util.Map;

/** A command the engine refused. The match did not change. */
public record RejectedMessage(RejectionCode code, Map<String, Object> details, Command command) {

    @JsonProperty
    public String type() {
        return "REJECTED";
    }
}
