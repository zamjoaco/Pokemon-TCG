package com.pokeduelist.app.catalog.internal;

import org.springframework.data.mongodb.repository.MongoRepository;

interface CardRepository extends MongoRepository<Card, String> { }
