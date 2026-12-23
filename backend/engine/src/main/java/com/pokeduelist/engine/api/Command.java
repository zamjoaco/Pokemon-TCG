package com.pokeduelist.engine.api;

/** A player action. Who sends it is passed separately to {@link GameEngine#apply}. */
public sealed interface Command {

    /** Forfeits the match. It carries no expected version: it cannot be applied twice. */
    record Concede() implements Command {
    }
}
