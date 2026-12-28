package com.pokeduelist.app.game.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.pokeduelist.app.TestcontainersConfiguration;
import com.pokeduelist.app.game.DemoDecks;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.PokemonInPlay;
import jakarta.websocket.ContainerProvider;
import java.lang.reflect.Type;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageHandler;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessageType;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.messaging.simp.user.UserDestinationMessageHandler;
import org.springframework.messaging.support.AbstractSubscribableChannel;
import org.springframework.messaging.support.ExecutorChannelInterceptor;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The STOMP part of {@code docs/match-contract.md}, over real connections. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@Import({TestcontainersConfiguration.class, MatchStompTests.Decks.class})
class MatchStompTests {

    private static final int WAIT_SECONDS = 15;

    @TestConfiguration(proxyBeanMethods = false)
    static class Decks {

        @Bean
        DemoDecks demoDecks() {
            return new TestDecks();
        }
    }

    @LocalServerPort
    private int port;

    @Autowired
    private JsonMapper json;

    @Autowired
    private Matches matches;

    @Autowired
    @Qualifier("clientInboundChannel")
    private AbstractSubscribableChannel inbound;

    private final HttpClient http = HttpClient.newHttpClient();
    private final List<Client> clients = new ArrayList<>();
    private final Subscriptions subscriptions = new Subscriptions();
    private WebSocketStompClient stomp;

    @BeforeEach
    void setUp() {
        var container = ContainerProvider.getWebSocketContainer();
        container.setDefaultMaxTextMessageBufferSize(256 * 1024);
        stomp = new WebSocketStompClient(new StandardWebSocketClient(container));
        stomp.setInboundMessageSizeLimit(256 * 1024);
        inbound.addInterceptor(subscriptions);
    }

    @AfterEach
    void tearDown() {
        clients.stream().filter(client -> client.session != null && client.session.isConnected())
                .forEach(client -> client.session.disconnect());
        stomp.stop();
        inbound.removeInterceptor(subscriptions);
    }

    @Test
    void aMissingOrUnknownKeyCannotConnect() throws Exception {
        for (String key : new String[] {null, "wrong"}) {
            Client client = open(key);

            assertThat(client.next()).isEqualTo(new Frame("ERROR", "INVALID_KEY"));
            assertThat(client.next().kind()).isEqualTo("CLOSED");
        }
    }

    @Test
    void aForeignOriginCannotConnect() throws Exception {
        String key = createRoom().get("key").stringValue();

        assertThat(open(key, "http://localhost:4200").next().kind()).isEqualTo("CONNECTED");
        assertThatThrownBy(() -> open(key, "http://evil.example")).hasStackTraceContaining("403");
    }

    @ParameterizedTest
    @ValueSource(strings = {"/topic/lobby", "/queue/match", "/user/topic/match", "/user/m-1:p2/queue/match"})
    void subscriptionsOutsideTheUserQueuesAreRefused(String destination) throws Exception {
        Client client = connect(createRoom());

        client.session.subscribe(destination, client);

        assertThat(client.next().kind()).isEqualTo("ERROR");
        assertThat(client.next().kind()).isEqualTo("CLOSED");
    }

    @Test
    void aPatternSubscriptionReceivesNothingFromAnotherMatch() throws Exception {
        Table table = startedMatch();
        Client outsider = connect(createRoom());

        outsider.session.subscribe("/user/queue/{x:.*)|(.*}", outsider);
        for (Client sender : List.of(table.host, table.guest)) {
            sender.command(table.matchId, opening(sender));
            table.host.nextUpdate();
            table.guest.nextUpdate();
        }

        // Frames arrive in order, so a leaked update would come before the end of the connection.
        assertThat(outsider.next().kind()).isEqualTo("ERROR");
        assertThat(outsider.next().kind()).isEqualTo("CLOSED");
        assertThat(outsider.received).isEmpty();
    }

    @Test
    void aClientCannotSendToTheQueuesOfTheOpponent() throws Exception {
        Table table = startedMatch();

        table.host.send("/user/" + table.matchId.value() + ":p2/queue/match", "{\"type\":\"MATCH_UPDATE\"}");

        assertThat(table.host.next().kind()).isEqualTo("ERROR");
        // The next thing the guest receives is the answer to their own command, not the forged message.
        table.guest.command(table.matchId, opening(table.guest));
        assertThat(table.guest.nextUpdate().get("view").get("version").longValue()).isEqualTo(version(table));
    }

    @Test
    void theWaitingPlayerGetsTheFirstUpdateWhenTheOpponentJoins() throws Exception {
        JsonNode room = createRoom();
        Client host = connectAndSubscribe(room);
        var matchId = new MatchId(room.get("matchId").stringValue());

        host.command(matchId, "{\"type\":\"Concede\"}");
        assertThat(host.next()).isEqualTo(error("MATCH_NOT_STARTED"));

        join(room);
        assertThat(host.nextUpdate().get("view").get("status").stringValue()).isEqualTo("SETUP");
    }

    @Test
    void guestGetsVisibleStartEventsOnItsFirstSubscriptionAfterTheMatchStarted() throws Exception {
        JsonNode room = createRoom();
        JsonNode guestAdmission = join(room);
        Client guest = connect(guestAdmission);
        guest.session.subscribe("/user/queue/match", guest);
        assertThat(subscriptions.handled.poll(WAIT_SECONDS, TimeUnit.SECONDS)).isEqualTo("/user/queue/match");

        JsonNode update = guest.nextUpdate();
        JsonNode events = update.get("events");
        assertThat(events).extracting(event -> event.get("type").stringValue())
                .contains("GAME_STARTED", "CARDS_DRAWN");
        assertThat(events).filteredOn(event -> "GAME_STARTED".equals(event.get("type").stringValue())).hasSize(1);
        assertThat(events).filteredOn(event -> "CARDS_DRAWN".equals(event.get("type").stringValue())
                && "p2".equals(event.get("actor").stringValue()))
                .allSatisfy(event -> assertThat(event.get("payload").has("cards")).isTrue());
        assertThat(events).filteredOn(event -> "MULLIGAN_DECLARED".equals(event.get("type").stringValue())
                && "p1".equals(event.get("actor").stringValue())).hasSizeLessThanOrEqualTo(1);
        List<Long> sequences = new ArrayList<>();
        events.forEach(event -> sequences.add(event.get("seq").longValue()));
        assertThat(sequences).isSorted().doesNotHaveDuplicates();
        assertThat(guest.received.poll(300, TimeUnit.MILLISECONDS)).isNull();
    }

    @Test
    void everyCommandSendsEachPlayerOneUpdateWithTheirOwnView() throws Exception {
        Table table = startedMatch();

        for (Client sender : List.of(table.host, table.guest)) {
            long before = version(table);
            sender.command(table.matchId, opening(sender));
            for (Client player : List.of(table.host, table.guest)) {
                // Frames are read one by one, so a second update for the same command fails the next round.
                JsonNode update = player.nextUpdate();
                assertThat(update.get("view").get("version").longValue()).isGreaterThan(before);
                assertOwnViewOnly(update, player.id, matches.state(table.matchId));
            }
        }
        for (int turn = 0; turn < 4; turn++) {
            Client current = table.current(matches);
            current.command(table.matchId, endTurn(version(table)));
            for (Client player : List.of(table.host, table.guest)) {
                JsonNode update = player.nextUpdate();
                assertThat(update.get("view").get("version").longValue()).isEqualTo(version(table));
                assertOwnViewOnly(update, player.id, matches.state(table.matchId));
            }
        }
    }

    @Test
    void aCommandForAnotherMatchIsAnErrorForTheSenderOnly() throws Exception {
        Table table = startedMatch();
        Table other = startedMatch();
        GameState before = matches.state(table.matchId);
        GameState otherBefore = matches.state(other.matchId);

        table.host.command(other.matchId, "{\"type\":\"Concede\"}");
        assertThat(table.host.next()).isEqualTo(error("INVALID_KEY"));
        // The match is checked before the body.
        table.host.command(other.matchId, "{");
        assertThat(table.host.next()).isEqualTo(error("INVALID_KEY"));

        assertThat(matches.state(table.matchId)).isSameAs(before);
        assertThat(matches.state(other.matchId)).isSameAs(otherBefore);
        assertNothingElseWasSent(table);
        assertNothingElseWasSent(other);
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "{", "null", "{\"type\":\"Surrender\"}", "{\"type\":\"EndTurn\"}"})
    void aMalformedBodyIsAnErrorForTheSenderOnly(String body) throws Exception {
        Table table = startedMatch();
        GameState before = matches.state(table.matchId);

        table.host.command(table.matchId, body);

        assertThat(table.host.next()).isEqualTo(error("MALFORMED_MESSAGE"));
        assertThat(matches.state(table.matchId)).isSameAs(before);
        assertNothingElseWasSent(table);
    }

    @Test
    void aRejectedCommandIsEchoedToTheSenderOnly() throws Exception {
        Table table = startedMatch();
        for (Client player : List.of(table.host, table.guest)) {
            player.command(table.matchId, opening(player));
            table.host.nextUpdate();
            table.guest.nextUpdate();
        }
        GameState before = matches.state(table.matchId);
        Client current = table.current(matches);
        Client waiting = current == table.host ? table.guest : table.host;

        String early = endTurn(version(table));
        waiting.command(table.matchId, early);
        assertThat(waiting.next()).isEqualTo(rejected("NOT_YOUR_TURN", early));
        String stale = endTurn(version(table) - 1);
        current.command(table.matchId, stale);
        assertThat(current.next()).isEqualTo(rejected("STALE_VERSION", stale));

        assertThat(matches.state(table.matchId)).isSameAs(before);
        assertNothingElseWasSent(table);
    }

    @Test
    void twoSessionsOfOnePlayerShareUpdatesButNotRejectionsNorErrors() throws Exception {
        JsonNode room = createRoom();
        join(room);
        var matchId = new MatchId(room.get("matchId").stringValue());
        Client sender = connectAndSubscribe(room);
        Client otherTab = connectAndSubscribe(room);

        String early = endTurn(matches.state(matchId).version());
        sender.command(matchId, early);
        assertThat(sender.next()).isEqualTo(rejected("WRONG_PHASE", early));
        sender.command(matchId, "{");
        assertThat(sender.next()).isEqualTo(error("MALFORMED_MESSAGE"));

        // Each session receives in order: a leaked rejection or error would come before this update.
        sender.command(matchId, opening(sender));
        for (Client tab : List.of(sender, otherTab)) {
            assertThat(tab.nextUpdate().get("view").get("version").longValue())
                    .isEqualTo(matches.state(matchId).version());
        }
    }

    /**
     * Each session receives in order, so if the next frame of both players is the update of a new command, nothing
     * was sent to them before it.
     */
    private void assertNothingElseWasSent(Table table) throws Exception {
        table.guest.command(table.matchId, "{\"type\":\"Concede\"}");
        for (Client player : List.of(table.host, table.guest)) {
            assertThat(player.nextUpdate().get("view").get("status").stringValue()).isEqualTo("FINISHED");
        }
    }

    private void assertOwnViewOnly(JsonNode update, String player, GameState state) {
        JsonNode view = update.get("view");
        assertThat(view.get("own").get("id").stringValue()).isEqualTo(player);
        assertThat(view.get("opponent").propertyNames()).containsExactlyInAnyOrder("id", "handCount", "deckCount",
                "prizeCount", "discard", "active", "bench", "faceDownCount");

        boolean first = state.first().id().value().equals(player);
        PlayerState own = first ? state.first() : state.second();
        PlayerState opponent = first ? state.second() : state.first();
        assertThat(view.get("opponent").get("handCount").intValue()).isEqualTo(opponent.hand().size());
        // The test decks have no repeated card, so a card id gives a hidden card away as much as an instance id.
        Set<String> hidden = new HashSet<>();
        Stream.of(own.deck(), own.prizes(), opponent.hand(), opponent.deck(), opponent.prizes())
                .flatMap(List::stream)
                .forEach(card -> addIds(card, hidden));
        if (state.turn().isEmpty()) {
            Stream.concat(opponent.active().stream(), opponent.bench().stream()).map(PokemonInPlay::stack)
                    .flatMap(List::stream)
                    .forEach(card -> addIds(card, hidden));
        }
        Set<String> sent = new HashSet<>();
        collectStrings(update, sent);
        assertThat(sent).as("message to %s", player).doesNotContainAnyElementsOf(hidden);
        // Guards the check itself: the visible hand must have been collected.
        assertThat(sent).containsAll(own.hand().stream().map(card -> card.instanceId().value()).toList());
    }

    private static void addIds(CardInstance card, Set<String> into) {
        into.add(card.instanceId().value());
        into.add(card.cardId().value());
    }

    private static void collectStrings(JsonNode node, Set<String> into) {
        if (node.isString()) {
            into.add(node.stringValue());
        }
        node.forEach(child -> collectStrings(child, into));
    }

    private long version(Table table) {
        return matches.state(table.matchId).version();
    }

    private String opening(Client player) {
        GameState state = matches.state(player.matchId);
        PlayerState own = state.first().id().value().equals(player.id) ? state.first() : state.second();
        return json.writeValueAsString(Map.of("type", "ChooseOpening",
                "active", own.hand().get(0).instanceId().value(), "bench", List.of()));
    }

    private static String endTurn(long expectedVersion) {
        return "{\"type\":\"EndTurn\",\"expectedVersion\":" + expectedVersion + "}";
    }

    private Frame error(String code) {
        return new Frame("/user/queue/errors",
                json.readTree("{\"type\":\"ERROR\",\"code\":\"" + code + "\",\"details\":{}}"));
    }

    private Frame rejected(String code, String command) {
        return new Frame("/user/queue/errors", json.readTree(
                "{\"type\":\"REJECTED\",\"code\":\"" + code + "\",\"details\":{},\"command\":" + command + "}"));
    }

    /** A room with both players in, each connected and subscribed after the match started. */
    private Table startedMatch() throws Exception {
        JsonNode host = createRoom();
        JsonNode guest = join(host);
        return new Table(new MatchId(host.get("matchId").stringValue()),
                connectAndSubscribe(host), connectAndSubscribe(guest));
    }

    private JsonNode createRoom() throws Exception {
        return post("/api/rooms", 201);
    }

    private JsonNode join(JsonNode room) throws Exception {
        return post("/api/rooms/" + room.get("code").stringValue() + "/join", 200);
    }

    private JsonNode post(String path, int expectedStatus) throws Exception {
        HttpResponse<String> response = http.send(
                HttpRequest.newBuilder(URI.create("http://localhost:" + port + path))
                        .POST(HttpRequest.BodyPublishers.noBody()).build(),
                HttpResponse.BodyHandlers.ofString());
        assertThat(response.statusCode()).isEqualTo(expectedStatus);
        return json.readTree(response.body());
    }

    private Client connectAndSubscribe(JsonNode admission) throws Exception {
        Client client = connect(admission);
        for (String queue : List.of("/user/queue/match", "/user/queue/errors")) {
            client.session.subscribe(queue, client);
            assertThat(subscriptions.handled.poll(WAIT_SECONDS, TimeUnit.SECONDS)).isEqualTo(queue);
        }
        // A player already in a started match gets the one-time snapshot on its first subscription.
        client.received.poll(200, TimeUnit.MILLISECONDS);
        return client;
    }

    private Client connect(JsonNode admission) throws Exception {
        Client client = open(admission.get("key").stringValue());
        assertThat(client.next().kind()).isEqualTo("CONNECTED");
        client.id = admission.get("playerId").stringValue();
        client.matchId = new MatchId(admission.get("matchId").stringValue());
        return client;
    }

    private Client open(String key) throws Exception {
        return open(key, null);
    }

    /** Returns once the WebSocket is open; the answer to CONNECT is the first frame of the client. */
    private Client open(String key, String origin) throws Exception {
        var handshake = new WebSocketHttpHeaders();
        if (origin != null) {
            handshake.setOrigin(origin);
        }
        var connect = new StompHeaders();
        if (key != null) {
            connect.add("playerKey", key);
        }
        var client = new Client();
        clients.add(client);
        var connecting = stomp.connectAsync(URI.create("ws://localhost:" + port + "/ws"), handshake, connect, client);
        if (origin != null) {
            connecting.get(WAIT_SECONDS, TimeUnit.SECONDS);
        }
        return client;
    }

    private record Table(MatchId matchId, Client host, Client guest) {

        private Client current(Matches matches) {
            return matches.state(matchId).turn().orElseThrow().current().value().equals(host.id) ? host : guest;
        }
    }

    /** {@code kind} is the queue of a message, or what happened to the connection. */
    private record Frame(String kind, Object body) {
    }

    /** Puts everything one connection receives in a single queue, in order. */
    private final class Client extends StompSessionHandlerAdapter {

        private final BlockingQueue<Frame> received = new LinkedBlockingQueue<>();
        private volatile StompSession session;
        private String id;
        private MatchId matchId;

        private void command(MatchId target, String body) {
            send("/app/matches/" + target.value() + "/commands", body);
        }

        private void send(String destination, String body) {
            session.send(destination, body.getBytes(StandardCharsets.UTF_8));
        }

        private Frame next() throws InterruptedException {
            Frame frame = received.poll(WAIT_SECONDS, TimeUnit.SECONDS);
            assertThat(frame).as("a frame within %s s", WAIT_SECONDS).isNotNull();
            return frame;
        }

        private JsonNode nextUpdate() throws InterruptedException {
            Frame frame = next();
            assertThat(frame.kind()).as("%s", frame).isEqualTo("/user/queue/match");
            JsonNode update = (JsonNode) frame.body();
            assertThat(update.propertyNames()).containsExactlyInAnyOrder("type", "view", "actions", "events");
            assertThat(update.get("type").stringValue()).isEqualTo("MATCH_UPDATE");
            return update;
        }

        @Override
        public void afterConnected(StompSession connected, StompHeaders headers) {
            session = connected;
            received.add(new Frame("CONNECTED", null));
        }

        @Override
        public Type getPayloadType(StompHeaders headers) {
            return byte[].class;
        }

        @Override
        public void handleFrame(StompHeaders headers, Object payload) {
            received.add(headers.getDestination() == null
                    ? new Frame("ERROR", headers.getFirst("message"))
                    : new Frame(headers.getDestination(), json.readTree((byte[]) payload)));
        }

        @Override
        public void handleTransportError(StompSession failed, Throwable exception) {
            received.add(new Frame("CLOSED", null));
        }
    }

    /** Tells when the broker has registered a subscription, because STOMP does not. */
    private static final class Subscriptions implements ExecutorChannelInterceptor {

        private final BlockingQueue<String> handled = new LinkedBlockingQueue<>();

        @Override
        public void afterMessageHandled(Message<?> message, MessageChannel channel, MessageHandler handler,
                Exception exception) {
            if (handler instanceof UserDestinationMessageHandler
                    && SimpMessageHeaderAccessor.getMessageType(message.getHeaders()) == SimpMessageType.SUBSCRIBE) {
                handled.add(SimpMessageHeaderAccessor.getDestination(message.getHeaders()));
            }
        }
    }
}
