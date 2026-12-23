package com.pokeduelist.engine;

/**
 * Placeholder for the pure Java game engine. Replaced by the real engine API in later sprints.
 */
public final class EngineInfo {

    /** Ruleset implemented by the engine. */
    public static final String RULESET = "XY1";

    private EngineInfo() {
    }

    public static String ruleset() {
        return RULESET;
    }
}
