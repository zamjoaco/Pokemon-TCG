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

    private static final String SAMPLE = "/catalog/pokemontcg-xy1-sample.json";

    private XySampleCards() {
    }

    public static void save(MongoTemplate mongo) {
        save(mongo, read(SAMPLE));
    }

    /** The cards of the two demo decks (TT-04-01), as the public data repository has them. */
    public static void saveDemoDeckCards(MongoTemplate mongo) {
        save(mongo, read("/catalog/pokemontcg-xy1-demo-decks.json"));
    }

    /**
     * A copy of a sample card under another id, without attack text or damage modifiers: the sample has no such
     * Pokemon.
     */
    public static void saveWithoutCardText(MongoTemplate mongo, String sampleId, String newId) {
        ObjectNode copy = (ObjectNode) read(SAMPLE).stream()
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

    private static void save(MongoTemplate mongo, List<JsonNode> cards) {
        var mapper = new PokemonTcgCardMapper();
        cards.forEach(json -> mongo.save(mapper.mapCard(json)));
    }

    private static List<JsonNode> read(String resource) {
        try (InputStream stream = XySampleCards.class.getResourceAsStream(resource)) {
            return JsonMapper.builder().build().readTree(stream).valueStream().toList();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
