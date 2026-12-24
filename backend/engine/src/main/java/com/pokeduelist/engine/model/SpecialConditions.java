package com.pokeduelist.engine.model;

import java.util.OptionalInt;

/**
 * A single {@link Rotation} makes asleep, confused and paralyzed mutually exclusive; burned and poisoned stack.
 * {@code paralyzedOnTurn} is present exactly when the rotation is {@code PARALYZED}.
 */
public record SpecialConditions(Rotation rotation, OptionalInt paralyzedOnTurn, boolean burned, boolean poisoned) {

    public static final SpecialConditions NONE =
            new SpecialConditions(Rotation.NONE, OptionalInt.empty(), false, false);

    public SpecialConditions {
        if ((rotation == Rotation.PARALYZED) != paralyzedOnTurn.isPresent()) {
            throw new IllegalArgumentException("paralyzedOnTurn must be set only when paralyzed");
        }
    }
}
