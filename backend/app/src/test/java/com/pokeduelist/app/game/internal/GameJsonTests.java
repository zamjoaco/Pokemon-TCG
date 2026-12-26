package com.pokeduelist.app.game.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.pokeduelist.app.game.MatchUpdated;
import com.pokeduelist.app.game.RejectedMessage;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.choice.ChoiceId;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.MatchId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class GameJsonTests {

    private final JsonMapper json = JsonMapper.builder()
            .addModule(new GameJsonConfiguration().gameJsonModule())
            .build();

    @Test
    void everyCommandRoundTripsWithItsTypeAndStringIds() {
        List<Command> commands = List.of(
                new Command.ChooseOpening(new InstanceId("p1-12"), List.of(new InstanceId("p1-3"))),
                new Command.PlaceBasic(5, new InstanceId("p1-21")),
                new Command.AttachEnergy(6, new InstanceId("p1-30"), new InstanceId("p1-12")),
                new Command.Attack(7, 0),
                new Command.EndTurn(7),
                new Command.ResolveChoice(14, new ChoiceId("p2-promote-14"), List.of("p2-8")),
                new Command.Concede());

        for (Command command : commands) {
            String written = json.writeValueAsString(command);

            assertThat(json.readTree(written).get("type").stringValue())
                    .isEqualTo(command.getClass().getSimpleName());
            assertThat(json.readValue(written, Command.class)).isEqualTo(command);
        }
        assertThat(json.readTree(json.writeValueAsString(commands.get(2))).get("target").stringValue())
                .isEqualTo("p1-12");
    }

    @ParameterizedTest
    @ValueSource(strings = {
        "{",
        "[]",
        "{}",
        "{\"type\":\"Surrender\"}",
        "{\"type\":\"EndTurn\"}",
        "{\"type\":\"EndTurn\",\"expectedVersion\":\"7\"}",
        "{\"type\":\"Attack\",\"expectedVersion\":7}",
        "{\"type\":\"PlaceBasic\",\"expectedVersion\":7,\"card\":null}",
        "{\"type\":\"ChooseOpening\",\"active\":\"p1-1\"}",
        "{\"type\":\"ChooseOpening\",\"active\":\"p1-1\",\"bench\":[null]}"
    })
    void rejectsMalformedCommands(String message) {
        assertThatThrownBy(() -> json.readValue(message, Command.class)).isInstanceOf(JacksonException.class);
    }

    @Test
    void writesMessagesAsTheContractSays() {
        List<MatchUpdated> published = new ArrayList<>();
        var matches = new Matches(Optional.of(new TestDecks()), event -> published.add((MatchUpdated) event));
        matches.start(new MatchId("m-1"));

        JsonNode update = json.readTree(json.writeValueAsString(published.get(0).update()));

        assertThat(update.get("type").stringValue()).isEqualTo("MATCH_UPDATE");
        JsonNode view = update.get("view");
        assertThat(view.get("matchId").stringValue()).isEqualTo("m-1");
        assertThat(view.get("own").get("id").stringValue()).isEqualTo("p1");
        assertThat(view.get("own").get("active").isNull()).isTrue();
        assertThat(view.get("own").get("hand").get(0).get("instanceId").isString()).isTrue();
        assertThat(view.get("turn").isNull()).isTrue();
        assertThat(view.get("result").isNull()).isTrue();
        assertThat(view.get("opponent").has("hand")).isFalse();
        assertThat(update.get("actions").get(0).get("command").get("type").stringValue()).isEqualTo("Concede");
        assertThat(update.get("actions").get(0).get("blockedBy").isNull()).isTrue();
        assertThat(update.get("events").get(0).get("actor").isNull()).isTrue();

        JsonNode rejected = json.readTree(json.writeValueAsString(
                new RejectedMessage(RejectionCode.STALE_VERSION, Map.of(), new Command.EndTurn(1))));
        assertThat(rejected.get("type").stringValue()).isEqualTo("REJECTED");
        assertThat(rejected.get("command").get("type").stringValue()).isEqualTo("EndTurn");
    }
}
