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
        if (visibility != Visibility.PUBLIC && actor.isEmpty()) {
            throw new IllegalArgumentException(visibility + " needs an actor");
        }
        payload = Collections.unmodifiableMap(new TreeMap<>(payload));
    }

    /**
     * The event as {@code player} may receive it (RNF-05), or empty if they must not receive it at all.
     * Under {@code OWNER_FULL_OTHERS_COUNT}, everyone but the actor gets the {@code count} payload entry only.
     */
    public Optional<GameEvent> visibleTo(PlayerId player) {
        if (visibility == Visibility.PUBLIC || actor.filter(player::equals).isPresent()) {
            return Optional.of(this);
        }
        if (visibility == Visibility.OWNER_ONLY) {
            return Optional.empty();
        }
        // An allow list: a payload entry added later stays hidden by default.
        Map<String, Object> redacted = payload.containsKey("count") ? Map.of("count", payload.get("count")) : Map.of();
        return Optional.of(new GameEvent(seq, turn, actor, type, visibility, redacted));
    }
}
