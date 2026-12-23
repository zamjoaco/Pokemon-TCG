package com.pokeduelist.engine.event;

import com.pokeduelist.engine.model.PlayerId;
import java.util.Collections;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

/**
 * @param turn 0 during setup
 * @param actor empty for system events; the owner for the {@code OWNER_*} visibilities
 * @param payload values must be immutable; keys are sorted so that serialization is stable
 */
public record GameEvent(
        long seq,
        int turn,
        Optional<PlayerId> actor,
        EventType type,
        Visibility visibility,
        Map<String, Object> payload) {

    public GameEvent {
        payload = Collections.unmodifiableMap(new TreeMap<>(payload));
    }
}
