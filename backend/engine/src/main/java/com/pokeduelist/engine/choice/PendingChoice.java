package com.pokeduelist.engine.choice;

import com.pokeduelist.engine.model.PlayerId;
import java.util.List;
import java.util.Set;

/**
 * A decision the match waits for.
 *
 * @param options everything that can be chosen; an answer is checked against this list only
 * @param min smallest number of options to select
 * @param max largest number of options to select
 */
public record PendingChoice(ChoiceId id, PlayerId chooser, ChoiceKind kind, List<String> options, int min, int max) {

    public PendingChoice {
        options = List.copyOf(options);
    }

    public boolean accepts(List<String> selection) {
        return selection.size() >= min
                && selection.size() <= max
                && Set.copyOf(selection).size() == selection.size()
                && options.containsAll(selection);
    }
}
