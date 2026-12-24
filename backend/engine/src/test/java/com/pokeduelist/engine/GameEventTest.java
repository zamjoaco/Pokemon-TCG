package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.event.Visibility;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class GameEventTest {

    private static GameEvent event(Visibility visibility) {
        return new GameEvent(3, 1, Optional.of(ASH), EventType.CARDS_DRAWN, visibility,
                Map.of("cards", "secret", "count", 1));
    }

    @Test
    void publicEventsReachEveryoneUnchanged() {
        GameEvent event = event(Visibility.PUBLIC);

        assertEquals(Optional.of(event), event.visibleTo(ASH));
        assertEquals(Optional.of(event), event.visibleTo(GARY));
    }

    @Test
    void ownerOnlyEventsAreDroppedForTheOpponent() {
        GameEvent event = event(Visibility.OWNER_ONLY);

        assertEquals(Optional.of(event), event.visibleTo(ASH));
        assertEquals(Optional.empty(), event.visibleTo(GARY));
    }

    @Test
    void theOpponentGetsTheCountWithoutTheCards() {
        GameEvent event = event(Visibility.OWNER_FULL_OTHERS_COUNT);

        assertEquals(Optional.of(event), event.visibleTo(ASH));
        assertEquals(Map.of("count", 1), event.visibleTo(GARY).orElseThrow().payload());
    }

    @Test
    void theStartEventsNeverShowTheOpponentsHand() {
        var started = TestMatches.started(42);

        String seen = started.events().stream()
                .map(event -> event.visibleTo(ASH))
                .flatMap(Optional::stream)
                .toList()
                .toString();

        for (var card : started.state().second().hand()) {
            assertFalse(seen.contains(card.toString()), "leaked " + card);
        }
    }
}
