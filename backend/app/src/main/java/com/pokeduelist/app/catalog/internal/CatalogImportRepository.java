package com.pokeduelist.app.catalog.internal;

import org.springframework.data.mongodb.repository.MongoRepository;

interface CatalogImportRepository extends MongoRepository<CatalogImport, String> { }
