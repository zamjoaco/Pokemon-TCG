package com.pokeduelist.app.game.internal;

import static com.pokeduelist.engine.card.EnergyType.COLORLESS;
import static com.pokeduelist.engine.card.EnergyType.FIRE;
import static com.pokeduelist.engine.card.EnergyType.GRASS;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.pokeduelist.app.TestcontainersConfiguration;
import com.pokeduelist.app.catalog.CardLookup;
import com.pokeduelist.app.catalog.CatalogCard;
import com.pokeduelist.app.catalog.internal.XySampleCards;
import com.pokeduelist.engine.card.Attack;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.card.EnergyCard;
import com.pokeduelist.engine.card.PokemonCard;
import com.pokeduelist.engine.model.CardId;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.MongoTemplate;

@SpringBootTest
@Import(TestcontainersConfiguration.class)
class CatalogCardsTests {

    @Autowired
    private CatalogCards catalogCards;

    @Autowired
    private MongoTemplate mongo;

    @BeforeEach
    void importSample() {
        XySampleCards.save(mongo);
    }

    @Test
    void buildsEnergiesFromTheSample() {
        CardCatalog catalog = load("xy1-132", "xy1-132", "xy1-130");

        assertThat(catalog.card(new CardId("xy1-132")))
                .isEqualTo(new EnergyCard("Grass Energy", List.of(GRASS)));
        assertThat(catalog.card(new CardId("xy1-130")))
                .isEqualTo(new EnergyCard("Double Colorless Energy", List.of(COLORLESS, COLORLESS)));
        assertThatThrownBy(() -> catalog.card(new CardId("xy1-1"))).hasMessageContaining("not loaded");
    }

    @Test
    void buildsAPokemonWithItsPrintedValues() {
        XySampleCards.saveWithoutCardText(mongo, "xy1-1", "test-venusaur");

        CardCatalog catalog = load("test-venusaur");

        assertThat(catalog.card(new CardId("test-venusaur"))).isEqualTo(new PokemonCard("Venusaur-EX", true, true,
                180, List.of(GRASS),
                List.of(new Attack("Poison Powder", List.of(GRASS, COLORLESS, COLORLESS), 60),
                        new Attack("Jungle Hammer", List.of(GRASS, GRASS, COLORLESS, COLORLESS), 90)),
                List.of(FIRE), List.of()));
        assertThat(catalog.isBasicPokemon(new CardId("test-venusaur"))).isTrue();
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "xy1-42 | Pikachu | has card text",
        "xy1-1 | Venusaur-EX | has card text",
        "xy1-55 | Trevenant | abilities are not supported",
        "xy1-115 | Cassius | Trainers cannot be played yet"
    })
    void refusesCardsItWouldHaveToSimplify(String id, String name, String problem) {
        assertThatThrownBy(() -> load(id))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining(id)
                .hasMessageContaining(name)
                .hasMessageContaining(problem);
    }

    @Test
    void refusesCardsThatAreNotInTheCatalog() {
        assertThatThrownBy(() -> load("xy1-132", "xy1-999"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage("Cards missing from the catalog: [xy1-999]");
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "20+ | ×2 | -20 | unsupported damage 20+",
        "40× | ×2 | -20 | unsupported damage 40×",
        "30 | +10 | -20 | value +10",
        "30 | ×2 | -30 | value -30"
    })
    void refusesDamageAndModifiersTheEngineCannotApply(String damage, String weakness, String resistance,
            String problem) {
        var card = new CatalogCard("x-1", "Testmon", CatalogCard.Supertype.POKEMON, List.of("Basic"), 60,
                List.of("Grass"), List.of(), List.of(), List.of(new CatalogCard.Attack("Hit", List.of("Grass"), damage, null)),
                List.of(new CatalogCard.TypeValue("Fire", weakness)),
                List.of(new CatalogCard.TypeValue("Water", resistance)));
        CardLookup lookup = ids -> List.of(card);

        assertThatThrownBy(() -> new CatalogCards(lookup).load(List.of(new CardId("x-1"))))
                .hasMessageContaining(problem);
    }

    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
        "Stage 1 |",
        "Stage 2 |",
        "MEGA | EX"
    })
    void refusesEvolutions(String subtype, String other) {
        var subtypes = other == null ? List.of(subtype) : List.of(subtype, other);
        var card = new CatalogCard("x-2", "Testmon", CatalogCard.Supertype.POKEMON, subtypes, 90,
                List.of("Grass"), List.of(), List.of(), List.of(), List.of(), List.of());
        CardLookup lookup = ids -> List.of(card);

        assertThatThrownBy(() -> new CatalogCards(lookup).load(List.of(new CardId("x-2"))))
                .hasMessageContaining("evolutions cannot be played yet");
    }

    @Test
    void refusesUnknownSpecialEnergies() {
        var rainbow = new CatalogCard("xy1-131", "Rainbow Energy", CatalogCard.Supertype.ENERGY, List.of("Special"),
                null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of());
        CardLookup lookup = ids -> List.of(rainbow);

        assertThatThrownBy(() -> new CatalogCards(lookup).load(List.of(new CardId("xy1-131"))))
                .hasMessageContaining("special Energy is not supported");
    }

    private CardCatalog load(String... ids) {
        return catalogCards.load(List.of(ids).stream().map(CardId::new).toList());
    }
}
