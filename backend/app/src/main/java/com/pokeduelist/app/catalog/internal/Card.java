package com.pokeduelist.app.catalog.internal;

import java.util.List;
import org.bson.Document;

@org.springframework.data.mongodb.core.mapping.Document(collection = "cards")
public record Card(
        String id,
        String name,
        Supertype supertype,
        List<String> subtypes,
        Integer hp,
        List<String> types,
        String evolvesFrom,
        List<String> evolvesTo,
        List<Ability> abilities,
        List<Attack> attacks,
        List<TypeValue> weaknesses,
        List<TypeValue> resistances,
        List<String> retreatCost,
        Integer convertedRetreatCost,
        List<String> rules,
        String setId,
        String number,
        String rarity,
        String artist,
        List<Integer> nationalPokedexNumbers,
        SourceImages sourceImages,
        String imageKey,
        Document raw) {

    Card withImageKey(String newImageKey) {
        return new Card(id, name, supertype, subtypes, hp, types, evolvesFrom, evolvesTo, abilities, attacks,
                weaknesses, resistances, retreatCost, convertedRetreatCost, rules, setId, number, rarity, artist,
                nationalPokedexNumbers, sourceImages, newImageKey, raw);
    }

    public enum Supertype { POKEMON, TRAINER, ENERGY }
    public enum DamageModifier { PLUS, TIMES, MINUS }
    public record Ability(String name, String text, String type) { }
    public record Attack(String name, List<String> cost, Integer convertedEnergyCost,
                         String damage, Integer damageBase, DamageModifier damageModifier, String text) { }
    public record TypeValue(String type, String value) { }
    public record SourceImages(String small, String large) { }
}
