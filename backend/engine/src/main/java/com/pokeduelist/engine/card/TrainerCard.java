package com.pokeduelist.engine.card;

/** Trainers may be in a deck but cannot be played yet. */
public record TrainerCard(String name) implements CardDefinition {
}
