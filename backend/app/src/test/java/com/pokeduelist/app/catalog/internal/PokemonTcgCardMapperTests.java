package com.pokeduelist.app.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class PokemonTcgCardMapperTests {
    private static final PokemonTcgCardMapper MAPPER = new PokemonTcgCardMapper();
    private static List<JsonNode> fixtures;

    @BeforeAll
    static void loadFixtures() throws IOException {
        try (InputStream stream = PokemonTcgCardMapperTests.class.getResourceAsStream("/catalog/pokemontcg-xy1-sample.json")) {
            fixtures = JsonMapper.builder().build().readTree(stream).valueStream().toList();
        }
    }

    @Test
    void mapsAllFixtureCardsAndPreservesRawJson() {
        assertThat(fixtures).hasSize(12);
        assertThat(fixtures).allSatisfy(json -> {
            Card card = MAPPER.mapCard(json);
            assertThat(card.id()).isEqualTo(json.path("id").asString());
            assertThat(card.raw().getString("id")).isEqualTo(card.id());
        });
    }

    @Test
    void mapsPikachuAndDamageValues() {
        Card pikachu = cardNamed("Pikachu");
        assertThat(pikachu.hp()).isEqualTo(60);
        assertThat(pikachu.attacks()).extracting(Card.Attack::damageBase)
                .containsExactly(null, 20);
        assertThat(pikachu.attacks().get(0).damageModifier()).isNull();
        assertThat(pikachu.attacks().get(1).damageModifier()).isEqualTo(Card.DamageModifier.PLUS);
        assertThat(allAttacks()).anySatisfy(attack -> {
            if ("40×".equals(attack.damage())) {
                assertThat(attack.damageBase()).isEqualTo(40);
                assertThat(attack.damageModifier()).isEqualTo(Card.DamageModifier.TIMES);
            }
        });
        assertThat(allAttacks()).anySatisfy(attack -> {
            if ("60".equals(attack.damage())) {
                assertThat(attack.damageBase()).isEqualTo(60);
                assertThat(attack.damageModifier()).isNull();
            }
        });
    }

    @Test
    void mapsTrainerEnergyAndExRules() {
        assertThat(fixtures.stream().map(MAPPER::mapCard)
                .filter(card -> card.supertype() != Card.Supertype.POKEMON))
                .allSatisfy(card -> {
                    assertThat(card.hp()).isNull();
                    assertThat(card.attacks()).isEmpty();
                });
        Card ex = fixtures.stream().map(MAPPER::mapCard)
                .filter(card -> card.subtypes().contains("EX")).findFirst().orElseThrow();
        assertThat(ex.rules()).isNotEmpty();
    }

    @Test
    void mapsEmbeddedSetAndReleaseDate() {
        CardSet set = MAPPER.mapSet(fixtures.getFirst());
        assertThat(set.id()).isEqualTo("xy1");
        assertThat(set.releaseDate()).hasToString("2014-02-05");
        assertThat(set.name()).isEqualTo("XY");
    }

    private static Card cardNamed(String name) {
        return fixtures.stream().map(MAPPER::mapCard).filter(card -> card.name().equals(name)).findFirst().orElseThrow();
    }

    private static List<Card.Attack> allAttacks() {
        return fixtures.stream().map(MAPPER::mapCard).flatMap(card -> card.attacks().stream()).toList();
    }
}
