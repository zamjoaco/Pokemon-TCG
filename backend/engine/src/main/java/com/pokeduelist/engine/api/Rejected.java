package com.pokeduelist.engine.api;

import java.util.Collections;
import java.util.Map;
import java.util.TreeMap;

/** A rejected call changes no state and emits no events. */
public record Rejected(RejectionCode code, Map<String, Object> details) implements Result {

    public Rejected {
        details = Collections.unmodifiableMap(new TreeMap<>(details));
    }
}
