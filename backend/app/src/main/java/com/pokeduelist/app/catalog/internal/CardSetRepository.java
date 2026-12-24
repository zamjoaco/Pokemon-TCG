package com.pokeduelist.app.catalog.internal;

import org.springframework.data.mongodb.repository.MongoRepository;

interface CardSetRepository extends MongoRepository<CardSet, String> { }
