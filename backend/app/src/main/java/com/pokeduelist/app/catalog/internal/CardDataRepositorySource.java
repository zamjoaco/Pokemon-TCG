package com.pokeduelist.app.catalog.internal;

import java.util.List;
import java.util.Map;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** The public data repository behind pokemontcg.io, used when the API is down. */
final class CardDataRepositorySource implements CardSource {
    private final CatalogHttpClient http;
    private final String baseUrl;

    CardDataRepositorySource(CatalogHttpClient http, String baseUrl) {
        this.http = http;
        this.baseUrl = baseUrl;
    }

    @Override
    public String name() {
        return "fallback card data repository";
    }

    @Override
    public SetData fetch(String setId) {
        JsonNode set = http.getJson(baseUrl + "/sets/en.json", Map.of()).valueStream()
                .filter(candidate -> setId.equals(candidate.path("id").asString()))
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("The fallback has no set " + setId));
        List<JsonNode> cards = http.getJson(baseUrl + "/cards/en/" + setId + ".json", Map.of()).valueStream().toList();
        if (cards.isEmpty()) throw new IllegalStateException("The fallback has no cards for set " + setId);
        // Unlike the API, these cards do not say which set they belong to.
        cards.forEach(card -> ((ObjectNode) card).set("set", set));
        return new SetData(set, cards);
    }
}
