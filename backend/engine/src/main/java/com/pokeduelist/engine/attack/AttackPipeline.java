package com.pokeduelist.engine.attack;

import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.card.Attack;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.card.PokemonCard;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PokemonInPlay;
import com.pokeduelist.engine.model.TurnPhase;
import com.pokeduelist.engine.model.TurnState;
import com.pokeduelist.engine.rules.Draft;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Runs the attack steps in order. Ending the turn is up to the caller. */
public final class AttackPipeline {

    private final CardCatalog catalog;
    private final List<AttackStep> steps;

    public AttackPipeline(CardCatalog catalog) {
        this.catalog = catalog;
        this.steps = List.of(new EnergyRequirementStep(catalog), new DamageStep(catalog));
    }

    /** Leaves the turn in the attack phase. A rejection means the draft must be discarded. */
    public Optional<Rejected> resolve(Draft draft, PlayerId attacker, Command.Attack command) {
        PokemonInPlay pokemon = draft.player(attacker).active().orElseThrow();
        PokemonCard card = (PokemonCard) catalog.card(pokemon.card().cardId());
        Attack attack = card.attacks().get(command.attackIndex());

        TurnState turn = draft.turn().orElseThrow();
        draft.turn(new TurnState(turn.number(), turn.current(), TurnPhase.ATTACK, turn.flags()));
        draft.emit(attacker, EventType.ATTACK_DECLARED, Map.of("attacker", pokemon.id(), "attack", attack.name()));

        var context = new AttackContext(draft, attacker, pokemon, card, attack);
        for (AttackStep step : steps) {
            Optional<Rejected> stop = step.run(context);
            if (stop.isPresent()) {
                return stop;
            }
        }
        return Optional.empty();
    }
}
