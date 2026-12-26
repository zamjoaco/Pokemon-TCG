package com.pokeduelist.engine.card;

import java.util.List;

/**
 * A damage-only attack: card text is not applied yet.
 *
 * @param cost one entry per Energy required; {@code COLORLESS} is paid with any type
 * @param damage printed base damage, 0 if the attack does none
 */
public record Attack(String name, List<EnergyType> cost, int damage) {

    public Attack {
        cost = List.copyOf(cost);
    }
}
