package com.pokeduelist.app.catalog.internal;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * @param apiBaseUrl      pokemontcg.io API v2, the main source
 * @param apiKey          optional API key; blank means anonymous requests
 * @param fallbackBaseUrl root of the public card data repository, used when the API keeps failing
 * @param requestTimeout  time limit of one HTTP request
 * @param retryDelay      wait before the first retry; it doubles on each following one
 */
@ConfigurationProperties("catalog.import")
record CatalogImportProperties(String apiBaseUrl, String apiKey, String fallbackBaseUrl,
                               Duration requestTimeout, Duration retryDelay) { }
