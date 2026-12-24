package com.pokeduelist.engine.rules;

import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.attack.EnergyRequirementStep;
import com.pokeduelist.engine.card.Attack;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.card.EnergyCard;
import com.pokeduelist.engine.card.PokemonCard;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.PokemonInPlay;
import com.pokeduelist.engine.model.TurnPhase;
import com.pokeduelist.engine.model.TurnState;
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

    private final EnergyRequirementStep energyRequirement;

    public RuleValidator(CardCatalog catalog) {
        this.catalog = Objects.requireNonNull(catalog);
        this.energyRequirement = new EnergyRequirementStep(catalog);
    }

    public Optional<Rejected> checkOpening(GameState state, PlayerId by, Command.ChooseOpening opening) {
        if (!state.pending().isEmpty()) {
            return rejected(RejectionCode.CHOICE_PENDING);
        }
        PlayerState player = player(state, by);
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

    /** Checks a command of the main phase: {@code PlaceBasic}, {@code AttachEnergy}, {@code Attack}, {@code EndTurn}. */
    public Optional<Rejected> check(GameState state, PlayerId by, Command command) {
        return switch (command) {
            case Command.PlaceBasic place -> checkTurn(state, by, place.expectedVersion())
                    .or(() -> checkPlaceBasic(player(state, by), place));
            case Command.AttachEnergy attach -> checkTurn(state, by, attach.expectedVersion())
                    .or(() -> checkAttachEnergy(state, player(state, by), attach));
            case Command.Attack attack -> checkTurn(state, by, attack.expectedVersion())
                    .or(() -> checkAttack(state, player(state, by), attack));
            case Command.EndTurn end -> checkTurn(state, by, end.expectedVersion());
            default -> throw new IllegalArgumentException("not a main phase command: " + command);
        };
    }

    private Optional<Rejected> checkPlaceBasic(PlayerState player, Command.PlaceBasic command) {
        Optional<CardInstance> card = player.cardInHand(command.card());
        if (card.isEmpty()) {
            return rejected(RejectionCode.CARD_NOT_IN_HAND);
        }
        if (!catalog.isBasicPokemon(card.get().cardId())) {
            return rejected(RejectionCode.NOT_A_BASIC);
        }
        return player.bench().size() < PlayerState.MAX_BENCH ? Optional.empty() : rejected(RejectionCode.BENCH_FULL);
    }

    private Optional<Rejected> checkAttachEnergy(GameState state, PlayerState player, Command.AttachEnergy command) {
        Optional<CardInstance> card = player.cardInHand(command.card());
        if (card.isEmpty()) {
            return rejected(RejectionCode.CARD_NOT_IN_HAND);
        }
        if (!(catalog.card(card.get().cardId()) instanceof EnergyCard)) {
            return rejected(RejectionCode.NOT_AN_ENERGY);
        }
        if (player.inPlay().stream().noneMatch(pokemon -> pokemon.id().equals(command.target()))) {
            return rejected(RejectionCode.INVALID_TARGET);
        }
        boolean attached = state.turn().orElseThrow().flags().energyAttached();
        return attached ? rejected(RejectionCode.ENERGY_ALREADY_ATTACHED) : Optional.empty();
    }

    private Optional<Rejected> checkAttack(GameState state, PlayerState player, Command.Attack command) {
        if (state.turn().orElseThrow().number() == 1) {
            return rejected(RejectionCode.ATTACK_ON_FIRST_TURN);
        }
        Optional<PokemonInPlay> active = player.active();
        List<Attack> attacks = active
                .map(pokemon -> ((PokemonCard) catalog.card(pokemon.card().cardId())).attacks())
                .orElse(List.of());
        int index = command.attackIndex();
        if (index < 0 || index >= attacks.size()) {
            return rejected(RejectionCode.UNKNOWN_ATTACK);
        }
        return energyRequirement.check(active.orElseThrow(), attacks.get(index));
    }

    private static PlayerState player(GameState state, PlayerId id) {
        return state.first().id().equals(id) ? state.first() : state.second();
    }

    /** It is {@code by}'s turn, in the main phase, and nothing is waiting for an answer. */
    public boolean isMainPhaseOf(GameState state, PlayerId by) {
        return checkTurn(state, by, state.version()).isEmpty();
    }

    private static Optional<Rejected> checkTurn(GameState state, PlayerId by, long expectedVersion) {
        if (expectedVersion != state.version()) {
            return rejected(RejectionCode.STALE_VERSION);
        }
        if (!state.pending().isEmpty()) {
            return rejected(RejectionCode.CHOICE_PENDING);
        }
        if (state.status() != MatchStatus.ACTIVE) {
            return rejected(RejectionCode.WRONG_PHASE);
        }
        TurnState turn = state.turn().orElseThrow();
        if (!turn.current().equals(by)) {
            return rejected(RejectionCode.NOT_YOUR_TURN);
        }
        return turn.phase() == TurnPhase.MAIN ? Optional.empty() : rejected(RejectionCode.WRONG_PHASE);
    }

    private static Optional<Rejected> rejected(RejectionCode code) {
        return Optional.of(new Rejected(code, Map.of()));
    }
}
