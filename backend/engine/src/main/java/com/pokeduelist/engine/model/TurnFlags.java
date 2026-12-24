package com.pokeduelist.engine.model;

/** Once-per-turn limits (RF-05a). Reset at the start of every turn. */
public record TurnFlags(boolean energyAttached, boolean supporterPlayed, boolean stadiumPlayed, boolean retreated) {

    public static final TurnFlags NONE = new TurnFlags(false, false, false, false);
}
