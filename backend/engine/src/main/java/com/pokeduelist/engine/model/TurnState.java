package com.pokeduelist.engine.model;

/** @param number match turn counter: each player's first turn is 1 or 2 */
public record TurnState(int number, PlayerId current, TurnPhase phase, TurnFlags flags) {
}
