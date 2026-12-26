package com.pokeduelist.engine.attack;

/**
 * Detail of an {@code INSUFFICIENT_ENERGY} rejection.
 *
 * @param type the label of an {@code EnergyType}
 */
public record MissingEnergy(String type, int count) {
}
