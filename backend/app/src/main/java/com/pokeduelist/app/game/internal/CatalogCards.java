package com.pokeduelist.app.game.internal;

import com.pokeduelist.app.catalog.CardLookup;
import com.pokeduelist.app.catalog.CatalogCard;
import com.pokeduelist.engine.card.Attack;
import com.pokeduelist.engine.card.CardCatalog;
import com.pokeduelist.engine.card.CardDefinition;
import com.pokeduelist.engine.card.EnergyCard;
import com.pokeduelist.engine.card.EnergyType;
import com.pokeduelist.engine.card.PokemonCard;
import com.pokeduelist.engine.model.CardId;
import java.util.Arrays;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Component;

/**
 * Builds the engine {@link CardCatalog} of a match from the local card catalog (Adapter). The engine applies no
 * card text and the MVP cannot play evolutions or Trainers, so a card that would play differently from what is
 * printed is refused instead of simplified.
 */
@Component
class CatalogCards {

    /** Its whole text is "provides two Colorless Energy", which the engine can represent. */
    private static final String DOUBLE_COLORLESS = "Double Colorless Energy";
    private static final Set<String> POKEMON_SUBTYPES = Set.of("Basic", "EX");

    private final CardLookup lookup;

    CatalogCards(CardLookup lookup) {
        this.lookup = lookup;
    }

    /**
     * Loads the definitions of the cards of both decks.
     *
     * @throws IllegalStateException if a card is not in the catalog or the engine cannot represent it
     */
    CardCatalog load(Collection<CardId> ids) {
        Set<String> wanted = ids.stream().map(CardId::value).collect(Collectors.toSet());
        Map<String, CardDefinition> definitions = lookup.findAllById(wanted).stream()
                .collect(Collectors.toUnmodifiableMap(CatalogCard::id, CatalogCards::define));
        List<String> missing = wanted.stream().filter(id -> !definitions.containsKey(id)).sorted().toList();
        if (!missing.isEmpty()) {
            throw new IllegalStateException("Cards missing from the catalog: " + missing);
        }
        return id -> {
            CardDefinition definition = definitions.get(id.value());
            if (definition == null) {
                throw new IllegalArgumentException("card not loaded for this match: " + id.value());
            }
            return definition;
        };
    }

    private static CardDefinition define(CatalogCard card) {
        return switch (card.supertype()) {
            case POKEMON -> pokemon(card);
            case ENERGY -> energy(card);
            case TRAINER -> throw unusable(card, "Trainers cannot be played yet");
        };
    }

    private static PokemonCard pokemon(CatalogCard card) {
        require(card, card.abilities().isEmpty(), "abilities are not supported: " + card.abilities());
        require(card, card.subtypes().contains("Basic"), "evolutions cannot be played yet");
        require(card, POKEMON_SUBTYPES.containsAll(card.subtypes()), "unsupported subtypes " + card.subtypes());
        require(card, card.hp() != null && card.hp() > 0, "it has no HP");
        return new PokemonCard(card.name(), true, card.subtypes().contains("EX"),
                card.hp(), types(card, card.types()),
                card.attacks().stream().map(attack -> attack(card, attack)).toList(),
                modifiers(card, card.weaknesses(), "×2"), modifiers(card, card.resistances(), "-20"));
    }

    private static Attack attack(CatalogCard card, CatalogCard.Attack attack) {
        require(card, attack.text() == null || attack.text().isBlank(),
                "attack '" + attack.name() + "' has card text that the engine does not apply");
        String damage = attack.damage() == null ? "" : attack.damage();
        require(card, damage.matches("\\d{0,4}"),
                "attack '" + attack.name() + "' has unsupported damage " + damage);
        return new Attack(attack.name(), types(card, attack.cost()), damage.isEmpty() ? 0 : Integer.parseInt(damage));
    }

    /** The engine knows only the XY1 values, so a different printed value cannot be honoured. */
    private static List<EnergyType> modifiers(CatalogCard card, List<CatalogCard.TypeValue> values, String supported) {
        values.forEach(value -> require(card, supported.equals(value.value()),
                "unsupported weakness or resistance value " + value.value()));
        return values.stream().map(value -> type(card, value.type())).toList();
    }

    private static EnergyCard energy(CatalogCard card) {
        if (card.name().equals(DOUBLE_COLORLESS)) {
            return new EnergyCard(card.name(), List.of(EnergyType.COLORLESS, EnergyType.COLORLESS));
        }
        require(card, card.subtypes().contains("Basic"), "this special Energy is not supported");
        // A basic Energy card has no type field: its name is the type followed by "Energy".
        return new EnergyCard(card.name(), List.of(type(card, card.name().replaceFirst(" Energy$", ""))));
    }

    private static List<EnergyType> types(CatalogCard card, List<String> labels) {
        return labels.stream().map(label -> type(card, label)).toList();
    }

    private static EnergyType type(CatalogCard card, String label) {
        var type = Arrays.stream(EnergyType.values())
                .collect(Collectors.toMap(EnergyType::label, Function.identity()))
                .get(label);
        require(card, type != null, "unknown energy type " + label);
        return type;
    }

    private static void require(CatalogCard card, boolean condition, String problem) {
        if (!condition) {
            throw unusable(card, problem);
        }
    }

    private static IllegalStateException unusable(CatalogCard card, String problem) {
        return new IllegalStateException(
                "Card %s (%s) cannot be used in a match: %s".formatted(card.id(), card.name(), problem));
    }
}
