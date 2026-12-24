package com.pokeduelist.engine.rules;

import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.card.PokemonCard;
import com.pokeduelist.engine.choice.ChoiceId;
import com.pokeduelist.engine.choice.ChoiceKind;
import com.pokeduelist.engine.choice.PendingChoice;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.Visibility;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.PokemonInPlay;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** Knockout of the Active Pokemon, the prizes it gives and its replacement (RF-01d). */
public final class KnockoutResolver {

    private final CardCatalog catalog;

    public KnockoutResolver(CardCatalog catalog) {
        this.catalog = catalog;
    }

    /** Knocks the Active of {@code owner} out if its damage reached its HP. */
    public void resolve(Draft draft, PlayerId owner) {
        PlayerState player = draft.player(owner);
        Optional<PokemonInPlay> active = player.active();
        if (active.isEmpty()) {
            return;
        }
        PokemonInPlay pokemon = active.get();
        var card = (PokemonCard) catalog.card(pokemon.card().cardId());
        if (pokemon.damageCounters() * 10 < card.hp()) {
            return;
        }

        List<CardInstance> knockedOut = new ArrayList<>(pokemon.stack());
        knockedOut.addAll(pokemon.energy());
        pokemon.tool().ifPresent(knockedOut::add);
        List<CardInstance> discard = new ArrayList<>(player.discard());
        discard.addAll(knockedOut);
        draft.put(new PlayerState(owner, player.deck(), player.hand(), player.prizes(), discard, Optional.empty(),
                player.bench()));
        draft.emit(owner, EventType.KNOCKED_OUT, Map.of("target", pokemon.id(), "cards", List.copyOf(knockedOut)));

        takePrizes(draft, draft.opponent(owner).id(), card.ex() ? 2 : 1);
    }

    /** Asks the owner of an empty Active spot for a replacement, if they have one. */
    public void requestPromotion(Draft draft, PlayerId owner) {
        PlayerState player = draft.player(owner);
        if (player.active().isPresent() || player.bench().isEmpty()) {
            return;
        }
        String prefix = draft.first().id().equals(owner) ? "p1" : "p2";
        var choice = new PendingChoice(new ChoiceId(prefix + "-promote-" + draft.nextVersion()), owner,
                ChoiceKind.PROMOTE_ACTIVE,
                player.bench().stream().map(pokemon -> pokemon.id().value()).toList(), 1, 1);
        draft.pending(List.of(choice));
        draft.emit(owner, EventType.CHOICE_REQUESTED, Map.of("kind", choice.kind()));
    }

    /** Moves the chosen benched Pokemon to the Active spot. */
    public void promote(Draft draft, PlayerId owner, String chosen) {
        PlayerState player = draft.player(owner);
        PokemonInPlay promoted = player.bench().stream()
                .filter(pokemon -> pokemon.id().value().equals(chosen))
                .findFirst()
                .orElseThrow();
        List<PokemonInPlay> bench = new ArrayList<>(player.bench());
        bench.remove(promoted);
        draft.put(player.withBoard(player.hand(), Optional.of(promoted), bench));
        draft.emit(owner, EventType.ACTIVE_PROMOTED, Map.of("target", promoted.id()));
    }

    /** Prizes come off the top of the pile (design section 13). */
    private void takePrizes(Draft draft, PlayerId id, int count) {
        PlayerState player = draft.player(id);
        int taken = Math.min(count, player.prizes().size());
        List<CardInstance> prizes = player.prizes().subList(0, taken);
        List<CardInstance> hand = new ArrayList<>(player.hand());
        hand.addAll(prizes);
        draft.put(new PlayerState(id, player.deck(), hand, player.prizes().subList(taken, player.prizes().size()),
                player.discard(), player.active(), player.bench()));
        draft.emit(Optional.of(id), EventType.PRIZE_TAKEN, Visibility.OWNER_FULL_OTHERS_COUNT,
                Map.of("cards", List.copyOf(prizes), "count", taken));
    }
}
