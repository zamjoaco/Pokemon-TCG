package com.pokeduelist.app.catalog.internal;

import java.time.Instant;
import org.springframework.data.annotation.Id;

/** Marks how far the one-time import of a set got. Once {@code COMPLETE}, the set is never fetched again. */
@org.springframework.data.mongodb.core.mapping.Document(collection = "catalog_imports")
record CatalogImport(@Id String setId, Status status, Integer cardCount, Instant completedAt) {

    enum Status { IN_PROGRESS, COMPLETE }

    static CatalogImport inProgress(String setId) {
        return new CatalogImport(setId, Status.IN_PROGRESS, null, null);
    }

    static CatalogImport complete(String setId, int cardCount) {
        return new CatalogImport(setId, Status.COMPLETE, cardCount, Instant.now());
    }
}
