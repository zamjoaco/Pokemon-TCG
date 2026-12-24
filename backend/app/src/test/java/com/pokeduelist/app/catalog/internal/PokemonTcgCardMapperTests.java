package com.pokeduelist.app.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.Arguments;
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
        Card.Attack timesAttack = attackWithDamage("40×");
        assertThat(timesAttack.damageBase()).isEqualTo(40);
        assertThat(timesAttack.damageModifier()).isEqualTo(Card.DamageModifier.TIMES);
        Card.Attack plainAttack = attackWithDamage("60");
        assertThat(plainAttack.damageBase()).isEqualTo(60);
        assertThat(plainAttack.damageModifier()).isNull();
    }

    @ParameterizedTest
    @MethodSource("damageCases")
    void parsesDamageForms(String rawDamage, Integer expectedBase, Card.DamageModifier expectedModifier) {
        PokemonTcgCardMapper.Damage damage = PokemonTcgCardMapper.parseDamage(rawDamage);
        if (expectedBase == null) {
            assertThat(damage).isNull();
        } else {
            assertThat(damage).isNotNull();
            assertThat(damage.base()).isEqualTo(expectedBase);
            assertThat(damage.modifier()).isEqualTo(expectedModifier);
        }
    }

    static Stream<Arguments> damageCases() {
        return Stream.of(
                Arguments.of("", null, null),
                Arguments.of(null, null, null),
                Arguments.of("60", 60, null),
                Arguments.of("20+", 20, Card.DamageModifier.PLUS),
                Arguments.of("40×", 40, Card.DamageModifier.TIMES),
                Arguments.of("30-", 30, Card.DamageModifier.MINUS),
                Arguments.of("?", null, null));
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

    private static Card.Attack attackWithDamage(String damage) {
        return allAttacks().stream().filter(attack -> damage.equals(attack.damage())).findFirst().orElseThrow();
    }
}
