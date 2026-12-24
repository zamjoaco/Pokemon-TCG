package com.pokeduelist.engine.attack;

import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.card.PokemonCard;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.PokemonInPlay;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

/** Step 6: damage counters on the opponent's Active. */
final class DamageStep implements AttackStep {

    private final CardCatalog catalog;
    private final DamageCalculator calculator = new DamageCalculator();

    DamageStep(CardCatalog catalog) {
        this.catalog = catalog;
    }

    @Override
    public Optional<Rejected> run(AttackContext context) {
        if (context.attack().damage() == 0) {
            return Optional.empty();
        }
        PlayerState defender = context.draft().opponent(context.attacker());
        PokemonInPlay target = defender.active().orElseThrow();
        DamageCalculator.Damage damage = calculator.calculate(context.attack().damage(), context.card().types(),
                (PokemonCard) catalog.card(target.card().cardId()));
        context.draft().put(defender.withBoard(defender.hand(),
                Optional.of(target.withDamage(target.damageCounters() + damage.counters())), defender.bench()));

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("target", target.id());
        payload.put("base", damage.base());
        damage.afterWeakness().ifPresent(value -> payload.put("weakness", value));
        damage.afterResistance().ifPresent(value -> payload.put("resistance", value));
        payload.put("counters", damage.counters());
        context.draft().emit(context.attacker(), EventType.DAMAGE_DEALT, payload);
        return Optional.empty();
    }
}
