package com.pokeduelist.app.catalog.internal;

import java.time.LocalDate;

@org.springframework.data.mongodb.core.mapping.Document(collection = "sets")
public record CardSet(String id, String name, String series, Integer printedTotal,
                      Integer total, LocalDate releaseDate, String ptcgoCode) { }
