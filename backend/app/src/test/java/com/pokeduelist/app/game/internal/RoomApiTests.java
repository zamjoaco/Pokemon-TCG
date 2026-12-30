package com.pokeduelist.app.game.internal;

import static org.hamcrest.Matchers.everyItem;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.pokeduelist.app.TestcontainersConfiguration;
import com.pokeduelist.app.game.DemoDecks;
import com.pokeduelist.app.game.MatchService;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.PlayerId;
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

    @Autowired
    private MatchService matches;

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void lateGuestRecoversVisibleEventsAndCanContinueAfterASequence() throws Exception {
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
                    .andExpect(jsonPath("$.events").isArray());
        }

        String guestKey = guest.get("key").stringValue();
        var recovered = mvc.perform(view(guest, guestKey))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.events[?(@.type == 'GAME_STARTED')]").exists())
                .andExpect(jsonPath("$.events[?(@.type == 'CARDS_DRAWN' && @.actor == 'p2')].payload.cards").exists())
                .andExpect(jsonPath("$.events[?(@.type == 'CARDS_DRAWN' && @.actor == 'p1')].payload.cards").doesNotExist())
                .andExpect(jsonPath("$.events[?(@.type == 'CARDS_DRAWN' && @.actor == 'p1')].payload.count").value(7))
                .andReturn().getResponse().getContentAsString();
        JsonNode initial = json.readTree(recovered);
        long lastSequence = initial.get("events").get(initial.get("events").size() - 1).get("seq").longValue();

        matches.submit(new MatchId(guest.get("matchId").stringValue()), new PlayerId("p2"), new Command.Concede());
        mvc.perform(get("/api/matches/" + guest.get("matchId").stringValue())
                        .header("X-Player-Key", guestKey).param("afterSeq", Long.toString(lastSequence)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.events").isArray())
                .andExpect(jsonPath("$.events.length()").value(1))
                .andExpect(jsonPath("$.events[0].type").value("GAME_ENDED"));
    }

    @Test
    void rejectsMalformedAfterSequence() throws Exception {
        JsonNode host = admission("/api/rooms", 201);
        admission("/api/rooms/" + host.get("code").stringValue() + "/join", 200);

        for (String value : new String[] {"-2", "not-a-number", "1.5"}) {
            mvc.perform(get("/api/matches/" + host.get("matchId").stringValue())
                            .header("X-Player-Key", host.get("key").stringValue()).param("afterSeq", value))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.type").value("ERROR"))
                    .andExpect(jsonPath("$.code").value("MALFORMED_MESSAGE"));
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
