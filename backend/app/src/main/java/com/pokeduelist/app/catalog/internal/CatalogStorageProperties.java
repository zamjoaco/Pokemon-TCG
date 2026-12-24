package com.pokeduelist.app.catalog.internal;

import java.net.URI;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Connection to any server that speaks the S3 API. */
@ConfigurationProperties("catalog.storage")
record CatalogStorageProperties(URI endpoint, String region, boolean pathStyleAccess,
                              String accessKey, String secretKey, String bucket) { }
