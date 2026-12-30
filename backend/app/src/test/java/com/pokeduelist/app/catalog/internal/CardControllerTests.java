package com.pokeduelist.app.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;

import com.pokeduelist.app.TestcontainersConfiguration;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.UUID;
import org.bson.Document;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import tools.jackson.databind.json.JsonMapper;

/** Public card endpoints against MongoDB and Garage. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "catalog.import.enabled=false")
@Import(TestcontainersConfiguration.class)
class CardControllerTests {
    private static final GarageContainer GARAGE = new GarageContainer();
    private static final byte[] SMALL_PNG = new byte[] {1, 2, 3, 4};
    private static final byte[] LARGE_PNG = new byte[] {5, 6, 7, 8, 9};

    @DynamicPropertySource
    static void storageProperties(DynamicPropertyRegistry registry) {
        GARAGE.start();
        registry.add("catalog.storage.endpoint", GARAGE::endpoint);
        registry.add("catalog.storage.region", () -> GarageContainer.REGION);
        registry.add("catalog.storage.access-key", () -> GarageContainer.ACCESS_KEY);
        registry.add("catalog.storage.secret-key", () -> GarageContainer.SECRET_KEY);
    }

    @LocalServerPort
    int port;

    @Autowired CardRepository cards;
    @Autowired S3Client s3;
    @Autowired JsonMapper json;

    private String imageKey;

    @BeforeEach
    void addCard() {
        cards.deleteAll();
        imageKey = "test/" + UUID.randomUUID();
        cards.save(new Card("xy1-test", "Testmon", Card.Supertype.POKEMON, List.of("Basic"), 50,
                List.of("Fire"), null, List.of(), List.of(),
                List.of(new Card.Attack("Hit", List.of("Fire"), 1, "20", 20, null, null)),
                List.of(new Card.TypeValue("Water", "×2")), List.of(), List.of("Colorless"), 1,
                List.of(), "xy1", "test", "Common", "Artist", List.of(1),
                new Card.SourceImages("small", "large"), imageKey, new Document("id", "xy1-test")));
        put(imageKey + "/small.png", SMALL_PNG);
        put(imageKey + "/large.png", LARGE_PNG);
    }

    @Test
    void listsKnownCardsAndOmitsUnknownIds() throws Exception {
        HttpResponse<String> response = get("/api/cards?ids=xy1-test,unknown");
        assertThat(response.statusCode()).isEqualTo(200);
        var cardsJson = json.readTree(response.body());
        assertThat(cardsJson.size()).isEqualTo(1);
        assertThat(cardsJson.get(0).propertyNames()).containsExactlyInAnyOrder("id", "name", "supertype",
                "subtypes", "hp", "types", "attacks", "weaknesses", "resistances", "retreatCost", "imageUrl");
        assertThat(cardsJson.get(0).get("retreatCost").get(0).stringValue()).isEqualTo("Colorless");
        assertThat(cardsJson.get(0).get("imageUrl").stringValue()).isEqualTo("/api/cards/xy1-test/image");
    }

    @Test
    void rejectsEmptyAndOversizedCardIdLists() throws Exception {
        assertCatalogError(get("/api/cards?ids="), 400, "INVALID_CARD_IDS");
        assertCatalogError(get("/api/cards?ids=" + String.join(",", java.util.Collections.nCopies(101, "xy1-test"))),
                400, "INVALID_CARD_IDS");
    }

    @Test
    void streamsSmallByDefaultAndLargeImagesWithImmutableCacheHeaders() throws Exception {
        assertImage("/api/cards/xy1-test/image", SMALL_PNG);
        assertImage("/api/cards/xy1-test/image?size=small", SMALL_PNG);
        assertImage("/api/cards/xy1-test/image?size=large", LARGE_PNG);
    }

    @Test
    void imageErrorsUseCatalogErrorShape() throws Exception {
        assertCatalogError(get("/api/cards/missing/image"), 404, "CARD_NOT_FOUND");
        assertCatalogError(get("/api/cards/xy1-test/image?size=medium"), 400, "INVALID_IMAGE_SIZE");
        cards.save(new Card("xy1-no-image", "No Image", Card.Supertype.ENERGY, List.of("Basic"), null,
                List.of(), null, List.of(), List.of(), List.of(), List.of(), List.of(), List.of(), 0,
                List.of(), "xy1", "no-image", "Common", "Artist", List.of(),
                new Card.SourceImages("small", "large"), "test/missing", new Document("id", "xy1-no-image")));
        assertCatalogError(get("/api/cards/xy1-no-image/image"), 404, "CARD_NOT_FOUND");
    }

    private void assertImage(String path, byte[] expected) throws Exception {
        HttpResponse<byte[]> response = getBytes(path);
        assertThat(response.statusCode()).isEqualTo(200);
        assertThat(response.headers().firstValue("Content-Type")).hasValue("image/png");
        assertThat(response.headers().firstValue("Cache-Control"))
                .hasValue("public, max-age=31536000, immutable");
        assertThat(response.body()).containsExactly(expected);
    }

    private void assertCatalogError(HttpResponse<String> response, int status, String code) throws Exception {
        assertThat(response.statusCode()).isEqualTo(status);
        var error = json.readTree(response.body());
        assertThat(error.get("code").stringValue()).isEqualTo(code);
        assertThat(error.get("details").isObject()).isTrue();
    }

    private HttpResponse<String> get(String path) throws Exception {
        return HttpClient.newHttpClient().send(request(path), HttpResponse.BodyHandlers.ofString());
    }

    private HttpResponse<byte[]> getBytes(String path) throws Exception {
        return HttpClient.newHttpClient().send(request(path), HttpResponse.BodyHandlers.ofByteArray());
    }

    private HttpRequest request(String path) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path)).GET().build();
    }

    private void put(String key, byte[] bytes) {
        s3.putObject(request -> request.bucket(GarageContainer.BUCKET).key(key).contentType("image/png"),
                RequestBody.fromBytes(bytes));
    }
}
