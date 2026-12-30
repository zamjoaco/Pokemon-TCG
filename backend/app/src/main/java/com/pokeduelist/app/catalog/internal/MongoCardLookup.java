package com.pokeduelist.app.catalog.internal;

import com.pokeduelist.app.catalog.CardLookup;
import com.pokeduelist.app.catalog.CatalogCard;
import java.util.Collection;
import java.util.List;
import org.springframework.stereotype.Component;

@Component
class MongoCardLookup implements CardLookup {

    private final CardRepository cards;

    MongoCardLookup(CardRepository cards) {
        this.cards = cards;
    }

    @Override
    public List<CatalogCard> findAllById(Collection<String> ids) {
        return cards.findAllById(ids).stream().map(MongoCardLookup::toCatalogCard).toList();
    }

    private static CatalogCard toCatalogCard(Card card) {
        return new CatalogCard(card.id(), card.name(), CatalogCard.Supertype.valueOf(card.supertype().name()),
                card.subtypes(), card.hp(), card.types(), card.retreatCost(),
                card.abilities().stream().map(Card.Ability::name).toList(),
                card.attacks().stream()
                        .map(attack -> new CatalogCard.Attack(
                                attack.name(), attack.cost(), attack.damage(), attack.text()))
                        .toList(),
                typeValues(card.weaknesses()), typeValues(card.resistances()));
    }

    private static List<CatalogCard.TypeValue> typeValues(List<Card.TypeValue> values) {
        return values.stream().map(value -> new CatalogCard.TypeValue(value.type(), value.value())).toList();
    }
}
