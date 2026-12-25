package com.pokeduelist.app.catalog.internal;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/** Local stand-in for the card API ({@code /api}), its fallback ({@code /fallback}) and the image host ({@code /images}). */
final class StubCardServer implements AutoCloseable {
    /** Scripted API answer that never arrives. */
    static final int HANG = -1;
    private static final byte[] PNG_SIGNATURE = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};

    record Request(String path, String query, String apiKey) { }

    private final JsonMapper json = JsonMapper.builder().build();
    private final HttpServer server;
    private final List<JsonNode> cards = new ArrayList<>();

    final List<Request> requests = new CopyOnWriteArrayList<>();
    /** Status codes the API answers with, one per request, before it works again. */
    final Queue<Integer> apiFailures = new ConcurrentLinkedQueue<>();
    volatile boolean apiDown;
    volatile int maxPageSize;
    /** Images served before the image host starts failing. */
    volatile int imagesBeforeFailure;
    /** Path of an image answered with an HTML page and status 200. */
    volatile String brokenImage;
    final List<String> servedImages = new CopyOnWriteArrayList<>();

    StubCardServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.createContext("/", this::handle);
        try (InputStream stream = StubCardServer.class.getResourceAsStream("/catalog/pokemontcg-xy1-sample.json")) {
            for (JsonNode card : json.readTree(stream)) {
                ObjectNode images = (ObjectNode) card.path("images");
                for (String size : List.of("small", "large")) {
                    images.put(size, images.path(size).asString()
                            .replace("https://images.pokemontcg.io", baseUrl() + "/images"));
                }
                cards.add(card);
            }
        }
        reset();
        server.start();
    }

    void reset() {
        requests.clear();
        apiFailures.clear();
        servedImages.clear();
        apiDown = false;
        maxPageSize = 250;
        imagesBeforeFailure = Integer.MAX_VALUE;
        brokenImage = null;
    }

    String baseUrl() {
        return "http://127.0.0.1:" + server.getAddress().getPort();
    }

    List<JsonNode> cards() {
        return cards;
    }

    List<Request> requestsTo(String prefix) {
        return requests.stream().filter(request -> request.path().startsWith(prefix)).toList();
    }

    static byte[] png(String path) {
        ByteArrayOutputStream image = new ByteArrayOutputStream();
        image.writeBytes(PNG_SIGNATURE);
        image.writeBytes(path.getBytes(StandardCharsets.UTF_8));
        return image.toByteArray();
    }

    private void handle(HttpExchange exchange) throws IOException {
        String path = exchange.getRequestURI().getPath();
        requests.add(new Request(path, exchange.getRequestURI().getQuery(),
                exchange.getRequestHeaders().getFirst("X-Api-Key")));
        if (path.startsWith("/api/")) {
            api(exchange, path);
        } else if (path.equals("/fallback/cards/en/xy1.json")) {
            // The data repository has no "set" in its cards and serves JSON as plain text.
            ArrayNode withoutSet = json.createArrayNode();
            cards.forEach(card -> withoutSet.add(((ObjectNode) card.deepCopy()).without("set")));
            send(exchange, 200, "text/plain", json.writeValueAsBytes(withoutSet));
        } else if (path.equals("/fallback/sets/en.json")) {
            ArrayNode sets = json.createArrayNode();
            sets.addObject().put("id", "base1").put("name", "Base");
            sets.add(cards.getFirst().path("set"));
            send(exchange, 200, "text/plain", json.writeValueAsBytes(sets));
        } else if (path.startsWith("/images/")) {
            image(exchange, path);
        } else {
            send(exchange, 404, "text/plain", new byte[0]);
        }
    }

    private void api(HttpExchange exchange, String path) throws IOException {
        Integer failure = apiDown ? Integer.valueOf(500) : apiFailures.poll();
        if (failure != null) {
            if (failure != HANG) send(exchange, failure, "text/plain", new byte[0]);
            return;
        }
        ObjectNode body = json.createObjectNode();
        if (path.equals("/api/sets/xy1")) {
            body.set("data", cards.getFirst().path("set"));
        } else if (path.equals("/api/cards")) {
            Map<String, String> query = List.of(exchange.getRequestURI().getQuery().split("&")).stream()
                    .map(parameter -> parameter.split("=", 2)).collect(Collectors.toMap(p -> p[0], p -> p[1]));
            if (!"set.id:xy1".equals(query.get("q"))) {
                send(exchange, 400, "text/plain", new byte[0]);
                return;
            }
            int size = Math.min(maxPageSize, Integer.parseInt(query.get("pageSize")));
            int page = Integer.parseInt(query.getOrDefault("page", "1"));
            ArrayNode data = body.putArray("data");
            cards.stream().skip((long) (page - 1) * size).limit(size).forEach(data::add);
            body.put("totalCount", cards.size());
        } else {
            send(exchange, 404, "text/plain", new byte[0]);
            return;
        }
        send(exchange, 200, "application/json", json.writeValueAsBytes(body));
    }

    private void image(HttpExchange exchange, String path) throws IOException {
        if (servedImages.size() >= imagesBeforeFailure) {
            send(exchange, 500, "text/plain", new byte[0]);
        } else if (path.equals(brokenImage)) {
            send(exchange, 200, "text/html", "<html></html>".getBytes(StandardCharsets.UTF_8));
        } else {
            servedImages.add(path);
            send(exchange, 200, "image/png", png(path));
        }
    }

    private static void send(HttpExchange exchange, int status, String contentType, byte[] body) throws IOException {
        exchange.getResponseHeaders().set("Content-Type", contentType);
        exchange.sendResponseHeaders(status, body.length == 0 ? -1 : body.length);
        exchange.getResponseBody().write(body);
        exchange.close();
    }

    @Override
    public void close() {
        server.stop(0);
    }
}
