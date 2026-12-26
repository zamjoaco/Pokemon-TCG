package com.pokeduelist.engine.view;

import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.RejectionCode;
import java.util.Collections;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;

/**
 * An action the player may see. When it is not blocked, its command is ready to be sent.
 *
 * @param blockedBy the code {@code apply} would reject the command with; empty if the action is available
 * @param details the rejection details, empty if the action is available
 */
public record ActionOption(Command command, Optional<RejectionCode> blockedBy, Map<String, Object> details) {

    public ActionOption {
        details = Collections.unmodifiableMap(new TreeMap<>(details));
    }

    /** An available action. */
    public ActionOption(Command command) {
        this(command, Optional.empty(), Map.of());
    }
}
