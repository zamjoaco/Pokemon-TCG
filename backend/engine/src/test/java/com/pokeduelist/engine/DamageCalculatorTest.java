package com.pokeduelist.engine;

import static com.pokeduelist.engine.card.EnergyType.FIRE;
import static com.pokeduelist.engine.card.EnergyType.GRASS;
import static com.pokeduelist.engine.card.EnergyType.WATER;
import static org.junit.jupiter.api.Assertions.assertEquals;

import com.pokeduelist.engine.attack.DamageCalculator;
import com.pokeduelist.engine.attack.DamageCalculator.Damage;
import com.pokeduelist.engine.card.EnergyType;
import com.pokeduelist.engine.card.PokemonCard;
import java.util.List;
import java.util.OptionalInt;
import org.junit.jupiter.api.Test;

class DamageCalculatorTest {

    private final DamageCalculator calculator = new DamageCalculator();

    @Test
    void appliesWeaknessBeforeResistance() {
        Damage damage = calculator.calculate(30, List.of(FIRE), defender(List.of(FIRE), List.of(FIRE)));

        assertEquals(new Damage(30, OptionalInt.of(60), OptionalInt.of(40), 40), damage);
        assertEquals(4, damage.counters());
    }

    @Test
    void anyTypeOfADualTypeAttackerCounts() {
        assertEquals(40, calculator.calculate(20, List.of(GRASS, WATER), defender(List.of(WATER), List.of())).total());
    }

    @Test
    void neverGoesBelowZeroAndModifiesNoDamageAtZero() {
        assertEquals(0, calculator.calculate(10, List.of(FIRE), defender(List.of(), List.of(FIRE))).total());
        assertEquals(new Damage(0, OptionalInt.empty(), OptionalInt.empty(), 0),
                calculator.calculate(0, List.of(FIRE), defender(List.of(FIRE), List.of(FIRE))));
    }

    private static PokemonCard defender(List<EnergyType> weaknesses, List<EnergyType> resistances) {
        return new PokemonCard("Target", true, false, 60, List.of(), List.of(), weaknesses, resistances);
    }
}
