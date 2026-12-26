package com.pokeduelist.app.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;

import com.pokeduelist.app.TestcontainersConfiguration;
import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.S3Object;

/** Runs the startup job against real MongoDB and Garage, with a local stub instead of the internet. */
@SpringBootTest(properties = {
        "catalog.import.enabled=true",
        "catalog.import.api-key=test-key",
        "catalog.import.request-timeout=2s",
        "catalog.import.retry-delay=10ms"})
@Import(TestcontainersConfiguration.class)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
@DirtiesContext
class CatalogImportTests {
    private static final String BUCKET = GarageContainer.BUCKET;
    private static final int CARDS = 12;
    private static final int IMAGES = 24;
    private static final int ATTEMPTS = 4;

    private static final GarageContainer GARAGE = new GarageContainer();
    private static StubCardServer stub;

    @Autowired ApplicationRunner catalogImportRunner;
    @Autowired CardRepository cards;
    @Autowired CardSetRepository sets;
    @Autowired CatalogImportRepository imports;
    @Autowired S3Client s3;

    private CatalogImport markerAfterStartup;

    /** The context, and with it the import at startup, is created before {@code @BeforeAll}. */
    @DynamicPropertySource
    static void startServers(DynamicPropertyRegistry registry) throws IOException {
        GARAGE.start();
        stub = new StubCardServer();
        registry.add("catalog.import.api-base-url", () -> stub.baseUrl() + "/api");
        registry.add("catalog.import.fallback-base-url", () -> stub.baseUrl() + "/fallback");
        registry.add("catalog.storage.endpoint", GARAGE::endpoint);
        registry.add("catalog.storage.region", () -> GarageContainer.REGION);
        registry.add("catalog.storage.access-key", () -> GarageContainer.ACCESS_KEY);
        registry.add("catalog.storage.secret-key", () -> GarageContainer.SECRET_KEY);
    }

    @BeforeAll
    void rememberWhatStartupDid() {
        markerAfterStartup = imports.findById("xy1").orElse(null);
    }

    @AfterAll
    static void stopServers() {
        stub.close();
        GARAGE.stop();
    }

    @BeforeEach
    void startFromScratch() {
        cards.deleteAll();
        sets.deleteAll();
        imports.deleteAll();
        storedObjects().keySet().forEach(key -> s3.deleteObject(request -> request.bucket(BUCKET).key(key)));
        stub.reset();
    }

    @Test
    void runsWhenTheApplicationStarts() {
        assertThat(markerAfterStartup).isNotNull();
        assertThat(markerAfterStartup.status()).isEqualTo(CatalogImport.Status.COMPLETE);
    }

    @Test
    void importsCardsSetAndImages() throws Exception {
        Instant start = Instant.now().minusMillis(1);

        runImport();

        assertImportIsComplete();
        assertThat(imports.findById("xy1").orElseThrow().completedAt()).isBetween(start, Instant.now());
        assertThat(sets.findAll()).containsExactly(
                new CardSet("xy1", "XY", "XY", 146, 146, LocalDate.of(2014, 2, 5), "XY"));
        assertThat(stub.requestsTo("/api/")).hasSize(2)
                .allSatisfy(request -> assertThat(request.apiKey()).isEqualTo("test-key"));
        assertThat(stub.requestsTo("/images/")).hasSize(IMAGES)
                .allSatisfy(request -> assertThat(request.apiKey()).isNull());
        assertThat(stub.requestsTo("/fallback/")).isEmpty();
    }

    @Test
    void doesNothingOnceComplete() throws Exception {
        runImport();
        CatalogImport marker = imports.findById("xy1").orElseThrow();
        Map<String, Instant> objects = storedObjects();
        stub.reset();

        runImport();

        assertThat(stub.requests).isEmpty();
        assertThat(imports.findAll()).containsExactly(marker);
        assertThat(storedObjects()).isEqualTo(objects);
        assertImportIsComplete();
    }

    @Test
    void resumesAnInterruptedImportWithoutRepeatingImages() throws Exception {
        int storedBeforeFailure = 7;
        stub.imagesBeforeFailure = storedBeforeFailure;

        runImport();

        assertThat(imports.findById("xy1").orElseThrow())
                .isEqualTo(new CatalogImport("xy1", CatalogImport.Status.IN_PROGRESS, null, null));
        assertThat(cards.count()).isEqualTo(CARDS);
        // Seven images are three whole cards and half of the fourth, which must not count as done.
        assertThat(cards.findAll()).filteredOn(card -> card.imageKey() != null).hasSize(3);
        Map<String, Instant> firstRun = storedObjects();
        assertThat(firstRun).hasSize(storedBeforeFailure);
        assertThat(stub.servedImages).hasSize(storedBeforeFailure);

        stub.imagesBeforeFailure = Integer.MAX_VALUE;
        runImport();

        assertImportIsComplete();
        assertThat(stub.servedImages).hasSize(IMAGES).doesNotHaveDuplicates();
        assertThat(storedObjects()).containsAllEntriesOf(firstRun);
    }

    @Test
    void usesTheFallbackWhenTheApiKeepsFailing() throws Exception {
        stub.apiDown = true;

        runImport();

        assertThat(stub.requestsTo("/api/")).hasSize(ATTEMPTS);
        assertThat(stub.requestsTo("/fallback/")).extracting(StubCardServer.Request::path)
                .containsExactlyInAnyOrder("/fallback/sets/en.json", "/fallback/cards/en/xy1.json");
        assertThat(stub.requestsTo("/fallback/")).allSatisfy(request -> assertThat(request.apiKey()).isNull());
        assertImportIsComplete();
        assertThat(sets.findAll()).containsExactly(
                new CardSet("xy1", "XY", "XY", 146, 146, LocalDate.of(2014, 2, 5), "XY"));
    }

    @Test
    void retriesTheApiAfterServerErrorRateLimitAndTimeout() throws Exception {
        stub.apiFailures.addAll(List.of(503, 429, StubCardServer.HANG));

        runImport();

        assertThat(stub.requestsTo("/api/sets/")).hasSize(ATTEMPTS);
        assertThat(stub.requestsTo("/fallback/")).isEmpty();
        assertImportIsComplete();
    }

    @Test
    void doesNotRetryARejectedRequest() throws Exception {
        stub.apiFailures.add(403);

        runImport();

        assertThat(stub.requestsTo("/api/")).hasSize(1);
        assertThat(stub.requestsTo("/fallback/")).hasSize(2);
        assertImportIsComplete();
    }

    @Test
    void readsEveryPage() throws Exception {
        stub.maxPageSize = 5;

        runImport();

        assertThat(stub.requestsTo("/api/cards")).hasSize(3);
        assertThat(stub.requestsTo("/fallback/")).isEmpty();
        assertImportIsComplete();
    }

    @Test
    void neverStoresAnErrorPageAsAnImage() throws Exception {
        stub.brokenImage = "/images/xy1/42.png";

        runImport();

        assertThat(storedObjects()).doesNotContainKey("xy1/42/small.png");
        assertThat(imports.findById("xy1").orElseThrow().status()).isEqualTo(CatalogImport.Status.IN_PROGRESS);
    }

    @Test
    void createsTheBucketOnlyWhenItIsMissing() {
        GARAGE.allowKeyToCreateBuckets();
        CardImageStorage storage = new CardImageStorage(s3, "new-bucket");

        storage.createBucketIfMissing();
        storage.storePng("a.png", new byte[] {1});
        storage.createBucketIfMissing();

        assertThat(storage.exists("a.png")).isTrue();
        assertThat(storage.exists("b.png")).isFalse();
    }

    private void runImport() throws Exception {
        catalogImportRunner.run(null);
    }

    private void assertImportIsComplete() {
        CatalogImport marker = imports.findById("xy1").orElseThrow();
        assertThat(marker.status()).isEqualTo(CatalogImport.Status.COMPLETE);
        assertThat(marker.cardCount()).isEqualTo(CARDS);

        assertThat(stub.cards()).hasSize(CARDS);
        assertThat(cards.count()).isEqualTo(CARDS);
        assertThat(storedObjects()).hasSize(IMAGES);
        assertThat(stub.cards()).allSatisfy(source -> {
            Card card = cards.findById(source.path("id").asString()).orElseThrow();
            String number = source.path("number").asString();
            assertThat(card.setId()).isEqualTo("xy1");
            assertThat(card.number()).isEqualTo(number);
            assertThat(card.imageKey()).isEqualTo("xy1/" + number);
            assertThat(storedImage(card.imageKey() + "/small.png"))
                    .isEqualTo(StubCardServer.png("/images/xy1/" + number + ".png"));
            assertThat(storedImage(card.imageKey() + "/large.png"))
                    .isEqualTo(StubCardServer.png("/images/xy1/" + number + "_hires.png"));
        });
    }

    private byte[] storedImage(String key) {
        var response = s3.getObjectAsBytes(request -> request.bucket(BUCKET).key(key));
        assertThat(response.response().contentType()).isEqualTo("image/png");
        return response.asByteArray();
    }

    private Map<String, Instant> storedObjects() {
        return s3.listObjectsV2(request -> request.bucket(BUCKET)).contents().stream()
                .collect(Collectors.toMap(S3Object::key, S3Object::lastModified));
    }
}
