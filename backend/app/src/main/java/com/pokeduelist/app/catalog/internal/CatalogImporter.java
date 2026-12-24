package com.pokeduelist.app.catalog.internal;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.client.RestClientResponseException;

/**
 * Imports a set once: cards to MongoDB, images to the S3 bucket. Every step can be repeated, so a run that stops halfway is
 * finished by the next one, which does not download the images that are already stored.
 */
final class CatalogImporter {
    private static final Logger log = LoggerFactory.getLogger(CatalogImporter.class);

    private final CardSource api;
    private final CardSource fallback;
    private final CatalogHttpClient http;
    private final CardImageStorage images;
    private final CardRepository cards;
    private final CardSetRepository sets;
    private final CatalogImportRepository imports;
    private final PokemonTcgCardMapper mapper = new PokemonTcgCardMapper();

    CatalogImporter(CardSource api, CardSource fallback, CatalogHttpClient http, CardImageStorage images,
                    CardRepository cards, CardSetRepository sets, CatalogImportRepository imports) {
        this.api = api;
        this.fallback = fallback;
        this.http = http;
        this.images = images;
        this.cards = cards;
        this.sets = sets;
        this.imports = imports;
    }

    void importSet(String setId) {
        if (imports.findById(setId).filter(done -> done.status() == CatalogImport.Status.COMPLETE).isPresent()) {
            log.info("Set {} is already imported", setId);
            return;
        }
        imports.save(CatalogImport.inProgress(setId));

        CardSource.SetData data = fetch(setId);
        List<Card> stored = storeCards(data);
        storeImages(setId, stored);

        imports.save(CatalogImport.complete(setId, stored.size()));
        log.info("Import of set {} is complete", setId);
    }

    private CardSource.SetData fetch(String setId) {
        CardSource source = api;
        CardSource.SetData data;
        try {
            data = source.fetch(setId);
        } catch (RuntimeException failure) {
            log.warn("The {} failed, using the {}: {}", api.name(), fallback.name(), reason(failure));
            source = fallback;
            data = source.fetch(setId);
        }
        log.info("Read {} cards of set {} from the {}", data.cards().size(), setId, source.name());
        return data;
    }

    /** An HTTP error carries the whole error page in its message; the status is enough for the log. */
    private static String reason(RuntimeException failure) {
        return failure instanceof RestClientResponseException response
                ? "HTTP " + response.getStatusCode() : failure.toString();
    }

    private List<Card> storeCards(CardSource.SetData data) {
        sets.save(mapper.mapSet(data.set()));
        List<Card> mapped = data.cards().stream().map(mapper::mapCard).toList();
        // Keep the image keys set by an earlier, interrupted run.
        Map<String, Card> existing = cards.findAllById(mapped.stream().map(Card::id).toList()).stream()
                .collect(Collectors.toMap(Card::id, Function.identity()));
        List<Card> stored = cards.saveAll(mapped.stream()
                .map(card -> existing.containsKey(card.id())
                        ? card.withImageKey(existing.get(card.id()).imageKey()) : card)
                .toList());
        log.info("Stored {} cards", stored.size());
        return stored;
    }

    private void storeImages(String setId, List<Card> stored) {
        images.createBucketIfMissing();
        int uploaded = 0;
        int skipped = 0;
        try {
            for (Card card : stored) {
                String imageKey = setId + "/" + card.number();
                Map<String, String> urlsByKey = Map.of(
                        imageKey + "/small.png", card.sourceImages().small(),
                        imageKey + "/large.png", card.sourceImages().large());
                for (Map.Entry<String, String> image : urlsByKey.entrySet()) {
                    if (images.exists(image.getKey())) {
                        skipped++;
                    } else {
                        images.storePng(image.getKey(), http.getPng(image.getValue()));
                        uploaded++;
                    }
                }
                cards.save(card.withImageKey(imageKey));
            }
        } finally {
            log.info("Images of set {}: {} uploaded, {} already stored", setId, uploaded, skipped);
        }
    }
}
