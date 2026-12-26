package com.pokeduelist.app.game.internal;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.pokeduelist.app.TestcontainersConfiguration;
import com.pokeduelist.app.game.DemoDecks;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@Import({TestcontainersConfiguration.class, RoomApiTests.Decks.class})
class RoomApiTests {

    @TestConfiguration(proxyBeanMethods = false)
    static class Decks {

        @Bean
        DemoDecks demoDecks() {
            return new TestDecks();
        }
    }

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JsonMapper json;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void twoPlayersSeeTheirOwnViewOnly() throws Exception {
        JsonNode host = admission("/api/rooms", 201);

        mvc.perform(view(host, host.get("key").stringValue()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.type").value("ERROR"))
                .andExpect(jsonPath("$.code").value("MATCH_NOT_STARTED"));

        JsonNode guest = admission("/api/rooms/" + host.get("code").stringValue() + "/join", 200);

        for (JsonNode player : new JsonNode[] {host, guest}) {
            String id = player.get("playerId").stringValue();
            mvc.perform(view(player, player.get("key").stringValue()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.type").value("MATCH_UPDATE"))
                    .andExpect(jsonPath("$.view.matchId").value(host.get("matchId").stringValue()))
                    .andExpect(jsonPath("$.view.own.id").value(id))
                    .andExpect(jsonPath("$.view.own.hand[*].instanceId", everyItem(startsWith(id + "-"))))
                    .andExpect(jsonPath("$.view.own.deck").doesNotExist())
                    .andExpect(jsonPath("$.view.own.prizes").doesNotExist())
                    .andExpect(jsonPath("$.view.opponent.handCount").value(7))
                    .andExpect(jsonPath("$.view.opponent.hand").doesNotExist())
                    .andExpect(jsonPath("$.events").isEmpty());
        }
    }

    @Test
    void rejectsUnknownAndFullRooms() throws Exception {
        mvc.perform(post("/api/rooms/NOPE00/join"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("ROOM_NOT_FOUND"))
                .andExpect(jsonPath("$.details.code").value("NOPE00"));

        String code = admission("/api/rooms", 201).get("code").stringValue();
        admission("/api/rooms/" + code + "/join", 200);

        mvc.perform(post("/api/rooms/" + code + "/join"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ROOM_FULL"))
                .andExpect(jsonPath("$.details.code").value(code));
    }

    @Test
    void refusesMissingWrongAndForeignKeys() throws Exception {
        JsonNode host = admission("/api/rooms", 201);
        JsonNode other = admission("/api/rooms", 201);

        mvc.perform(get("/api/matches/" + host.get("matchId").stringValue()))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_KEY"));
        for (String key : new String[] {"wrong", other.get("key").stringValue()}) {
            mvc.perform(view(host, key))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("INVALID_KEY"));
        }
    }

    private JsonNode admission(String path, int expectedStatus) throws Exception {
        return json.readTree(mvc.perform(post(path))
                .andExpect(status().is(expectedStatus))
                .andReturn().getResponse().getContentAsString());
    }

    private static org.springframework.test.web.servlet.RequestBuilder view(JsonNode player, String key) {
        return get("/api/matches/" + player.get("matchId").stringValue()).header("X-Player-Key", key);
    }
}
