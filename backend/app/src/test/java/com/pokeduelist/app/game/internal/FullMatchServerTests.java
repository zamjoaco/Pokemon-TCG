package com.pokeduelist.app.game.internal;

import static com.pokeduelist.engine.card.EnergyType.COLORLESS;
import static com.pokeduelist.engine.card.EnergyType.FIRE;
import static com.pokeduelist.engine.card.EnergyType.GRASS;
import static com.pokeduelist.engine.card.EnergyType.WATER;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.pokeduelist.app.TestcontainersConfiguration;
import com.pokeduelist.app.game.DemoDecks;
import com.pokeduelist.app.game.MatchService;
import com.pokeduelist.app.game.MatchUpdated;
import com.pokeduelist.app.game.PlayerKeys;
import com.pokeduelist.app.game.RejectedMessage;
import com.pokeduelist.app.game.Seat;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.card.Attack;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.card.CardDefinition;
import com.pokeduelist.engine.card.EnergyType;
import com.pokeduelist.engine.card.EnergyCard;
import com.pokeduelist.engine.card.PokemonCard;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.model.CardId;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.PokemonInPlay;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Whole matches through the server: rooms over REST, then commands taken from the JSON each player receives until
 * someone wins. Every message is checked for hidden cards against the real state, and for the shapes of
 * {@code docs/match-contract.md}.
 */
@SpringBootTest
@RecordApplicationEvents
@Import({TestcontainersConfiguration.class, FullMatchServerTests.Decks.class})
class FullMatchServerTests {

    /** Enough random matches to go through every event: mulligans, promotions, prizes. */
    private static final int MATCHES = 30;
    private static final int MAX_COMMANDS = 1_000;

    private static final CardCatalog CATALOG = id -> switch (id.value()) {
        case "fire-mon" -> pokemon("Embercub", false, 60, FIRE, new Attack("Ember", List.of(FIRE), 30), WATER);
        case "grass-mon" -> pokemon("Leafling", false, 70, GRASS, new Attack("Vine", List.of(COLORLESS, GRASS), 40),
                FIRE);
        case "ex-mon" -> pokemon("Titan-EX", true, 120, COLORLESS,
                new Attack("Crush", List.of(COLORLESS, COLORLESS), 80), WATER);
        case "fire-energy" -> new EnergyCard("Fire Energy", List.of(FIRE));
        case "grass-energy" -> new EnergyCard("Grass Energy", List.of(GRASS));
        default -> throw new IllegalArgumentException("unknown card " + id.value());
    };

    @TestConfiguration(proxyBeanMethods = false)
    static class Decks {

        @Bean
        DemoDecks fullMatchDecks() {
            return new DemoDecks() {
                @Override
                public List<CardId> hostDeck() {
                    return deck("fire-mon", "fire-energy");
                }

                @Override
                public List<CardId> guestDeck() {
                    return deck("grass-mon", "grass-energy");
                }

                @Override
                public CardCatalog catalog() {
                    return CATALOG;
                }
            };
        }
    }

    @Autowired
    private WebApplicationContext context;

    @Autowired
    private JsonMapper json;

    @Autowired
    private ApplicationEvents published;

    @Autowired
    private MatchService service;

    @Autowired
    private PlayerKeys playerKeys;

    @Autowired
    private Matches matches;

    private MockMvc mvc;

    private final Set<EventType> seen = EnumSet.noneOf(EventType.class);

    @Test
    void matchesArePlayedToAWinnerWithoutLeakingHiddenCards() throws Exception {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();

        for (int i = 0; i < MATCHES; i++) {
            play(i == 0);
        }

        assertThat(seen).containsExactlyInAnyOrder(EventType.values());
    }

    private void play(boolean reloadEveryStep) throws Exception {
        JsonNode host = body(post("/api/rooms"));
        assertFields(host, "code", "matchId", "playerId", "key");
        published.clear();
        JsonNode guest = body(post("/api/rooms/" + host.get("code").stringValue() + "/join"));
        assertFields(guest, "code", "matchId", "playerId", "key");
        var matchId = new MatchId(host.get("matchId").stringValue());

        Map<String, String> keys = new LinkedHashMap<>();
        for (JsonNode admission : List.of(host, guest)) {
            keys.put(admission.get("playerId").stringValue(), admission.get("key").stringValue());
        }
        Map<String, JsonNode> latest = new LinkedHashMap<>();
        receive(matchId, latest);
        assertThat(latest).containsOnlyKeys("p1", "p2");

        for (int step = 0; !finished(latest.get("p1")); step++) {
            assertThat(step).as("commands of one match").isLessThan(MAX_COMMANDS);
            Turn turn = nextTurn(latest);
            Seat seat = playerKeys.seat(keys.get(turn.player())).orElseThrow();
            rejectBlockedActions(seat, latest.get(turn.player()));

            published.clear();
            // Through JSON both ways, as a client would send it back.
            Command command = json.readValue(json.writeValueAsString(turn.command()), Command.class);
            assertThat(service.submit(seat.matchId(), seat.playerId(), command))
                    .as("%s by %s", turn.command(), turn.player()).isEmpty();
            receive(matchId, latest);

            if (reloadEveryStep) {
                for (var player : keys.entrySet()) {
                    JsonNode reloaded = body(get("/api/matches/" + matchId.value())
                            .header("X-Player-Key", player.getValue()).param("afterSeq", Long.toString(Long.MAX_VALUE)));
                    assertThat(reloaded.get("events")).isEmpty();
                    assertMessage(reloaded, player.getKey(), matches.state(matchId));
                    // The whole stored history, filtered for this player
                    JsonNode history = body(get("/api/matches/" + matchId.value())
                            .header("X-Player-Key", player.getValue()));
                    assertThat(history.get("events")).isNotEmpty();
                    assertMessage(history, player.getKey(), matches.state(matchId));
                }
            }
        }

        for (JsonNode update : latest.values()) {
            JsonNode result = update.get("view").get("result");
            assertFields(result, "winner", "reason");
            assertThat(result.get("winner").stringValue()).isIn("p1", "p2");
            assertThat(result.get("reason").stringValue()).isIn("PRIZES", "NO_POKEMON", "DECK_OUT");
        }
    }

    /** Takes the messages just published, one per player, and checks each against the state that produced it. */
    private void receive(MatchId matchId, Map<String, JsonNode> latest) {
        GameState state = matches.state(matchId);
        List<MatchUpdated> updates = published.stream(MatchUpdated.class).toList();
        assertThat(updates).extracting(update -> update.player().value()).containsExactly("p1", "p2");
        for (MatchUpdated updated : updates) {
            JsonNode message = json.readTree(json.writeValueAsString(updated.update()));
            assertMessage(message, updated.player().value(), state);
            latest.put(updated.player().value(), message);
        }
    }

    private static boolean finished(JsonNode update) {
        return update.get("view").get("status").stringValue().equals("FINISHED");
    }

    private record Turn(String player, JsonNode command) {
    }

    /** What a client would do with its latest message. */
    private Turn nextTurn(Map<String, JsonNode> latest) {
        for (var entry : latest.entrySet()) {
            String player = entry.getKey();
            JsonNode view = entry.getValue().get("view");
            JsonNode choice = view.get("choice");
            if (!choice.isNull()) {
                JsonNode details = choice.get("details");
                if (details.isNull()) {
                    continue;
                }
                JsonNode options = details.get("options");
                return new Turn(player, json.valueToTree(Map.of("type", "ResolveChoice",
                        "expectedVersion", view.get("version").longValue(),
                        "choiceId", details.get("id").stringValue(),
                        "selection", List.of(options.get(options.size() - 1).stringValue()))));
            }
            if (view.get("status").stringValue().equals("SETUP")) {
                if (view.get("own").get("active").isNull()) {
                    return new Turn(player, opening(view));
                }
                continue;
            }
            if (view.get("turn").get("current").stringValue().equals(player)) {
                return new Turn(player, chooseAction(entry.getValue()));
            }
        }
        throw new AssertionError("nobody can act: " + latest);
    }

    private JsonNode opening(JsonNode view) {
        List<String> basics = new ArrayList<>();
        for (JsonNode card : view.get("own").get("hand")) {
            if (CATALOG.isBasicPokemon(new CardId(card.get("cardId").stringValue()))) {
                basics.add(card.get("instanceId").stringValue());
            }
        }
        return json.valueToTree(Map.of("type", "ChooseOpening", "active", basics.get(0),
                "bench", basics.subList(1, Math.min(basics.size(), 3))));
    }

    /** One of the unblocked actions of the message: energy to the Active, a bench, an attack, or end the turn. */
    private static JsonNode chooseAction(JsonNode update) {
        JsonNode own = update.get("view").get("own");
        String active = own.get("active").get("stack").get(0).get("instanceId").stringValue();
        List<JsonNode> open = new ArrayList<>();
        for (JsonNode action : update.get("actions")) {
            if (action.get("blockedBy").isNull()) {
                open.add(action.get("command"));
            }
        }
        return Stream.of(
                        open.stream().filter(command -> isType(command, "AttachEnergy")
                                && command.get("target").stringValue().equals(active)),
                        open.stream().filter(command -> isType(command, "PlaceBasic") && own.get("bench").size() < 2),
                        open.stream().filter(command -> isType(command, "Attack")),
                        open.stream().filter(command -> isType(command, "EndTurn")))
                .flatMap(commands -> commands)
                .findFirst()
                .orElseThrow();
    }

    private static boolean isType(JsonNode command, String type) {
        return command.get("type").stringValue().equals(type);
    }

    /** Sending a blocked action is rejected with the same code and changes nothing. */
    private void rejectBlockedActions(Seat seat, JsonNode update) {
        GameState before = matches.state(seat.matchId());
        published.clear();
        for (JsonNode action : update.get("actions")) {
            if (action.get("blockedBy").isNull()) {
                continue;
            }
            Command command = json.readValue(json.writeValueAsString(action.get("command")), Command.class);
            RejectedMessage rejection = service.submit(seat.matchId(), seat.playerId(), command).orElseThrow();
            JsonNode message = json.readTree(json.writeValueAsString(rejection));
            assertFields(message, "type", "code", "details", "command");
            assertThat(message.get("type").stringValue()).isEqualTo("REJECTED");
            assertThat(message.get("code")).isEqualTo(action.get("blockedBy"));
            assertThat(message.get("details")).isEqualTo(action.get("details"));
            assertThat(message.get("command")).isEqualTo(action.get("command"));
        }
        assertThat(matches.state(seat.matchId())).isSameAs(before);
        assertThat(published.stream(MatchUpdated.class)).isEmpty();
    }

    private void assertMessage(JsonNode message, String player, GameState state) {
        assertNoHiddenCards(message, player, state);
        assertFields(message, "type", "view", "actions", "events");
        assertThat(message.get("type").stringValue()).isEqualTo("MATCH_UPDATE");
        assertView(message.get("view"), player, state);
        assertActions(message);
        message.get("events").forEach(event -> assertEvent(event, player));
    }

    /**
     * No id of a card the player may not see appears anywhere in the message: the opponent's hand, both decks and
     * prizes, and the face-down opening of the opponent. The one exception is what a player has already seen
     * legitimately during setup: hands shown in a mulligan, and their own earlier hands.
     */
    private void assertNoHiddenCards(JsonNode message, String player, GameState state) {
        boolean first = state.first().id().value().equals(player);
        PlayerState own = first ? state.first() : state.second();
        PlayerState opponent = first ? state.second() : state.first();
        Set<String> hidden = new HashSet<>();
        Stream.of(own.deck(), own.prizes(), opponent.hand(), opponent.deck(), opponent.prizes())
                .forEach(zone -> zone.forEach(card -> hidden.add(card.instanceId().value())));
        if (state.turn().isEmpty()) {
            Stream.concat(opponent.active().stream(), opponent.bench().stream()).map(PokemonInPlay::id)
                    .map(InstanceId::value)
                    .forEach(hidden::add);
        }

        List<String> strings = new ArrayList<>();
        collectStrings(message.get("view"), strings);
        collectStrings(message.get("actions"), strings);
        for (JsonNode event : message.get("events")) {
            String type = event.get("type").stringValue();
            boolean ownDraw = type.equals("CARDS_DRAWN") && event.get("actor").stringValue().equals(player);
            if (!type.equals("MULLIGAN_DECLARED") && !(ownDraw && event.get("turn").intValue() == 0)) {
                collectStrings(event, strings);
            }
        }
        assertThat(strings).as("message to %s", player).doesNotContainAnyElementsOf(hidden);
        // Guards the check itself: the ids of the visible hand must have been collected.
        assertThat(strings).containsAll(own.hand().stream().map(card -> card.instanceId().value()).toList());
    }

    private static void collectStrings(JsonNode node, List<String> into) {
        if (node.isString()) {
            into.add(node.stringValue());
        }
        node.forEach(child -> collectStrings(child, into));
    }

    private void assertView(JsonNode view, String player, GameState state) {
        assertFields(view, "matchId", "version", "status", "own", "opponent", "turn", "stadium", "choice", "result");
        assertThat(view.get("matchId").stringValue()).isEqualTo(state.matchId().value());
        assertThat(view.get("version").longValue()).isEqualTo(state.version());
        assertThat(view.get("status").stringValue()).isIn("SETUP", "ACTIVE", "FINISHED");

        JsonNode own = view.get("own");
        assertFields(own, "id", "hand", "deckCount", "prizeCount", "discard", "active", "bench");
        assertThat(own.get("id").stringValue()).isEqualTo(player);
        JsonNode opponent = view.get("opponent");
        assertFields(opponent, "id", "handCount", "deckCount", "prizeCount", "discard", "active", "bench",
                "faceDownCount");
        assertThat(opponent.get("id").stringValue()).isNotEqualTo(player);
        if (view.get("turn").isNull()) {
            assertThat(opponent.get("active").isNull()).isTrue();
            assertThat(opponent.get("bench")).isEmpty();
        } else {
            assertFields(view.get("turn"), "number", "current", "phase", "flags");
            assertFields(view.get("turn").get("flags"), "energyAttached", "supporterPlayed", "stadiumPlayed",
                    "retreated");
            assertThat(opponent.get("faceDownCount").intValue()).isZero();
        }
        own.get("hand").forEach(FullMatchServerTests::assertCard);
        for (JsonNode side : List.of(own, opponent)) {
            side.get("discard").forEach(FullMatchServerTests::assertCard);
            if (!side.get("active").isNull()) {
                assertPokemon(side.get("active"));
            }
            side.get("bench").forEach(FullMatchServerTests::assertPokemon);
        }
        assertThat(view.get("stadium").isNull()).isTrue();

        JsonNode choice = view.get("choice");
        if (!choice.isNull()) {
            assertFields(choice, "kind", "details");
            assertThat(choice.get("kind").stringValue()).isIn("EXTRA_DRAWS", "PROMOTE_ACTIVE");
            JsonNode details = choice.get("details");
            if (!details.isNull()) {
                assertFields(details, "id", "chooser", "kind", "options", "min", "max");
                assertThat(details.get("chooser").stringValue()).isEqualTo(player);
            }
        }
        if (!view.get("status").stringValue().equals("FINISHED")) {
            assertThat(view.get("result").isNull()).isTrue();
        }
    }

    private static void assertCard(JsonNode card) {
        assertFields(card, "instanceId", "cardId");
        assertThat(card.get("instanceId").isString()).isTrue();
        assertThat(card.get("cardId").isString()).isTrue();
    }

    private static void assertPokemon(JsonNode pokemon) {
        assertFields(pokemon, "stack", "damageCounters", "energy", "tool", "conditions", "enteredPlayOnTurn",
                "lastEvolvedOnTurn");
        assertFields(pokemon.get("conditions"), "rotation", "paralyzedOnTurn", "burned", "poisoned");
        assertThat(pokemon.get("conditions").get("paralyzedOnTurn").isNull()).isTrue();
        assertThat(pokemon.get("tool").isNull()).isTrue();
        pokemon.get("stack").forEach(FullMatchServerTests::assertCard);
        pokemon.get("energy").forEach(FullMatchServerTests::assertCard);
    }

    private static void assertActions(JsonNode message) {
        JsonNode view = message.get("view");
        boolean myTurn = view.get("status").stringValue().equals("ACTIVE") && view.get("choice").isNull()
                && view.get("turn").get("current").equals(view.get("own").get("id"));
        List<String> types = new ArrayList<>();
        for (JsonNode action : message.get("actions")) {
            assertFields(action, "command", "blockedBy", "details");
            JsonNode command = action.get("command");
            String type = command.get("type").stringValue();
            types.add(type);
            switch (type) {
                case "PlaceBasic" -> assertFields(command, "type", "expectedVersion", "card");
                case "AttachEnergy" -> assertFields(command, "type", "expectedVersion", "card", "target");
                case "Attack" -> assertFields(command, "type", "expectedVersion", "attackIndex");
                case "EndTurn" -> assertFields(command, "type", "expectedVersion");
                case "Concede" -> assertFields(command, "type");
                default -> throw new AssertionError("unexpected action " + type);
            }
            if (action.get("blockedBy").asString("").equals("INSUFFICIENT_ENERGY")) {
                assertFields(action.get("details"), "missing");
                action.get("details").get("missing").forEach(missing -> assertFields(missing, "type", "count"));
            } else {
                assertThat(action.get("details")).isEmpty();
            }
        }
        if (view.get("status").stringValue().equals("FINISHED")) {
            assertThat(types).isEmpty();
        } else if (myTurn) {
            assertThat(types).contains("EndTurn", "Concede");
        } else {
            assertThat(types).containsExactly("Concede");
        }
    }

    private void assertEvent(JsonNode event, String player) {
        assertFields(event, "seq", "turn", "actor", "type", "visibility", "payload");
        EventType type = EventType.valueOf(event.get("type").stringValue());
        seen.add(type);
        JsonNode actor = event.get("actor");
        boolean system = type == EventType.GAME_STARTED || type == EventType.COIN_FLIPPED
                || type == EventType.GAME_ENDED;
        assertThat(actor.isNull()).as("actor of %s", type).isEqualTo(system);
        boolean redacted = !actor.isNull() && !actor.stringValue().equals(player);

        boolean ownerOnly = type == EventType.CARDS_DRAWN || type == EventType.OPENING_PLACED
                || type == EventType.PRIZE_TAKEN;
        assertThat(event.get("visibility").stringValue())
                .isEqualTo(ownerOnly ? "OWNER_FULL_OTHERS_COUNT" : "PUBLIC");
        JsonNode payload = event.get("payload");
        if (ownerOnly && redacted) {
            assertFields(payload, "count");
            return;
        }
        switch (type) {
            case GAME_STARTED, DECK_SHUFFLED, TURN_STARTED, TURN_ENDED -> assertFields(payload);
            case CARDS_DRAWN, PRIZE_TAKEN -> assertFields(payload, "cards", "count");
            case MULLIGAN_DECLARED -> assertFields(payload, "cards");
            case CHOICE_REQUESTED, CHOICE_RESOLVED -> assertFields(payload, "kind");
            case OPENING_PLACED -> assertFields(payload, "active", "bench", "count");
            case POKEMON_REVEALED -> assertFields(payload, "active", "bench");
            case COIN_FLIPPED -> assertFields(payload, "reason", "heads");
            case PHASE_CHANGED -> assertFields(payload, "phase");
            case POKEMON_PLACED -> assertFields(payload, "card");
            case ENERGY_ATTACHED -> assertFields(payload, "card", "target");
            case ATTACK_DECLARED -> assertFields(payload, "attacker", "attack");
            case DAMAGE_DEALT -> assertThat(payload.propertyNames())
                    .contains("target", "base", "counters")
                    .isSubsetOf("target", "base", "counters", "weakness", "resistance");
            case KNOCKED_OUT -> assertFields(payload, "target", "cards");
            case ACTIVE_PROMOTED -> assertFields(payload, "target");
            case GAME_ENDED -> assertFields(payload, "winner", "reason");
        }
    }

    private static void assertFields(JsonNode object, String... names) {
        assertThat(object.isObject()).isTrue();
        assertThat(object.propertyNames()).containsExactlyInAnyOrder(names);
    }

    private JsonNode body(RequestBuilder request) throws Exception {
        var response = mvc.perform(request).andReturn().getResponse();
        assertThat(response.getStatus()).isBetween(200, 201);
        return json.readTree(response.getContentAsString());
    }

    /** Twelve Basics, two of them EX, so that mulligans happen; the rest is Energy. */
    private static List<CardId> deck(String pokemon, String energy) {
        List<CardId> deck = new ArrayList<>(Collections.nCopies(2, new CardId("ex-mon")));
        deck.addAll(Collections.nCopies(10, new CardId(pokemon)));
        deck.addAll(Collections.nCopies(48, new CardId(energy)));
        return deck;
    }

    private static CardDefinition pokemon(String name, boolean ex, int hp,
            EnergyType type, Attack attack,
            EnergyType weakness) {
        return new PokemonCard(name, true, ex, hp, List.of(type), List.of(attack), List.of(weakness), List.of());
    }
}
