package com.pokeduelist.engine.attack;

import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.card.Attack;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.card.EnergyCard;
import com.pokeduelist.engine.card.EnergyType;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.PokemonInPlay;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/** Step 1: the attached Energy pays the cost. Also the check behind the {@code Attack} command. */
public final class EnergyRequirementStep implements AttackStep {

    private final CardCatalog catalog;

    public EnergyRequirementStep(CardCatalog catalog) {
        this.catalog = Objects.requireNonNull(catalog);
    }

    public Optional<Rejected> check(PokemonInPlay pokemon, Attack attack) {
        List<MissingEnergy> missing = missing(pokemon.energy(), attack.cost());
        return missing.isEmpty()
                ? Optional.empty()
                : Optional.of(new Rejected(RejectionCode.INSUFFICIENT_ENERGY, Map.of("missing", missing)));
    }

    @Override
    public Optional<Rejected> run(AttackContext context) {
        return check(context.pokemon(), context.attack());
    }

    /** Typed requirements take their own type first; {@code COLORLESS} takes whatever is left. */
    private List<MissingEnergy> missing(List<CardInstance> attached, List<EnergyType> cost) {
        List<EnergyType> available = new ArrayList<>();
        for (CardInstance card : attached) {
            available.addAll(((EnergyCard) catalog.card(card.cardId())).provides());
        }
        List<EnergyType> unpaid = new ArrayList<>();
        int colorless = 0;
        for (EnergyType required : cost) {
            if (required == EnergyType.COLORLESS) {
                colorless++;
            } else if (!available.remove(required)) {
                unpaid.add(required);
            }
        }
        for (int i = available.size(); i < colorless; i++) {
            unpaid.add(EnergyType.COLORLESS);
        }
        return unpaid.stream()
                .distinct()
                .map(type -> new MissingEnergy(type.label(), (int) unpaid.stream().filter(type::equals).count()))
                .toList();
    }
}
