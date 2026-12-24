package com.pokeduelist.engine.model;

import java.util.ArrayList;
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

    /** The bottom card identifies the Pokemon while it stays in play. */
    public InstanceId id() {
        return stack.get(0).instanceId();
    }

    /** The card on top of the stack, whose definition applies. */
    public CardInstance card() {
        return stack.get(stack.size() - 1);
    }

    public PokemonInPlay withDamage(int counters) {
        return new PokemonInPlay(stack, counters, energy, tool, conditions, enteredPlayOnTurn, lastEvolvedOnTurn);
    }

    public PokemonInPlay withEnergy(CardInstance card) {
        List<CardInstance> attached = new ArrayList<>(energy);
        attached.add(card);
        return new PokemonInPlay(stack, damageCounters, attached, tool, conditions, enteredPlayOnTurn,
                lastEvolvedOnTurn);
    }

    /** A Pokemon just put into play from one card. */
    public static PokemonInPlay entering(CardInstance card, int turn) {
        return new PokemonInPlay(List.of(card), 0, List.of(), Optional.empty(), SpecialConditions.NONE, turn, 0);
    }
}
