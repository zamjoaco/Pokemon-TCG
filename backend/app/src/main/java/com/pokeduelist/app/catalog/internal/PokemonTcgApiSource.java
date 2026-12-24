package com.pokeduelist.app.catalog.internal;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.util.StringUtils;
import tools.jackson.databind.JsonNode;

/** The pokemontcg.io API v2. */
final class PokemonTcgApiSource implements CardSource {
    private static final int PAGE_SIZE = 250;

    private final CatalogHttpClient http;
    private final String baseUrl;
    private final Map<String, String> headers;

    PokemonTcgApiSource(CatalogHttpClient http, String baseUrl, String apiKey) {
        this.http = http;
        this.baseUrl = baseUrl;
        this.headers = StringUtils.hasText(apiKey) ? Map.of("X-Api-Key", apiKey) : Map.of();
    }

    @Override
    public String name() {
        return "pokemontcg.io API";
    }

    @Override
    public SetData fetch(String setId) {
        JsonNode set = http.getJson(baseUrl + "/sets/" + setId, headers).path("data");
        if (!set.isObject()) throw new IllegalStateException("The API returned no data for set " + setId);
        return new SetData(set, fetchCards(setId));
    }

    private List<JsonNode> fetchCards(String setId) {
        List<JsonNode> cards = new ArrayList<>();
        int totalCount;
        int page = 1;
        do {
            JsonNode body = http.getJson(baseUrl + "/cards?q=set.id:" + setId
                    + "&pageSize=" + PAGE_SIZE + "&page=" + page++, headers);
            List<JsonNode> data = body.path("data").valueStream().toList();
            totalCount = body.path("totalCount").asInt();
            if (data.isEmpty()) {
                throw new IllegalStateException("The API returned " + cards.size() + " of " + totalCount
                        + " cards for set " + setId);
            }
            cards.addAll(data);
        } while (cards.size() < totalCount);
        return cards;
    }
}
