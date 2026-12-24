package com.pokeduelist.app.catalog.internal;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import org.bson.Document;
import tools.jackson.databind.JsonNode;

final class PokemonTcgCardMapper {
    private static final DateTimeFormatter RELEASE_DATE = DateTimeFormatter.ofPattern("yyyy/MM/dd");

    Card mapCard(JsonNode json) {
        JsonNode set = json.path("set");
        JsonNode images = json.path("images");
        return new Card(text(json, "id"), text(json, "name"), supertype(text(json, "supertype")),
                strings(json.path("subtypes")), integer(json.path("hp")), strings(json.path("types")),
                text(json, "evolvesFrom"), strings(json.path("evolvesTo")), abilities(json.path("abilities")),
                attacks(json.path("attacks")), typeValues(json.path("weaknesses")),
                typeValues(json.path("resistances")), strings(json.path("retreatCost")),
                integer(json.path("convertedRetreatCost")), strings(json.path("rules")),
                text(set, "id"), text(json, "number"), text(json, "rarity"), text(json, "artist"),
                integers(json.path("nationalPokedexNumbers")),
                new Card.SourceImages(text(images, "small"), text(images, "large")), null,
                Document.parse(json.toString()));
    }

    CardSet mapSet(JsonNode json) {
        JsonNode set = json.has("set") ? json.path("set") : json;
        String releaseDate = text(set, "releaseDate");
        return new CardSet(text(set, "id"), text(set, "name"), text(set, "series"),
                integer(set.path("printedTotal")), integer(set.path("total")),
                releaseDate == null ? null : LocalDate.parse(releaseDate, RELEASE_DATE), text(set, "ptcgoCode"));
    }

    private static Card.Supertype supertype(String value) {
        if (value == null) return null;
        return switch (value.toLowerCase()) {
            case "pokémon", "pokemon" -> Card.Supertype.POKEMON;
            case "trainer" -> Card.Supertype.TRAINER;
            case "energy" -> Card.Supertype.ENERGY;
            default -> throw new IllegalArgumentException("Unsupported card supertype: " + value);
        };
    }

    private static List<Card.Ability> abilities(JsonNode node) {
        List<Card.Ability> values = new ArrayList<>();
        if (node.isArray()) node.forEach(item -> values.add(new Card.Ability(text(item, "name"), text(item, "text"), text(item, "type"))));
        return values;
    }

    private static List<Card.Attack> attacks(JsonNode node) {
        List<Card.Attack> values = new ArrayList<>();
        if (node.isArray()) node.forEach(item -> {
            String damage = text(item, "damage");
            Damage parsed = parseDamage(damage);
            values.add(new Card.Attack(text(item, "name"), strings(item.path("cost")),
                    integer(item.path("convertedEnergyCost")), damage,
                    parsed == null ? null : parsed.base(), parsed == null ? null : parsed.modifier(), text(item, "text")));
        });
        return values;
    }

    private static Damage parseDamage(String value) {
        if (value == null || value.isBlank()) return null;
        String amount = value;
        Card.DamageModifier modifier = null;
        char last = value.charAt(value.length() - 1);
        if (last == '+') { modifier = Card.DamageModifier.PLUS; amount = value.substring(0, value.length() - 1); }
        else if (last == '×' || last == 'x' || last == 'X') { modifier = Card.DamageModifier.TIMES; amount = value.substring(0, value.length() - 1); }
        else if (last == '-') { modifier = Card.DamageModifier.MINUS; amount = value.substring(0, value.length() - 1); }
        try { return new Damage(Integer.valueOf(amount), modifier); }
        catch (NumberFormatException ignored) { return null; }
    }

    private static List<Card.TypeValue> typeValues(JsonNode node) {
        List<Card.TypeValue> values = new ArrayList<>();
        if (node.isArray()) node.forEach(item -> values.add(new Card.TypeValue(text(item, "type"), text(item, "value"))));
        return values;
    }

    private static List<String> strings(JsonNode node) {
        List<String> values = new ArrayList<>();
        if (node.isArray()) node.forEach(item -> values.add(item.asString()));
        return values;
    }

    private static List<Integer> integers(JsonNode node) {
        List<Integer> values = new ArrayList<>();
        if (node.isArray()) node.forEach(item -> values.add(item.asInt()));
        return values;
    }

    private static Integer integer(JsonNode node) {
        if (node == null || node.isMissingNode() || node.isNull() || node.asString().isBlank()) return null;
        try { return Integer.valueOf(node.asString()); }
        catch (NumberFormatException exception) { return null; }
    }

    private static String text(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isMissingNode() || value.isNull() ? null : value.asString();
    }

    private record Damage(Integer base, Card.DamageModifier modifier) { }
}
