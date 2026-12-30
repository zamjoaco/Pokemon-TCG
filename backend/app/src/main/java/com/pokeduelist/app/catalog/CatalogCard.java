package com.pokeduelist.app.catalog;

import java.util.List;

/**
 * The public data of one card, as printed: what other modules need to read a card.
 *
 * @param hp {@code null} for cards without HP
 * @param abilities names of the abilities
 */
public record CatalogCard(
        String id,
        String name,
        Supertype supertype,
        List<String> subtypes,
        Integer hp,
        List<String> types,
        List<String> retreatCost,
        List<String> abilities,
        List<Attack> attacks,
        List<TypeValue> weaknesses,
        List<TypeValue> resistances) {

    public enum Supertype { POKEMON, TRAINER, ENERGY }

    /** @param damage as printed, for example {@code 20+}; may be empty */
    public record Attack(String name, List<String> cost, String damage, String text) {
    }

    public record TypeValue(String type, String value) {
    }
}
