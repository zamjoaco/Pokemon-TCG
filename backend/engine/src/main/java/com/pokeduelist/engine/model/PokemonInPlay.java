package com.pokeduelist.engine.model;

import java.util.List;
import java.util.Optional;

/**
 * @param stack the Basic at the bottom (first), the current evolution on top (last)
 * @param damageCounters one counter per 10 damage (RF-01c)
 */
public record PokemonInPlay(
        List<CardInstance> stack,
        int damageCounters,
        List<CardInstance> energy,
        Optional<CardInstance> tool,
        SpecialConditions conditions,
        int enteredPlayOnTurn,
        int lastEvolvedOnTurn) {

    public PokemonInPlay {
        stack = List.copyOf(stack);
        energy = List.copyOf(energy);
        if (stack.isEmpty()) {
            throw new IllegalArgumentException("a Pokemon in play needs at least one card");
        }
        if (damageCounters < 0) {
            throw new IllegalArgumentException("damage counters cannot be negative");
        }
    }
}
