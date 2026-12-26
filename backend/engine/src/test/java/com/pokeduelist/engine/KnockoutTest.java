package com.pokeduelist.engine;

import static com.pokeduelist.engine.TestMatches.ASH;
import static com.pokeduelist.engine.TestMatches.GARY;
import static com.pokeduelist.engine.TestMatches.accept;
import static com.pokeduelist.engine.TestMatches.assertRejected;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.choice.ChoiceId;
import com.pokeduelist.engine.choice.ChoiceKind;
import com.pokeduelist.engine.choice.PendingChoice;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.TurnPhase;
import com.pokeduelist.engine.view.ActionOption;
import com.pokeduelist.engine.view.PlayerView;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class KnockoutTest {

    private final DefaultGameEngine engine = new DefaultGameEngine(TestCards.CATALOG);

    /** Ash's Crush knocks anything out; Gary has two benched Pokemon. */
    private final GameState state = Board.of(3, Board.active("ex-mon").energy("grass-energy"),
            Board.active("water-mon").energy("water-energy").bench("fire-mon", "grass-mon"));

    @Test
    void discardsThePokemonAndGivesAPrize() {
        Accepted accepted = accept(engine, state, ASH, new Command.Attack(10, 0));

        GameState next = accepted.state();
        assertEquals(Optional.empty(), next.second().active());
        List<CardInstance> discarded = List.of(state.second().active().orElseThrow().card(),
                state.second().active().orElseThrow().energy().get(0));
        assertEquals(discarded, next.second().discard().subList(state.second().discard().size(),
                next.second().discard().size()));
        assertEquals(5, next.first().prizes().size());
        assertEquals(List.of(state.first().prizes().get(0)), next.first().hand());
        assertEquals(List.of(EventType.ATTACK_DECLARED, EventType.DAMAGE_DEALT, EventType.KNOCKED_OUT,
                EventType.PRIZE_TAKEN, EventType.CHOICE_REQUESTED), types(accepted));
        assertEquals(Map.of("count", 1), accepted.events().get(3).visibleTo(GARY).orElseThrow().payload());
        assertFalse(engine.view(next, GARY).toString().contains(state.first().prizes().get(0).toString()));
    }

    @Test
    void theOwnerChoosesTheNewActiveAndThenTheTurnEnds() {
        GameState paused = accept(engine, state, ASH, new Command.Attack(10, 0)).state();
        PendingChoice choice = paused.pending().get(0);

        assertEquals(new PendingChoice(new ChoiceId("p2-promote-11"), GARY, ChoiceKind.PROMOTE_ACTIVE,
                state.second().bench().stream().map(p -> p.id().value()).toList(), 1, 1), choice);
        assertEquals(TurnPhase.ATTACK, paused.turn().orElseThrow().phase());
        assertEquals(Optional.of(new PlayerView.Choice(ChoiceKind.PROMOTE_ACTIVE, Optional.empty())),
                engine.view(paused, ASH).choice());
        for (var player : List.of(ASH, GARY)) {
            assertEquals(List.of(new ActionOption(new Command.Concede())), engine.legalActions(paused, player));
        }
        assertRejected(RejectionCode.CHOICE_PENDING, engine, paused, ASH, new Command.EndTurn(11));
        assertRejected(RejectionCode.NOT_YOUR_CHOICE, engine, paused, ASH,
                new Command.ResolveChoice(11, choice.id(), List.of(choice.options().get(0))));
        assertRejected(RejectionCode.INVALID_SELECTION, engine, paused, GARY,
                new Command.ResolveChoice(11, choice.id(), List.of("p1-1")));

        Accepted accepted = accept(engine, paused, GARY,
                new Command.ResolveChoice(11, choice.id(), List.of(choice.options().get(1))));

        PlayerState gary = accepted.state().second();
        assertEquals(state.second().bench().get(1), gary.active().orElseThrow());
        assertEquals(List.of(state.second().bench().get(0)), gary.bench());
        assertEquals(GARY, accepted.state().turn().orElseThrow().current());
        assertEquals(List.of(EventType.CHOICE_RESOLVED, EventType.ACTIVE_PROMOTED, EventType.TURN_ENDED,
                EventType.TURN_STARTED, EventType.CARDS_DRAWN, EventType.PHASE_CHANGED), types(accepted));
    }

    @Test
    void anExPokemonGivesTwoPrizes() {
        GameState almost = Board.of(3, Board.active("grass-mon").energy("grass-energy"),
                Board.active("ex-mon").damage(16).bench("fire-mon"));

        GameState next = accept(engine, almost, ASH, new Command.Attack(10, 0)).state();

        assertEquals(4, next.first().prizes().size());
        assertEquals(2, next.first().hand().size());
    }

    @Test
    void damageBelowTheHpKnocksNobodyOut() {
        GameState tough = Board.of(3, Board.active("grass-mon").energy("grass-energy"),
                Board.active("water-mon").damage(3).bench("fire-mon"));

        GameState next = accept(engine, tough, ASH, new Command.Attack(10, 0)).state();

        assertEquals(5, next.second().active().orElseThrow().damageCounters());
        assertEquals(6, next.first().prizes().size());
        assertEquals(List.of(), next.pending());
    }

    private static List<EventType> types(Accepted accepted) {
        return accepted.events().stream().map(GameEvent::type).toList();
    }
}
