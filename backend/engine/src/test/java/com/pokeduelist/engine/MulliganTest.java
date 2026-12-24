package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.api.Result;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.choice.ChoiceId;
import com.pokeduelist.engine.choice.ChoiceKind;
import com.pokeduelist.engine.choice.PendingChoice;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.event.Visibility;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.SetupState;
import com.pokeduelist.engine.view.PlayerView;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.IntStream;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;

class MulliganTest {

    /** One Basic per deck: both players take several mulligans. */
    private static final CardCatalog ONE_BASIC_EACH = TestCards.basicsWhere(card -> card.value().endsWith("-1"));

    /** Every card of Gary is a Basic and Ash has one: only Ash takes mulligans. */
    private static final CardCatalog ONLY_ASH_MULLIGANS =
            TestCards.basicsWhere(card -> card.value().startsWith("g-") || card.value().equals("a-1"));

    /** With {@link #ONE_BASIC_EACH}, both players take more than one mulligan. */
    private static final long BOTH_SEED = 1;

    private static Accepted start(CardCatalog catalog, long seed) {
        var started = (Accepted) new DefaultGameEngine(catalog).start(TestMatches.setup(seed));
        GameStateInvariants.check(started.state());
        return started;
    }

    @Test
    void sameSeedAndSetupGiveIdenticalMulligans() {
        Accepted first = start(ONE_BASIC_EACH, BOTH_SEED);

        assertTrue(first.state().setup().firstMulligans() > 1);
        assertTrue(first.state().setup().secondMulligans() > 1);
        assertEquals(first, start(ONE_BASIC_EACH, BOTH_SEED));
    }

    @Test
    void bothHandsEndWithABasicAndEveryMulliganIsShown() {
        var engine = new DefaultGameEngine(ONE_BASIC_EACH);
        for (long seed = 0; seed < 20; seed++) {
            Accepted started = start(ONE_BASIC_EACH, seed);
            GameState state = started.state();

            assertEquals(MatchStatus.SETUP, state.status());
            for (PlayerState player : List.of(state.first(), state.second())) {
                assertEquals(7, player.hand().size());
                assertTrue(player.hand().stream().anyMatch(card -> ONE_BASIC_EACH.isBasicPokemon(card.cardId())));
            }
            assertEquals(state.setup().firstMulligans(), mulligans(started, ASH).size());
            assertEquals(state.setup().secondMulligans(), mulligans(started, GARY).size());
            assertEquals(LongStream.range(0, state.nextEventSeq()).boxed().toList(),
                    started.events().stream().map(GameEvent::seq).toList());
            assertEquals(7, engine.view(state, ASH).opponent().handCount());
        }
    }

    @Test
    void aMulliganShowsTheHandWithoutBasicsToBothPlayers() {
        Accepted started = start(ONLY_ASH_MULLIGANS, 42);
        List<GameEvent> shown = mulligans(started, ASH);

        assertFalse(shown.isEmpty());
        for (GameEvent event : shown) {
            assertEquals(Visibility.PUBLIC, event.visibility());
            assertEquals(Optional.of(event), event.visibleTo(GARY));
            List<?> cards = (List<?>) event.payload().get("cards");
            assertEquals(7, cards.size());
            assertTrue(cards.stream()
                    .noneMatch(card -> ONLY_ASH_MULLIGANS.isBasicPokemon(((CardInstance) card).cardId())));
        }
        assertEquals(new SetupState(shown.size(), 0), started.state().setup());
    }

    @Test
    void onlyTheFirstPlayerDrawsWhenOnlyTheSecondOneMulligans() {
        CardCatalog onlyGaryMulligans =
                TestCards.basicsWhere(card -> card.value().startsWith("a-") || card.value().equals("g-1"));
        var engine = new DefaultGameEngine(onlyGaryMulligans);
        GameState state = start(onlyGaryMulligans, BOTH_SEED).state();
        int mulligans = state.setup().secondMulligans();

        assertTrue(mulligans > 0);
        assertEquals(new SetupState(0, mulligans), state.setup());
        assertEquals(List.of(ASH), state.pending().stream().map(PendingChoice::chooser).toList());
        assertEquals(mulligans + 1, state.pending().get(0).options().size());
        Accepted accepted = resolve(engine, state, ASH, Integer.toString(mulligans));
        assertEquals(List.of(), accepted.state().pending());
        assertEquals(7 + mulligans, accepted.state().first().hand().size());
        assertEquals(state.second(), accepted.state().second());
    }

    @Test
    void aDeckWithoutBasicsIsInvalidInput() {
        var engine = new DefaultGameEngine(TestCards.basicsWhere(card -> card.value().startsWith("a-")));
        var other = new DefaultGameEngine(TestCards.basicsWhere(card -> card.value().startsWith("g-")));

        assertThrows(IllegalArgumentException.class, () -> engine.start(TestMatches.setup(1)));
        assertThrows(IllegalArgumentException.class, () -> other.start(TestMatches.setup(1)));
    }

    @Test
    void noMulligansMeansNoChoice() {
        GameState state = TestMatches.started(42).state();

        assertEquals(List.of(), state.pending());
        assertEquals(new SetupState(0, 0), state.setup());
        assertEquals(Optional.empty(), TestMatches.engine().view(state, ASH).choice());
        assertRejected(RejectionCode.NOT_YOUR_CHOICE, TestMatches.engine(), state, ASH,
                new Command.ResolveChoice(0, new ChoiceId("p1-extra-draws"), List.of("0")));
    }

    @Test
    void theOpponentOfAMulliganMayDrawFromZeroToThatManyCards() {
        var engine = new DefaultGameEngine(ONLY_ASH_MULLIGANS);
        Accepted started = start(ONLY_ASH_MULLIGANS, 42);
        GameState state = started.state();
        int mulligans = state.setup().firstMulligans();
        PendingChoice choice = state.pending().get(0);

        assertEquals(1, state.pending().size());
        assertEquals(GARY, choice.chooser());
        assertEquals(ChoiceKind.EXTRA_DRAWS, choice.kind());
        assertEquals(IntStream.rangeClosed(0, mulligans).mapToObj(Integer::toString).toList(), choice.options());
        assertEquals(EventType.CHOICE_REQUESTED, started.events().get(started.events().size() - 1).type());
        for (int count = 0; count <= mulligans; count++) {
            Accepted accepted = resolve(engine, state, GARY, Integer.toString(count));

            PlayerState gary = accepted.state().second();
            assertEquals(state.second().deck().subList(0, count), gary.hand().subList(7, gary.hand().size()));
            assertEquals(53 - count, gary.deck().size());
            assertEquals(1, accepted.state().version());
            assertEquals(MatchStatus.SETUP, accepted.state().status());
            assertEquals(List.of(), accepted.state().pending());
            assertEquals(List.of(EventType.CHOICE_RESOLVED, EventType.CARDS_DRAWN),
                    accepted.events().stream().map(GameEvent::type).toList());
            assertEquals(state.nextEventSeq() + 2, accepted.state().nextEventSeq());
            GameEvent draw = accepted.events().get(1);
            assertEquals(Map.of("cards", state.second().deck().subList(0, count), "count", count),
                    draw.visibleTo(GARY).orElseThrow().payload());
            assertEquals(Map.of("count", count), draw.visibleTo(ASH).orElseThrow().payload());
        }
    }

    @Test
    void extraDrawsAlwaysLeaveEnoughCardsForThePrizes() {
        var engine = new DefaultGameEngine(ONLY_ASH_MULLIGANS);
        // A one-Basic deck sometimes takes more than 47 mulligans, the most that leaves 6 cards.
        GameState state = LongStream.range(0, 20_000)
                .mapToObj(seed -> ((Accepted) engine.start(TestMatches.setup(seed))).state())
                .filter(started -> started.setup().firstMulligans() > 47)
                .findFirst()
                .orElseThrow();

        assertEquals(48, state.pending().get(0).options().size());
        PlayerState gary = resolve(engine, state, GARY, "47").state().second();
        assertEquals(6, gary.deck().size());
        assertEquals(54, gary.hand().size());
    }

    @Test
    void invalidAnswersAreRejectedAndChangeNothing() {
        var engine = new DefaultGameEngine(ONLY_ASH_MULLIGANS);
        GameState state = start(ONLY_ASH_MULLIGANS, 42).state();
        ChoiceId id = state.pending().get(0).id();
        String tooMany = Integer.toString(state.setup().firstMulligans() + 1);

        for (List<String> selection : List.of(List.<String>of(), List.of(tooMany), List.of("-1"), List.of("x"),
                List.of("0", "1"), List.of("0", "0"))) {
            assertRejected(RejectionCode.INVALID_SELECTION, engine, state, GARY,
                    new Command.ResolveChoice(0, id, selection));
        }
        assertRejected(RejectionCode.STALE_VERSION, engine, state, GARY,
                new Command.ResolveChoice(1, id, List.of("0")));
        assertRejected(RejectionCode.NOT_YOUR_CHOICE, engine, state, ASH,
                new Command.ResolveChoice(0, id, List.of("0")));
        assertRejected(RejectionCode.NOT_YOUR_CHOICE, engine, state, GARY,
                new Command.ResolveChoice(0, new ChoiceId("other"), List.of("0")));
    }

    @Test
    void whenBothMulliganOnlyTheExtraOnesGiveDraws() {
        var engine = new DefaultGameEngine(ONE_BASIC_EACH);
        int choices = 0;
        for (long seed = 0; seed < 50; seed++) {
            GameState state = start(ONE_BASIC_EACH, seed).state();
            // Mulligans taken at the same time cancel out: only the difference counts.
            int extra = state.setup().secondMulligans() - state.setup().firstMulligans();
            if (extra == 0) {
                assertEquals(List.of(), state.pending());
                continue;
            }
            PendingChoice choice = state.pending().get(0);
            assertEquals(1, state.pending().size());
            assertEquals(extra > 0 ? ASH : GARY, choice.chooser());
            assertEquals(Math.abs(extra) + 1, choice.options().size());
            resolve(engine, state, choice.chooser(), Integer.toString(Math.abs(extra)));
            choices++;
        }
        assertTrue(choices > 0);
    }

    @Test
    void theSameNumberOfMulligansGivesNoDraws() {
        GameState state = LongStream.range(0, 1_000)
                .mapToObj(seed -> start(ONE_BASIC_EACH, seed).state())
                .filter(started -> started.setup().firstMulligans() > 0
                        && started.setup().firstMulligans() == started.setup().secondMulligans())
                .findFirst()
                .orElseThrow();

        assertEquals(List.of(), state.pending());
    }

    /** RNF-05 and the action panel: the view alone is enough to answer. */
    @Test
    void theChoiceCanBeAnsweredFromThePlayerView() {
        var engine = new DefaultGameEngine(ONLY_ASH_MULLIGANS);
        GameState state = start(ONLY_ASH_MULLIGANS, 42).state();
        PlayerView view = engine.view(state, GARY);
        PendingChoice choice = view.choice().orElseThrow().details().orElseThrow();

        var answer = new Command.ResolveChoice(view.version(), choice.id(), List.of(choice.options().get(0)));

        assertInstanceOf(Accepted.class, engine.apply(state, GARY, answer));
    }

    @Test
    void concedeWorksWhileAChoiceIsOpen() {
        var engine = new DefaultGameEngine(ONLY_ASH_MULLIGANS);
        GameState state = start(ONLY_ASH_MULLIGANS, 42).state();
        for (PlayerId player : List.of(ASH, GARY)) {
            var accepted = assertInstanceOf(Accepted.class, engine.apply(state, player, new Command.Concede()));

            GameStateInvariants.check(accepted.state());
            assertEquals(MatchStatus.FINISHED, accepted.state().status());
            assertEquals(List.of(), accepted.state().pending());
        }
    }

    @Test
    void onlyTheChooserSeesTheOptions() {
        var engine = new DefaultGameEngine(ONLY_ASH_MULLIGANS);
        GameState state = start(ONLY_ASH_MULLIGANS, 42).state();

        PlayerView chooser = engine.view(state, GARY);
        PlayerView other = engine.view(state, ASH);
        assertEquals(Optional.of(new PlayerView.Choice(ChoiceKind.EXTRA_DRAWS, Optional.of(state.pending().get(0)))),
                chooser.choice());
        assertEquals(Optional.of(new PlayerView.Choice(ChoiceKind.EXTRA_DRAWS, Optional.empty())), other.choice());
        assertFalse(other.toString().contains("options"));
    }

    private static List<GameEvent> mulligans(Accepted started, PlayerId player) {
        return started.events().stream()
                .filter(event -> event.type() == EventType.MULLIGAN_DECLARED)
                .filter(event -> event.actor().equals(Optional.of(player)))
                .toList();
    }

    private static Accepted resolve(DefaultGameEngine engine, GameState state, PlayerId by, String option) {
        var command = new Command.ResolveChoice(state.version(), state.pending().get(0).id(), List.of(option));
        var accepted = assertInstanceOf(Accepted.class, engine.apply(state, by, command));
        GameStateInvariants.check(accepted.state());
        return accepted;
    }

    private static void assertRejected(RejectionCode code, DefaultGameEngine engine, GameState state, PlayerId by,
            Command command) {
        Result result = engine.apply(state, by, command);

        assertEquals(code, assertInstanceOf(Rejected.class, result).code());
    }
}
