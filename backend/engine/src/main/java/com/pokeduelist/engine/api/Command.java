package com.pokeduelist.engine.api;

import com.pokeduelist.engine.choice.ChoiceId;
import com.pokeduelist.engine.model.InstanceId;
import java.util.List;

/** A player action. Who sends it is passed separately to {@link GameEngine#apply}. */
public sealed interface Command {

    /**
     * Places the opening Pokemon face down, once per player. It carries no expected version: both players choose at
     * the same time.
     */
    record ChooseOpening(InstanceId active, List<InstanceId> bench) implements Command {

        public ChooseOpening {
            bench = List.copyOf(bench);
        }
    }

    /** Puts a Basic Pokemon from the hand on the bench. */
    record PlaceBasic(long expectedVersion, InstanceId card) implements Command {
    }

    /**
     * Attaches an Energy from the hand to a Pokemon in play.
     *
     * @param target the bottom card of the Pokemon's stack, which identifies it while it stays in play
     */
    record AttachEnergy(long expectedVersion, InstanceId card, InstanceId target) implements Command {
    }

    /** @param attackIndex position of the attack on the Active Pokemon's card, starting at 0 */
    record Attack(long expectedVersion, int attackIndex) implements Command {
    }

    /** Ends the turn without attacking. */
    record EndTurn(long expectedVersion) implements Command {
    }

    /** Answers the open choice with some of its options. */
    record ResolveChoice(long expectedVersion, ChoiceId choiceId, List<String> selection) implements Command {

        public ResolveChoice {
            selection = List.copyOf(selection);
        }
    }

    /** Forfeits the match. It carries no expected version: it cannot be applied twice. */
    record Concede() implements Command {
    }
}
