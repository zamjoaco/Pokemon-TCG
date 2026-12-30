package com.pokeduelist.app.game.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.pokeduelist.app.game.GameException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class RoomsTests {

    private final Rooms rooms = new Rooms(new Matches(new TestDecks(), event -> {
    }));

    @Test
    void codesAndKeysAreRandomAndKeysStayOutOfToString() {
        Rooms.Admission first = rooms.create();
        Rooms.Admission second = rooms.create();

        assertThat(first.code()).matches("[A-HJKMNP-Z2-9]{6}").isNotEqualTo(second.code());
        assertThat(first.key()).matches("[A-Za-z0-9_-]{24}").isNotEqualTo(second.key());
        assertThat(first.toString()).doesNotContain(first.key());
    }

    @Test
    void joiningIgnoresCaseAndSurroundingSpaces() {
        String code = rooms.create().code();

        assertThat(rooms.join(" " + code.toLowerCase(Locale.ROOT) + " ").code()).isEqualTo(code);
        assertThatThrownBy(() -> rooms.join(" abc100 "))
                .isInstanceOfSatisfying(GameException.class,
                        e -> assertThat(e.error().details()).containsEntry("code", "ABC100"));
    }

    @Test
    void onlyOneOfManyConcurrentPlayersJoins() throws Exception {
        String code = rooms.create().code();

        List<Rooms.Admission> joined = new ArrayList<>();
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var tasks = IntStream.range(0, 20)
                    .<Callable<Rooms.Admission>>mapToObj(i -> () -> rooms.join(code))
                    .toList();
            for (var future : executor.invokeAll(tasks)) {
                try {
                    joined.add(future.get());
                } catch (ExecutionException e) {
                    assertThat(e).hasCauseInstanceOf(GameException.class).cause().hasMessage("ROOM_FULL");
                }
            }
        }

        assertThat(joined).hasSize(1);
    }

    @Test
    void theRoomKeepsWaitingWhenTheMatchCannotStart() {
        var notImported = new Rooms(new Matches(new CatalogDemoDecks(new CatalogCards(ids -> List.of())), event -> {
        }));
        String code = notImported.create().code();

        for (int attempt = 0; attempt < 2; attempt++) {
            assertThatThrownBy(() -> notImported.join(code))
                    .isInstanceOf(IllegalStateException.class).hasMessageContaining("Cards missing from the catalog");
        }
    }
}
