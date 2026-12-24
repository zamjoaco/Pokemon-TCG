package com.pokeduelist.engine;

import static org.junit.jupiter.api.Assertions.assertThrows;

import com.pokeduelist.engine.model.CardId;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.PokemonInPlay;
import com.pokeduelist.engine.model.Rotation;
import com.pokeduelist.engine.model.SpecialConditions;
import java.util.Collections;
import java.util.List;
import java.util.Optional;
import java.util.OptionalInt;
import org.junit.jupiter.api.Test;

class ModelInvariantsTest {

    private static final CardInstance CARD = new CardInstance(new InstanceId("p1-1"), new CardId("xy1-1"));

    @Test
    void paralysisTurnExistsOnlyWhenParalyzed() {
        assertThrows(IllegalArgumentException.class,
                () -> new SpecialConditions(Rotation.ASLEEP, OptionalInt.of(3), false, false));
        assertThrows(IllegalArgumentException.class,
                () -> new SpecialConditions(Rotation.PARALYZED, OptionalInt.empty(), false, false));
    }

    @Test
    void pokemonNeedsACardAndNonNegativeDamage() {
        assertThrows(IllegalArgumentException.class, () -> pokemon(List.of(), 0));
        assertThrows(IllegalArgumentException.class, () -> pokemon(List.of(CARD), -1));
    }

    @Test
    void benchHoldsAtMostFive() {
        var bench = Collections.nCopies(6, pokemon(List.of(CARD), 0));

        assertThrows(IllegalArgumentException.class, () -> new PlayerState(new PlayerId("ash"), List.of(),
                List.of(), List.of(), List.of(), Optional.empty(), bench));
    }

    private static PokemonInPlay pokemon(List<CardInstance> stack, int damageCounters) {
        return new PokemonInPlay(stack, damageCounters, List.of(), Optional.empty(), SpecialConditions.NONE, 1, 0);
    }
}
