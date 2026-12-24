package com.pokeduelist.engine.api;

import com.pokeduelist.engine.choice.ChoiceId;
import java.util.List;

/** A player action. Who sends it is passed separately to {@link GameEngine#apply}. */
public sealed interface Command {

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
