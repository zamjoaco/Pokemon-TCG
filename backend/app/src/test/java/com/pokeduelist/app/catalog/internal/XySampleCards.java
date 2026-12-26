package com.pokeduelist.app.catalog.internal;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.List;
import org.springframework.data.mongodb.core.MongoTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** The xy1 sample, mapped as an import would, for tests of other modules. */
public final class XySampleCards {

    private XySampleCards() {
    }

    public static void save(MongoTemplate mongo) {
        var mapper = new PokemonTcgCardMapper();
        read().forEach(json -> mongo.save(mapper.mapCard(json)));
    }

    /**
     * A copy of a sample card under another id, without attack text or damage modifiers: the sample has no such
     * Pokemon.
     */
    public static void saveWithoutCardText(MongoTemplate mongo, String sampleId, String newId) {
        ObjectNode copy = (ObjectNode) read().stream()
                .filter(json -> json.path("id").asString().equals(sampleId))
                .findFirst().orElseThrow();
        copy.put("id", newId).put("number", newId);
        copy.path("attacks").forEach(attack -> {
            ObjectNode fields = (ObjectNode) attack;
            fields.put("text", "");
            fields.put("damage", fields.path("damage").asString().replaceAll("\\D", ""));
        });
        mongo.save(new PokemonTcgCardMapper().mapCard(copy));
    }

    private static List<JsonNode> read() {
        try (InputStream stream = XySampleCards.class.getResourceAsStream("/catalog/pokemontcg-xy1-sample.json")) {
            return JsonMapper.builder().build().readTree(stream).valueStream().toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
