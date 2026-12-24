package com.pokeduelist.app.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.Set;
import java.util.stream.Collectors;
import com.pokeduelist.app.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.MongoTemplate;

@SpringBootTest
@Import(TestcontainersConfiguration.class)
class CatalogRepositoryTests {
    @Autowired CardRepository cardRepository;
    @Autowired CardSetRepository cardSetRepository;
    @Autowired MongoTemplate mongoTemplate;

    @Test
    void savesLoadsAndCreatesSearchIndexes() {
        Card card = new Card("xy1-test", "Testmon", Card.Supertype.POKEMON, java.util.List.of("Basic"), 50,
                java.util.List.of("Fire"), null, java.util.List.of(), java.util.List.of(), java.util.List.of(),
                java.util.List.of(), java.util.List.of(), java.util.List.of(), 0, java.util.List.of(), "xy1", "test",
                "Common", "Artist", java.util.List.of(1), new Card.SourceImages("small", "large"), null,
                new org.bson.Document("id", "xy1-test"));
        CardSet set = new CardSet("xy1", "XY", "XY", 146, 146, LocalDate.of(2014, 2, 5), "XY");
        cardRepository.save(card);
        cardSetRepository.save(set);

        assertThat(cardRepository.findById("xy1-test")).contains(card);
        assertThat(cardSetRepository.findById("xy1")).contains(set);
        Set<String> indexNames = mongoTemplate.indexOps(Card.class).getIndexInfo().stream()
                .map(info -> info.getName()).collect(Collectors.toSet());
        assertThat(indexNames).contains("name_1", "supertype_1", "types_1", "subtypes_1", "setId_1_number_1");
        assertThat(mongoTemplate.indexOps(Card.class).getIndexInfo().stream()
                .filter(info -> info.getName().equals("setId_1_number_1")).findFirst().orElseThrow().isUnique()).isTrue();
    }
}
