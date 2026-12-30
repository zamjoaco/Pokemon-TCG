package com.pokeduelist.app.game.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.pokeduelist.app.TestcontainersConfiguration;
import com.pokeduelist.app.catalog.internal.XySampleCards;
import com.pokeduelist.app.game.DemoDecks;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.card.CardDefinition;
import com.pokeduelist.engine.card.EnergyCard;
import com.pokeduelist.engine.model.CardId;
import java.util.List;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** No {@code DemoDecks} bean of its own: what runs here is what runs in production. */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class CatalogDemoDecksTests {

    @Autowired
    private DemoDecks decks;

    @Autowired
    private MongoTemplate mongo;

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JsonMapper json;

    @BeforeEach
    void importDeckCards() {
        XySampleCards.saveDemoDeckCards(mongo);
    }

    @Test
    void bothDecksAreLegalWithTheRealCards() {
        CardCatalog catalog = decks.catalog();

        for (List<CardId> deck : List.of(decks.hostDeck(), decks.guestDeck())) {
            assertThat(deck).hasSize(60).anyMatch(catalog::isBasicPokemon);
            // The 4 copy limit goes by name and only basic Energy, which provides one, is free of it (RF-04).
            assertThat(deck.stream()
                    .map(catalog::card)
                    .filter(card -> !(card instanceof EnergyCard energy && energy.provides().size() == 1))
                    .collect(Collectors.groupingBy(CardDefinition::name, Collectors.counting())))
                    .isNotEmpty()
                    .allSatisfy((name, copies) -> assertThat(copies).isLessThanOrEqualTo(4));
        }
    }

    @Test
    void aMatchStartsWhenTheSecondPlayerJoins() throws Exception {
        MockMvc mvc = MockMvcBuilders.webAppContextSetup(context).build();
        JsonNode host = json.readTree(mvc.perform(post("/api/rooms"))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString());
        JsonNode guest = json.readTree(mvc.perform(post("/api/rooms/" + host.get("code").stringValue() + "/join"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());

        for (JsonNode player : List.of(host, guest)) {
            mvc.perform(get("/api/matches/" + player.get("matchId").stringValue())
                            .header("X-Player-Key", player.get("key").stringValue()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.view.opponent.handCount").value(7));
        }
    }
}
