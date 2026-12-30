package com.pokeduelist.app.game.internal;

import static com.pokeduelist.app.game.internal.Matches.GUEST;
import static com.pokeduelist.app.game.internal.Matches.HOST;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.pokeduelist.app.game.DemoDecks;
import com.pokeduelist.app.game.GameException;
import com.pokeduelist.app.game.MatchUpdate;
import com.pokeduelist.app.game.MatchUpdated;
import com.pokeduelist.app.game.RejectedMessage;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.choice.ChoiceId;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.model.CardId;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerId;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class MatchesTests {

    private static final MatchId ID = new MatchId("m-1");

    private final List<MatchUpdated> published = new CopyOnWriteArrayList<>();
    private final Matches matches = new Matches(new TestDecks(), event -> published.add((MatchUpdated) event));

    @Test
    void publishesToEachPlayerOnlyWhatTheyMaySee() {
        matches.start(ID);

        assertThat(published).extracting(MatchUpdated::player).containsExactly(HOST, GUEST);
        for (MatchUpdated updated : published) {
            MatchUpdate update = updated.update();
            assertThat(update.view().own().id()).isEqualTo(updated.player());
            assertThat(update.view().own().hand()).hasSize(7)
                    .allMatch(card -> card.instanceId().value().startsWith(updated.player().value() + "-"));
            assertThat(update.view().opponent().handCount()).isEqualTo(7);
            assertThat(update.events()).filteredOn(event -> event.type() == EventType.CARDS_DRAWN)
                    .hasSize(2)
                    .allSatisfy(event -> assertThat(event.payload().containsKey("cards"))
                            .isEqualTo(event.actor().orElseThrow().equals(updated.player())));
        }
    }

    @Test
    void rejectedCommandsDoNotChangeTheMatch() {
        matches.start(ID);
        published.clear();
        MatchUpdate before = matches.current(ID, HOST);

        var stale = new Command.ResolveChoice(99, new ChoiceId("p1-extra-draws"), List.of("1"));
        var noChoice = new Command.ResolveChoice(0, new ChoiceId("p1-extra-draws"), List.of("1"));

        assertThat(matches.submit(ID, HOST, stale)).map(RejectedMessage::code).contains(RejectionCode.STALE_VERSION);
        assertThat(matches.submit(ID, HOST, noChoice)).get()
                .satisfies(rejection -> assertThat(rejection.code()).isEqualTo(RejectionCode.NOT_YOUR_CHOICE))
                .satisfies(rejection -> assertThat(rejection.command()).isEqualTo(noChoice));
        assertThat(matches.current(ID, HOST)).isEqualTo(before);
        assertThat(published).isEmpty();
    }

    @Test
    void concurrentCommandsAreAppliedOneAtATime() throws Exception {
        matches.start(ID);
        published.clear();

        List<Optional<RejectedMessage>> outcomes = new ArrayList<>();
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            var tasks = IntStream.range(0, 50).<java.util.concurrent.Callable<Optional<RejectedMessage>>>mapToObj(
                    i -> () -> matches.submit(ID, i % 2 == 0 ? HOST : GUEST, new Command.Concede())).toList();
            for (var future : executor.invokeAll(tasks)) {
                outcomes.add(future.get());
            }
        }

        assertThat(outcomes).filteredOn(Optional::isEmpty).hasSize(1);
        assertThat(published).hasSize(2);
        assertThat(matches.current(ID, HOST).view().status()).isEqualTo(MatchStatus.FINISHED);
        assertThat(matches.current(ID, HOST).view().version()).isEqualTo(1);
        assertThat(matches.current(ID, HOST).view().own().hand()).extracting(CardInstance::cardId).hasSize(7);
    }

    @Test
    void aFailingListenerDoesNotUndoOrHideTheCommand() {
        var failing = new Matches(new TestDecks(), event -> {
            throw new IllegalStateException("broker down");
        });
        failing.start(ID);

        assertThat(failing.submit(ID, HOST, new Command.Concede())).isEmpty();
        assertThat(failing.current(ID, GUEST).view().status()).isEqualTo(MatchStatus.FINISHED);
    }

    @Test
    void anUpdateThatCannotBeBuiltDoesNotHideTheCommand() {
        var broken = new AtomicBoolean();
        var decks = new TestDecks();
        var working = decks.catalog();
        var fragile = new Matches(new DemoDecks() {
            @Override
            public List<CardId> hostDeck() {
                return decks.hostDeck();
            }

            @Override
            public List<CardId> guestDeck() {
                return decks.guestDeck();
            }

            @Override
            public CardCatalog catalog() {
                return id -> {
                    if (broken.get()) {
                        throw new IllegalStateException("card data lost");
                    }
                    return working.card(id);
                };
            }
        }, event -> published.add((MatchUpdated) event));
        fragile.start(ID);
        for (PlayerId player : List.of(HOST, GUEST)) {
            var active = fragile.current(ID, player).view().own().hand().getFirst().instanceId();
            fragile.submit(ID, player, new Command.ChooseOpening(active, List.of()));
        }
        var view = fragile.current(ID, HOST).view();
        PlayerId current = view.turn().orElseThrow().current();
        PlayerId next = current.equals(HOST) ? GUEST : HOST;
        published.clear();
        broken.set(true);

        assertThat(fragile.submit(ID, current, new Command.EndTurn(view.version()))).isEmpty();
        // Only the player whose turn starts needs card data for their actions: the other one still gets theirs.
        assertThat(published).extracting(MatchUpdated::player).containsExactly(current);
        broken.set(false);
        assertThat(fragile.current(ID, next).view().version()).isGreaterThan(view.version());
    }

    @Test
    void unknownMatchesAreNotStarted() {
        assertThatThrownBy(() -> matches.current(ID, HOST))
                .isInstanceOf(GameException.class).hasMessage("MATCH_NOT_STARTED");
    }

    @Test
    void noMatchStartsBeforeTheCardImport() {
        var notImported = new Matches(new CatalogDemoDecks(new CatalogCards(ids -> List.of())), event -> {
        });

        assertThatThrownBy(() -> notImported.start(ID))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("Cards missing from the catalog");
        assertThatThrownBy(() -> notImported.current(ID, HOST)).hasMessage("MATCH_NOT_STARTED");
    }
}
