package com.pokeduelist.app.game;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.Map;

/** The {@code ERROR} message of the match contract. */
public record ErrorMessage(GameErrorCode code, Map<String, Object> details) {

    @JsonProperty
    public String type() {
        return "ERROR";
    }
}
