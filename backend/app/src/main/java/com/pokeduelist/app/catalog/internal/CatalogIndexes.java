package com.pokeduelist.app.catalog.internal;

import org.springframework.beans.factory.InitializingBean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.index.Index;
import org.springframework.data.mongodb.core.index.IndexOperations;
import org.springframework.data.domain.Sort;

@Configuration(proxyBeanMethods = false)
class CatalogIndexes implements InitializingBean {
    private final MongoTemplate mongoTemplate;

    CatalogIndexes(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    @Override
    public void afterPropertiesSet() {
        IndexOperations indexes = mongoTemplate.indexOps(Card.class);
        indexes.createIndex(new Index().on("name", Sort.Direction.ASC));
        indexes.createIndex(new Index().on("supertype", Sort.Direction.ASC));
        indexes.createIndex(new Index().on("types", Sort.Direction.ASC));
        indexes.createIndex(new Index().on("subtypes", Sort.Direction.ASC));
        indexes.createIndex(new Index().on("setId", Sort.Direction.ASC)
                .on("number", Sort.Direction.ASC).unique());
    }
}
