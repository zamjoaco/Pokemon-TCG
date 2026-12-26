package com.pokeduelist.engine.attack;

import com.pokeduelist.engine.card.EnergyType;
import com.pokeduelist.engine.card.PokemonCard;
import java.util.Collections;
import java.util.List;
import java.util.OptionalInt;

/**
 * Damage against the opponent's Active Pokemon, in the order of RF-01c: base, weakness (x2), resistance (-20), never
 * below 0. Modifiers from cards do not exist yet.
 */
public final class DamageCalculator {

    private static final int RESISTANCE = 20;

    /**
     * @param afterWeakness damage after applying weakness, empty if it did not apply
     * @param afterResistance damage after applying resistance, empty if it did not apply
     */
    public record Damage(int base, OptionalInt afterWeakness, OptionalInt afterResistance, int total) {

        /** One damage counter per 10 damage. */
        public int counters() {
            return total / 10;
        }
    }

    public Damage calculate(int base, List<EnergyType> attackerTypes, PokemonCard defender) {
        int total = base;
        OptionalInt weakness = OptionalInt.empty();
        OptionalInt resistance = OptionalInt.empty();
        if (total > 0 && !Collections.disjoint(attackerTypes, defender.weaknesses())) {
            total *= 2;
            weakness = OptionalInt.of(total);
        }
        if (total > 0 && !Collections.disjoint(attackerTypes, defender.resistances())) {
            total = Math.max(0, total - RESISTANCE);
            resistance = OptionalInt.of(total);
        }
        return new Damage(base, weakness, resistance, total);
    }
}
