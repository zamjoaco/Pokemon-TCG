package com.pokeduelist.app.catalog.internal;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.core.convert.MongoCustomConversions;

/**
 * Stores {@code java.time} values with the MongoDB driver's own codecs, which use UTC. Spring Data's default
 * converters use the JVM time zone, so a {@code LocalDate} written in one zone could be read back a day off.
 */
@Configuration(proxyBeanMethods = false)
class CatalogMongoConfiguration {

    @Bean
    MongoCustomConversions mongoCustomConversions() {
        return MongoCustomConversions.create(MongoCustomConversions.MongoConverterConfigurationAdapter::useNativeDriverJavaTimeCodecs);
    }
}
