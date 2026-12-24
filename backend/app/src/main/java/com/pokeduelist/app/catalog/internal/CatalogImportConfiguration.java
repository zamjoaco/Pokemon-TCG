package com.pokeduelist.app.catalog.internal;

import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import tools.jackson.databind.json.JsonMapper;

/** Runs the one-time import of the only playable set at startup. */
@Configuration(proxyBeanMethods = false)
@ConditionalOnBooleanProperty(name = "catalog.import.enabled", matchIfMissing = true)
@EnableConfigurationProperties({CatalogImportProperties.class, CatalogStorageProperties.class})
class CatalogImportConfiguration {
    static final String SET_ID = "xy1";

    @Bean
    S3Client s3Client(CatalogStorageProperties properties) {
        return S3Client.builder()
                .endpointOverride(properties.endpoint())
                .region(Region.of(properties.region()))
                .forcePathStyle(properties.pathStyleAccess())
                // Garage rejects the signature of chunked uploads. Images are small, so each one is signed whole.
                .serviceConfiguration(configuration -> configuration.chunkedEncodingEnabled(false))
                .credentialsProvider(StaticCredentialsProvider.create(
                        AwsBasicCredentials.create(properties.accessKey(), properties.secretKey())))
                .httpClientBuilder(UrlConnectionHttpClient.builder())
                .build();
    }

    @Bean
    CatalogImporter catalogImporter(CatalogImportProperties properties, CatalogStorageProperties storage, S3Client s3,
                                    JsonMapper jsonMapper, CardRepository cards, CardSetRepository sets,
                                    CatalogImportRepository imports) {
        CatalogHttpClient http = new CatalogHttpClient(jsonMapper, properties.requestTimeout(), properties.retryDelay());
        return new CatalogImporter(
                new PokemonTcgApiSource(http, properties.apiBaseUrl(), properties.apiKey()),
                new CardDataRepositorySource(http, properties.fallbackBaseUrl()),
                http, new CardImageStorage(s3, storage.bucket()), cards, sets, imports);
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
