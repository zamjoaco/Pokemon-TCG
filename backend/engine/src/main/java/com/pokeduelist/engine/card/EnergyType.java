package com.pokeduelist.engine.card;

/** The types of the XY1 set. */
public enum EnergyType {
    GRASS("Grass"),
    FIRE("Fire"),
    WATER("Water"),
    LIGHTNING("Lightning"),
    PSYCHIC("Psychic"),
    FIGHTING("Fighting"),
    DARKNESS("Darkness"),
    METAL("Metal"),
    FAIRY("Fairy"),
    DRAGON("Dragon"),
    COLORLESS("Colorless");

    private final String label;

    EnergyType(String label) {
        this.label = label;
    }

    /** The name the card data and the client use. */
    public String label() {
        return label;
    }
}
