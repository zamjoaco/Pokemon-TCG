package com.pokeduelist.app.catalog.internal;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;

/** S3 access stays available to public image reads even when the one-time importer is disabled. */
@Configuration(proxyBeanMethods = false)
@EnableConfigurationProperties(CatalogStorageProperties.class)
class CatalogStorageConfiguration {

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
    CardImageStorage cardImageStorage(CatalogStorageProperties storage, S3Client s3) {
        return new CardImageStorage(s3, storage.bucket());
    }
}
