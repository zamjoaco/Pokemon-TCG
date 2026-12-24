package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;
import static com.pokeduelist.engine.TestMatches.accept;
import static com.pokeduelist.engine.TestMatches.assertRejected;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.PokemonInPlay;
import com.pokeduelist.engine.view.ActionOption;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class MainPhaseTest {

    private final DefaultGameEngine engine = new DefaultGameEngine(TestCards.CATALOG);

    @Test
    void placesABasicOnTheBench() {
        GameState state = Board.of(3, Board.active("grass-mon").hand("fire-mon"), Board.active("fire-mon"));
        CardInstance card = state.first().hand().get(0);

        Accepted accepted = accept(engine, state, ASH, new Command.PlaceBasic(10, card.instanceId()));

        PokemonInPlay placed = accepted.state().first().bench().get(0);
        assertEquals(List.of(card), placed.stack());
        assertEquals(3, placed.enteredPlayOnTurn());
        assertEquals(List.of(), accepted.state().first().hand());
        assertEquals(EventType.POKEMON_PLACED, accepted.events().get(0).type());
        assertEquals(Optional.of(accepted.events().get(0)), accepted.events().get(0).visibleTo(GARY));
    }

    @Test
    void aBenchOfFiveTakesNoMore() {
        GameState state = Board.of(3, Board.active("grass-mon")
                .bench("fire-mon", "fire-mon", "fire-mon", "fire-mon", "fire-mon")
                .hand("fire-mon"), Board.active("fire-mon"));
        var command = new Command.PlaceBasic(10, state.first().hand().get(0).instanceId());

        assertRejected(RejectionCode.BENCH_FULL, engine, state, ASH, command);
        assertEquals(new ActionOption(command, Optional.of(RejectionCode.BENCH_FULL), Map.of()),
                engine.legalActions(state, ASH).get(0));
    }

    @Test
    void onlyBasicsFromTheHandCanBePlaced() {
        GameState state = Board.of(3, Board.active("grass-mon").hand("stage-one", "grass-energy", "trainer"),
                Board.active("fire-mon").hand("fire-mon"));

        for (CardInstance card : state.first().hand()) {
            assertRejected(RejectionCode.NOT_A_BASIC, engine, state, ASH,
                    new Command.PlaceBasic(10, card.instanceId()));
        }
        assertRejected(RejectionCode.CARD_NOT_IN_HAND, engine, state, ASH,
                new Command.PlaceBasic(10, state.second().hand().get(0).instanceId()));
    }

    @Test
    void attachesOneEnergyPerTurn() {
        GameState state = Board.of(3,
                Board.active("grass-mon").bench("fire-mon").hand("grass-energy", "fire-energy"),
                Board.active("fire-mon"));
        InstanceId target = state.first().bench().get(0).id();
        CardInstance energy = state.first().hand().get(0);

        Accepted accepted = accept(engine, state, ASH, new Command.AttachEnergy(10, energy.instanceId(), target));

        GameState next = accepted.state();
        assertEquals(List.of(energy), next.first().bench().get(0).energy());
        assertTrue(next.turn().orElseThrow().flags().energyAttached());
        GameEvent event = accepted.events().get(0);
        assertEquals(Map.of("card", energy, "target", target), event.payload());
        assertRejected(RejectionCode.ENERGY_ALREADY_ATTACHED, engine, next, ASH,
                new Command.AttachEnergy(11, next.first().hand().get(0).instanceId(), target));
        GameState afterTwoTurns = accept(engine, accept(engine, next, ASH, new Command.EndTurn(11)).state(), GARY,
                new Command.EndTurn(12)).state();
        accept(engine, afterTwoTurns, ASH,
                new Command.AttachEnergy(13, afterTwoTurns.first().hand().get(0).instanceId(), target));
    }

    @Test
    void energyGoesOnlyFromTheHandToAnOwnPokemonInPlay() {
        GameState state = Board.of(3, Board.active("grass-mon").hand("grass-energy", "fire-mon"),
                Board.active("fire-mon"));
        InstanceId energy = state.first().hand().get(0).instanceId();
        InstanceId own = state.first().active().orElseThrow().id();

        assertRejected(RejectionCode.NOT_AN_ENERGY, engine, state, ASH,
                new Command.AttachEnergy(10, state.first().hand().get(1).instanceId(), own));
        assertRejected(RejectionCode.INVALID_TARGET, engine, state, ASH,
                new Command.AttachEnergy(10, energy, state.second().active().orElseThrow().id()));
        assertRejected(RejectionCode.CARD_NOT_IN_HAND, engine, state, ASH,
                new Command.AttachEnergy(10, own, own));
        assertEquals(List.of(state.first().active().orElseThrow().withEnergy(state.first().hand().get(0))),
                accept(engine, state, ASH, new Command.AttachEnergy(10, energy, own)).state().first().inPlay());
    }

    @Test
    void offersEveryPlacementAndAttachment() {
        GameState state = Board.of(3, Board.active("grass-mon").bench("fire-mon").hand("grass-energy", "water-mon"),
                Board.active("fire-mon"));
        InstanceId energy = state.first().hand().get(0).instanceId();

        List<Command> offered = engine.legalActions(state, ASH).stream().map(ActionOption::command).toList();

        assertEquals(List.of(
                new Command.PlaceBasic(10, state.first().hand().get(1).instanceId()),
                new Command.AttachEnergy(10, energy, state.first().active().orElseThrow().id()),
                new Command.AttachEnergy(10, energy, state.first().bench().get(0).id()),
                new Command.Attack(10, 0),
                new Command.Attack(10, 1),
                new Command.Attack(10, 2),
                new Command.EndTurn(10),
                new Command.Concede()), offered);
        assertEquals(List.of(new ActionOption(new Command.Concede())), engine.legalActions(state, GARY));
    }
}
