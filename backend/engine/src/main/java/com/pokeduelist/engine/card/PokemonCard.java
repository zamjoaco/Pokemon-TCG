package com.pokeduelist.engine.card;

import java.util.List;

/**
 * @param basic a Basic Pokemon, EX included
 * @param ex gives two prizes when knocked out (RF-01d)
 * @param types checked against the defender's weaknesses and resistances when it attacks
 * @param weaknesses types that deal double damage to this Pokemon
 * @param resistances types that deal 20 less damage to this Pokemon
 */
public record PokemonCard(
        String name,
        boolean basic,
        boolean ex,
        int hp,
        List<EnergyType> types,
        List<Attack> attacks,
        List<EnergyType> weaknesses,
        List<EnergyType> resistances) implements CardDefinition {

    public PokemonCard {
        types = List.copyOf(types);
        attacks = List.copyOf(attacks);
        weaknesses = List.copyOf(weaknesses);
        resistances = List.copyOf(resistances);
        if (hp <= 0) {
            throw new IllegalArgumentException("a Pokemon needs HP: " + name);
        }
    }
}
