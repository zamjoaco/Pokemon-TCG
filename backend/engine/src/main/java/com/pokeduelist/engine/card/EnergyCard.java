package com.pokeduelist.engine.card;

import java.util.List;

/** @param provides one entry per Energy the card is worth once attached */
public record EnergyCard(String name, List<EnergyType> provides) implements CardDefinition {

    public EnergyCard {
        provides = List.copyOf(provides);
    }
}
