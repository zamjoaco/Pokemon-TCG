package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;
import static com.pokeduelist.engine.TestMatches.accept;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.GameSetup;
import com.pokeduelist.engine.api.PlayerSetup;
import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.api.Result;
import com.pokeduelist.engine.choice.PendingChoice;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.model.CardId;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.WinReason;
import com.pokeduelist.engine.view.ActionOption;
import com.pokeduelist.engine.view.PlayerView;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.TreeMap;
import org.junit.jupiter.api.Test;

/**
 * Whole matches played only with what a client gets: the view and the action list. Openings, choices and actions are
 * picked at random from the seed. After every step, each action on the list is checked against what {@code apply}
 * answers.
 */
class FullMatchTest {

    private static final int SEEDS = 300;
    private static final int MAX_COMMANDS = 1_000;

    private final DefaultGameEngine engine = new DefaultGameEngine(TestCards.CATALOG);

    private record Match(GameState state, List<GameEvent> events) {
    }

    @Test
    void aSeededMatchIsPlayedUntilSomeoneWins() {
        Match match = play(7);

        assertEquals(MatchStatus.FINISHED, match.state().status());
        assertTrue(match.state().result().orElseThrow().winner().isPresent());
        assertNotEquals(WinReason.CONCEDE, match.state().result().orElseThrow().reason());
        assertEquals(match, play(7));
    }

    @Test
    void manySeedsAlwaysFinishAndGoThroughEveryRule() {
        Set<EventType> seen = EnumSet.noneOf(EventType.class);
        Set<WinReason> reasons = EnumSet.noneOf(WinReason.class);
        for (long seed = 0; seed < SEEDS; seed++) {
            long current = seed;
            Match match = assertDoesNotThrow(() -> play(current), "seed " + seed);
            reasons.add(match.state().result().orElseThrow().reason());
            match.events().forEach(event -> seen.add(event.type()));
        }

        assertEquals(EnumSet.allOf(EventType.class), seen);
        assertTrue(reasons.contains(WinReason.PRIZES), reasons.toString());
    }

    private Match play(long seed) {
        // Fire hits the Grass weakness and Water its resistance. Stage 1 and Trainer cards cannot be played yet.
        var setup = new GameSetup(new MatchId("m-1"), seed,
                new PlayerSetup(ASH, deck(Map.of("fire-mon", 9, "water-mon", 9, "fire-energy", 16,
                        "water-energy", 16))),
                new PlayerSetup(GARY, deck(Map.of("grass-mon", 18, "grass-energy", 32))));
        var random = new Random(seed);
        var started = (Accepted) engine.start(setup);
        GameState state = started.state();
        List<GameEvent> events = new ArrayList<>(started.events());

        for (int i = 0; state.status() != MatchStatus.FINISHED; i++) {
            assertTrue(i < MAX_COMMANDS, "the match does not end");
            PlayerId by = whoActs(state);
            Accepted accepted = accept(engine, state, by, nextCommand(state, by, random));
            state = accepted.state();
            events.addAll(accepted.events());
            assertActionsMatchApply(state);
        }
        for (int seq = 0; seq < events.size(); seq++) {
            assertEquals(seq, events.get(seq).seq());
        }
        return new Match(state, events);
    }

    /** The given cards plus two EX, four Double Colorless Energy, two Stage 1 and two Trainers: sixty in total. */
    private static List<CardId> deck(Map<String, Integer> own) {
        Map<String, Integer> counts = new TreeMap<>(own);
        counts.putAll(Map.of("ex-mon", 2, "double-energy", 4, "stage-one", 2, "trainer", 2));
        return counts.entrySet().stream()
                .flatMap(entry -> Collections.nCopies(entry.getValue(), new CardId(entry.getKey())).stream())
                .toList();
    }

    private static PlayerId whoActs(GameState state) {
        if (!state.pending().isEmpty()) {
            return state.pending().get(0).chooser();
        }
        if (state.status() == MatchStatus.SETUP) {
            return state.first().active().isEmpty() ? ASH : GARY;
        }
        return state.turn().orElseThrow().current();
    }

    /** Never concedes, so matches are decided by the rules. {@code assertActionsMatchApply} still covers it. */
    private Command nextCommand(GameState state, PlayerId by, Random random) {
        PlayerView view = engine.view(state, by);
        if (view.choice().isPresent()) {
            PendingChoice choice = view.choice().get().details().orElseThrow();
            return new Command.ResolveChoice(view.version(), choice.id(), List.of(pick(choice.options(), random)));
        }
        if (view.status() == MatchStatus.SETUP) {
            List<InstanceId> basics = new ArrayList<>(view.own().hand().stream()
                    .filter(card -> TestCards.CATALOG.isBasicPokemon(card.cardId()))
                    .map(CardInstance::instanceId)
                    .toList());
            Collections.shuffle(basics, random);
            int benched = random.nextInt(Math.min(basics.size(), PlayerState.MAX_BENCH + 1));
            return new Command.ChooseOpening(basics.get(0), basics.subList(1, 1 + benched));
        }
        return pick(engine.legalActions(state, by).stream()
                .filter(option -> option.blockedBy().isEmpty())
                .map(ActionOption::command)
                .filter(command -> !(command instanceof Command.Concede))
                .toList(), random);
    }

    private static <T> T pick(List<T> options, Random random) {
        return options.get(random.nextInt(options.size()));
    }

    private void assertActionsMatchApply(GameState state) {
        for (PlayerId player : List.of(ASH, GARY)) {
            for (ActionOption option : engine.legalActions(state, player)) {
                Result result = engine.apply(state, player, option.command());
                if (option.blockedBy().isEmpty()) {
                    assertInstanceOf(Accepted.class, result, option.toString());
                } else {
                    assertEquals(new Rejected(option.blockedBy().get(), option.details()), result, option.toString());
                }
            }
        }
    }
}
