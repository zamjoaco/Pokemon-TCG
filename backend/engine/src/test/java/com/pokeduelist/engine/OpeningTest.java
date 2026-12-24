package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;
import static com.pokeduelist.engine.TestMatches.accept;
import static com.pokeduelist.engine.TestMatches.assertRejected;
import static com.pokeduelist.engine.TestMatches.opening;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.TurnFlags;
import com.pokeduelist.engine.model.TurnPhase;
import com.pokeduelist.engine.model.TurnState;
import com.pokeduelist.engine.view.PlayerView;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;

class OpeningTest {

    private final DefaultGameEngine engine = TestMatches.engine();
    private final GameState setup = TestMatches.started(42).state();

    @Test
    void placesOneActiveAndUpToFiveBenchFaceDown() {
        Command.ChooseOpening command = opening(setup.first(), 5);

        Accepted accepted = accept(engine, setup, ASH, command);

        PlayerState ash = accepted.state().first();
        assertEquals(command.active(), ash.active().orElseThrow().stack().get(0).instanceId());
        assertEquals(command.bench(), ash.bench().stream().map(p -> p.stack().get(0).instanceId()).toList());
        assertEquals(1, ash.hand().size());
        assertEquals(MatchStatus.SETUP, accepted.state().status());
        assertEquals(List.of(), ash.prizes());
        assertEquals(List.of(EventType.OPENING_PLACED), types(accepted));
        assertEquals(Map.of("count", 6), accepted.events().get(0).visibleTo(GARY).orElseThrow().payload());
    }

    @Test
    void theOpponentSeesOnlyHowManyCardsWerePlaced() {
        GameState placed = accept(engine, setup, ASH, opening(setup.first(), 2)).state();

        PlayerView gary = engine.view(placed, GARY);

        assertEquals(Optional.empty(), gary.opponent().active());
        assertEquals(List.of(), gary.opponent().bench());
        assertEquals(3, gary.opponent().faceDownCount());
        String seen = gary.toString();
        for (var pokemon : placed.first().bench()) {
            assertFalse(seen.contains(pokemon.stack().get(0).toString()));
        }
        assertFalse(seen.contains(placed.first().active().orElseThrow().stack().get(0).toString()));
    }

    @Test
    void aPlayerChoosesOnlyOnce() {
        GameState placed = accept(engine, setup, ASH, opening(setup.first(), 0)).state();

        assertRejected(RejectionCode.OPENING_ALREADY_CHOSEN, engine, placed, ASH, opening(placed.first(), 0));
        GameState active = accept(engine, placed, GARY, opening(placed.second(), 0)).state();
        assertRejected(RejectionCode.OPENING_ALREADY_CHOSEN, engine, active, GARY, opening(active.second(), 0));
    }

    @Test
    void rejectsCardsThatCannotBePlaced() {
        List<InstanceId> hand = setup.first().hand().stream().map(CardInstance::instanceId).toList();

        assertRejected(RejectionCode.BENCH_FULL, engine, setup, ASH,
                new Command.ChooseOpening(hand.get(0), hand.subList(1, 7)));
        assertRejected(RejectionCode.INVALID_SELECTION, engine, setup, ASH,
                new Command.ChooseOpening(hand.get(0), List.of(hand.get(0))));
        assertRejected(RejectionCode.CARD_NOT_IN_HAND, engine, setup, ASH,
                new Command.ChooseOpening(setup.first().deck().get(0).instanceId(), List.of()));
        assertRejected(RejectionCode.CARD_NOT_IN_HAND, engine, setup, ASH,
                new Command.ChooseOpening(setup.second().hand().get(0).instanceId(), List.of()));
    }

    @Test
    void rejectsANonBasic() {
        // Only one card of Ash's opening hand with this seed is a Basic.
        CardCatalog oneBasic =
                TestCards.basicsWhere(card -> card.value().startsWith("g-") || card.value().equals("a-60"));
        var strict = new DefaultGameEngine(oneBasic);
        GameState state = ((Accepted) strict.start(TestMatches.setup(42))).state();
        if (!state.pending().isEmpty()) {
            state = accept(strict, state, GARY, new Command.ResolveChoice(0, state.pending().get(0).id(),
                    List.of("0"))).state();
        }

        assertRejected(RejectionCode.NOT_A_BASIC, strict, state, ASH,
                new Command.ChooseOpening(state.first().hand().get(1).instanceId(), List.of()));
    }

    @Test
    void cannotPlaceWhileAChoiceIsOpen() {
        CardCatalog onlyAshMulligans =
                TestCards.basicsWhere(card -> card.value().startsWith("g-") || card.value().equals("a-1"));
        var strict = new DefaultGameEngine(onlyAshMulligans);
        GameState state = ((Accepted) strict.start(TestMatches.setup(42))).state();

        assertFalse(state.pending().isEmpty());
        assertRejected(RejectionCode.CHOICE_PENDING, strict, state, GARY, opening(state.second(), 0));
        assertRejected(RejectionCode.CHOICE_PENDING, strict, state, ASH,
                new Command.ChooseOpening(state.first().hand().get(0).instanceId(), List.of()));
    }

    @Test
    void theSecondOpeningPutsPrizesFlipsTheCoinAndStartsTheTurn() {
        GameState placed = accept(engine, setup, ASH, opening(setup.first(), 2)).state();

        Accepted accepted = accept(engine, placed, GARY, opening(placed.second(), 1));

        GameState state = accepted.state();
        assertEquals(MatchStatus.ACTIVE, state.status());
        for (PlayerState player : List.of(state.first(), state.second())) {
            assertEquals(6, player.prizes().size());
        }
        assertEquals(placed.first().deck().subList(0, 6), state.first().prizes());
        assertEquals(List.of(EventType.OPENING_PLACED, EventType.POKEMON_REVEALED, EventType.POKEMON_REVEALED,
                EventType.COIN_FLIPPED, EventType.TURN_STARTED, EventType.PHASE_CHANGED), types(accepted));
        boolean heads = (boolean) accepted.events().get(3).payload().get("heads");
        TurnState turn = state.turn().orElseThrow();
        assertEquals(new TurnState(1, heads ? ASH : GARY, TurnPhase.MAIN, TurnFlags.NONE), turn);
        assertEquals(state.first().bench(), engine.view(state, GARY).opponent().bench());
        assertEquals(6, engine.view(state, ASH).opponent().prizeCount());
        assertEquals(LongStream.range(placed.nextEventSeq(), state.nextEventSeq()).boxed().toList(),
                accepted.events().stream().map(GameEvent::seq).toList());
    }

    @Test
    void theCoinDecidesBothWaysAndIsReproducible() {
        Set<Object> starters = new HashSet<>();
        for (long seed = 0; seed < 20; seed++) {
            GameState state = TestMatches.active(engine, seed);
            assertEquals(state, TestMatches.active(engine, seed));
            starters.add(state.turn().orElseThrow().current());
        }

        assertTrue(starters.containsAll(List.of(ASH, GARY)));
    }

    private static List<EventType> types(Accepted accepted) {
        return accepted.events().stream().map(GameEvent::type).toList();
    }
}
