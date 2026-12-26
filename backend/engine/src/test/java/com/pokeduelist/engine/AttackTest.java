package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;
import static com.pokeduelist.engine.TestMatches.accept;
import static com.pokeduelist.engine.TestMatches.assertRejected;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.attack.MissingEnergy;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.view.ActionOption;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class AttackTest {

    private final DefaultGameEngine engine = new DefaultGameEngine(TestCards.CATALOG);

    @Test
    void dealsDamageAndEndsTheTurn() {
        GameState state = Board.of(3, Board.active("grass-mon").energy("grass-energy"), Board.active("water-mon"));

        Accepted accepted = accept(engine, state, ASH, new Command.Attack(10, 0));

        assertEquals(2, accepted.state().second().active().orElseThrow().damageCounters());
        assertEquals(GARY, accepted.state().turn().orElseThrow().current());
        assertEquals(List.of(EventType.ATTACK_DECLARED, EventType.DAMAGE_DEALT, EventType.TURN_ENDED,
                EventType.TURN_STARTED, EventType.CARDS_DRAWN, EventType.PHASE_CHANGED),
                accepted.events().stream().map(GameEvent::type).toList());
        assertEquals(Map.of("attacker", state.first().active().orElseThrow().id(), "attack", "Tackle"),
                accepted.events().get(0).payload());
        assertEquals(Map.of("target", state.second().active().orElseThrow().id(), "base", 20, "counters", 2),
                accepted.events().get(1).payload());
    }

    @Test
    void weaknessDoublesTheDamage() {
        GameState state = Board.of(3, Board.active("water-mon").energy("water-energy"), Board.active("fire-mon"));

        Accepted accepted = accept(engine, state, ASH, new Command.Attack(10, 0));

        assertEquals(2, accepted.state().second().active().orElseThrow().damageCounters());
        assertEquals(20, accepted.events().get(1).payload().get("weakness"));
    }

    @Test
    void resistanceTakesTwentyAway() {
        GameState state = Board.of(3,
                Board.active("grass-mon").energy("grass-energy", "grass-energy", "water-energy"),
                Board.active("grass-mon"));
        GameState resisted = Board.of(3, Board.active("water-mon").energy("water-energy"), Board.active("grass-mon"));

        assertEquals(5, accept(engine, state, ASH, new Command.Attack(10, 1)).state().second().active()
                .orElseThrow().damageCounters());
        Accepted accepted = accept(engine, resisted, ASH, new Command.Attack(10, 0));
        assertEquals(0, accepted.state().second().active().orElseThrow().damageCounters());
        assertEquals(0, accepted.events().get(1).payload().get("resistance"));
    }

    @Test
    void anAttackWithoutDamageStillEndsTheTurn() {
        GameState state = Board.of(3, Board.active("grass-mon"), Board.active("water-mon"));

        Accepted accepted = accept(engine, state, ASH, new Command.Attack(10, 2));

        assertEquals(GARY, accepted.state().turn().orElseThrow().current());
        assertEquals(EventType.TURN_ENDED, accepted.events().get(1).type());
    }

    @Test
    void saysWhichEnergyIsMissing() {
        GameState state = Board.of(3, Board.active("grass-mon").energy("water-energy"), Board.active("water-mon"));

        var rejected = assertInstanceOf(Rejected.class, engine.apply(state, ASH, new Command.Attack(10, 1)));

        assertEquals(RejectionCode.INSUFFICIENT_ENERGY, rejected.code());
        assertEquals(Map.of("missing", List.of(new MissingEnergy("Grass", 2))), rejected.details());
        GameState empty = Board.of(3, Board.active("grass-mon"), Board.active("water-mon"));
        assertEquals(new ActionOption(new Command.Attack(10, 0), Optional.of(RejectionCode.INSUFFICIENT_ENERGY),
                        Map.of("missing", List.of(new MissingEnergy("Colorless", 1)))),
                engine.legalActions(empty, ASH).get(0));
    }

    @Test
    void oneCardMayProvideTwoEnergies() {
        GameState state = Board.of(3, Board.active("grass-mon").energy("double-energy", "grass-energy"),
                Board.active("water-mon"));

        var rejected = assertInstanceOf(Rejected.class, engine.apply(state, ASH, new Command.Attack(10, 1)));

        assertEquals(Map.of("missing", List.of(new MissingEnergy("Grass", 1))), rejected.details());
        GameState paid = Board.of(3, Board.active("grass-mon").energy("double-energy"), Board.active("water-mon"));
        accept(engine, paid, ASH, new Command.Attack(10, 0));
    }

    @Test
    void theStarterCannotAttackOnTheFirstTurn() {
        GameState state = Board.of(1, Board.active("grass-mon").energy("grass-energy"), Board.active("water-mon"));

        assertRejected(RejectionCode.ATTACK_ON_FIRST_TURN, engine, state, ASH, new Command.Attack(10, 0));
        assertEquals(Optional.of(RejectionCode.ATTACK_ON_FIRST_TURN),
                engine.legalActions(state, ASH).get(0).blockedBy());
    }

    @Test
    void theAttackMustBeOnTheActiveCard() {
        GameState state = Board.of(3, Board.active("fire-mon").energy("fire-energy"), Board.active("water-mon"));

        assertRejected(RejectionCode.UNKNOWN_ATTACK, engine, state, ASH, new Command.Attack(10, 1));
        assertRejected(RejectionCode.UNKNOWN_ATTACK, engine, state, ASH, new Command.Attack(10, -1));
        assertRejected(RejectionCode.NOT_YOUR_TURN, engine, state, GARY, new Command.Attack(10, 0));
    }
}
