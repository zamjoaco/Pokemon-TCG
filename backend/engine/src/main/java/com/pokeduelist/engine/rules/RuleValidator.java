package com.pokeduelist.engine.rules;

import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PlayerState;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * Says whether a player may do something in a state, without changing it. The same answer is used to reject a
 * command and to block it in the action list.
 */
public final class RuleValidator {

    private final CardCatalog catalog;

    public RuleValidator(CardCatalog catalog) {
        this.catalog = Objects.requireNonNull(catalog);
    }

    public Optional<Rejected> checkOpening(GameState state, PlayerId by, Command.ChooseOpening opening) {
        if (!state.pending().isEmpty()) {
            return rejected(RejectionCode.CHOICE_PENDING);
        }
        PlayerState player = state.first().id().equals(by) ? state.first() : state.second();
        if (state.status() != MatchStatus.SETUP || player.active().isPresent()) {
            return rejected(RejectionCode.OPENING_ALREADY_CHOSEN);
        }
        if (opening.bench().size() > PlayerState.MAX_BENCH) {
            return rejected(RejectionCode.BENCH_FULL);
        }
        List<InstanceId> chosen = new ArrayList<>(opening.bench());
        chosen.add(opening.active());
        if (new HashSet<>(chosen).size() != chosen.size()) {
            return rejected(RejectionCode.INVALID_SELECTION);
        }
        for (InstanceId id : chosen) {
            Optional<CardInstance> card = player.cardInHand(id);
            if (card.isEmpty()) {
                return rejected(RejectionCode.CARD_NOT_IN_HAND);
            }
            if (!catalog.isBasicPokemon(card.get().cardId())) {
                return rejected(RejectionCode.NOT_A_BASIC);
            }
        }
        return Optional.empty();
    }

    private static Optional<Rejected> rejected(RejectionCode code) {
        return Optional.of(new Rejected(code, Map.of()));
    }
}
