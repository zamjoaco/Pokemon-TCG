package com.pokeduelist.engine.model;

/** Data of the match preparation: how many mulligans each player took. */
public record SetupState(int firstMulligans, int secondMulligans) {
}
