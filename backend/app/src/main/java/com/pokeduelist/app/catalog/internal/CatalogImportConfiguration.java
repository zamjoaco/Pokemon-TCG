package com.pokeduelist.app.catalog.internal;

import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.databind.json.JsonMapper;

/** Runs the one-time import of the only playable set at startup. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnBooleanProperty(name = "catalog.import.enabled", matchIfMissing = true)
@org.springframework.boot.context.properties.EnableConfigurationProperties(CatalogImportProperties.class)
class CatalogImportConfiguration {
    static final String SET_ID = "xy1";

    @Bean
    CatalogImporter catalogImporter(CatalogImportProperties properties, CardImageStorage images,
                                    JsonMapper jsonMapper, CardRepository cards, CardSetRepository sets,
                                    CatalogImportRepository imports) {
        CatalogHttpClient http = new CatalogHttpClient(jsonMapper, properties.requestTimeout(), properties.retryDelay());
        return new CatalogImporter(
                new PokemonTcgApiSource(http, properties.apiBaseUrl(), properties.apiKey()),
                new CardDataRepositorySource(http, properties.fallbackBaseUrl()),
                http, images, cards, sets, imports);
    }

    @Bean
    ApplicationRunner catalogImportRunner(CatalogImporter importer) {
        return arguments -> {
            try {
                importer.importSet(SET_ID);
            } catch (RuntimeException failure) {
                // The rest of the application works without the catalog, and the next start resumes the import.
                LoggerFactory.getLogger(CatalogImporter.class)
                        .error("Import of set {} stopped; the next start will resume it", SET_ID, failure);
            }
        };
    }
}
