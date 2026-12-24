package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;
import static com.pokeduelist.engine.TestMatches.accept;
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
import com.pokeduelist.engine.model.WinReason;
import com.pokeduelist.engine.view.ActionOption;
import com.pokeduelist.engine.view.PlayerView;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;

/**
 * Whole matches played only with what a client gets: the view and the action list. After every step, each action on
 * the list is checked against what {@code apply} answers.
 */
class FullMatchTest {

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
        for (long seed = 0; seed < 40; seed++) {
            Match match = play(seed);
            reasons.add(match.state().result().orElseThrow().reason());
            match.events().forEach(event -> seen.add(event.type()));
        }

        assertEquals(EnumSet.allOf(EventType.class), seen);
        assertTrue(reasons.contains(WinReason.PRIZES), reasons.toString());
    }

    private Match play(long seed) {
        var setup = new GameSetup(new MatchId("m-1"), seed,
                new PlayerSetup(ASH, deck("fire-mon", "fire-energy")),
                new PlayerSetup(GARY, deck("grass-mon", "grass-energy")));
        var started = (Accepted) engine.start(setup);
        GameState state = started.state();
        List<GameEvent> events = new ArrayList<>(started.events());

        for (int i = 0; state.status() != MatchStatus.FINISHED; i++) {
            assertTrue(i < MAX_COMMANDS, "the match does not end");
            PlayerId by = whoActs(state);
            Accepted accepted = accept(engine, state, by, nextCommand(state, by));
            state = accepted.state();
            events.addAll(accepted.events());
            assertActionsMatchApply(state);
        }
        for (int seq = 0; seq < events.size(); seq++) {
            assertEquals(seq, events.get(seq).seq());
        }
        return new Match(state, events);
    }

    /** Twenty Basics, two of them EX, and forty Energy. */
    private static List<CardId> deck(String pokemon, String energy) {
        List<CardId> deck = new ArrayList<>(Collections.nCopies(2, new CardId("ex-mon")));
        deck.addAll(Collections.nCopies(18, new CardId(pokemon)));
        deck.addAll(Collections.nCopies(40, new CardId(energy)));
        return deck;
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

    private Command nextCommand(GameState state, PlayerId by) {
        PlayerView view = engine.view(state, by);
        if (view.choice().isPresent()) {
            PendingChoice choice = view.choice().get().details().orElseThrow();
            return new Command.ResolveChoice(view.version(), choice.id(),
                    List.of(choice.options().get(choice.options().size() - 1)));
        }
        if (view.status() == MatchStatus.SETUP) {
            List<InstanceId> basics = view.own().hand().stream()
                    .filter(card -> TestCards.CATALOG.isBasicPokemon(card.cardId()))
                    .map(CardInstance::instanceId)
                    .toList();
            return new Command.ChooseOpening(basics.get(0), basics.subList(1, Math.min(basics.size(), 3)));
        }
        List<Command> available = engine.legalActions(state, by).stream()
                .filter(option -> option.blockedBy().isEmpty())
                .map(ActionOption::command)
                .toList();
        Optional<InstanceId> active = view.own().active().map(pokemon -> pokemon.id());
        return available.stream()
                .filter(command -> command instanceof Command.AttachEnergy attach
                        && Optional.of(attach.target()).equals(active))
                .findFirst()
                .or(() -> available.stream().filter(command -> command instanceof Command.PlaceBasic
                        && view.own().bench().size() < 2).findFirst())
                .or(() -> available.stream().filter(Command.Attack.class::isInstance).findFirst())
                .orElseGet(() -> new Command.EndTurn(view.version()));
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
