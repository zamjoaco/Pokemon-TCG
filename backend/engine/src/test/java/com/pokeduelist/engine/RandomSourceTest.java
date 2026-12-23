package com.pokeduelist.engine;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.pokeduelist.engine.random.RandomSource;
import com.pokeduelist.engine.random.RngState;
import java.util.List;
import java.util.stream.IntStream;
import org.junit.jupiter.api.Test;

class RandomSourceTest {

    /** Shuffle of 1..60 with seed 42, computed with an independent SplitMix64 and Fisher-Yates. */
    private static final List<Integer> SEED_42_ORDER = List.of(
            60, 58, 32, 13, 2, 30, 16, 33, 8, 38, 49, 12, 42, 36, 31, 10, 53, 28, 24, 14,
            52, 27, 34, 43, 17, 44, 40, 15, 6, 1, 45, 41, 57, 19, 3, 51, 21, 5, 47, 59,
            39, 48, 9, 46, 11, 23, 50, 20, 25, 4, 29, 35, 26, 37, 22, 18, 55, 56, 54, 7);

    private static final List<Integer> DECK = IntStream.rangeClosed(1, 60).boxed().toList();

    @Test
    void matchesPublishedSplitMix64Values() {
        var random = new RandomSource(new RngState(0, 0));

        assertEquals(0xE220A8397B1DCDAFL, random.nextLong());
        assertEquals(0x6E789E6AA1B965F4L, random.nextLong());
        assertEquals(0x06C45D188009454FL, random.nextLong());
    }

    @Test
    void shuffleWithFixedSeedHasAFixedOrder() {
        assertEquals(SEED_42_ORDER, new RandomSource(new RngState(42, 0)).shuffle(DECK));
        assertNotEquals(SEED_42_ORDER, new RandomSource(new RngState(43, 0)).shuffle(DECK));
    }

    @Test
    void aCopiedStateContinuesTheSameSequence() {
        var original = new RandomSource(new RngState(7, 0));
        original.shuffle(DECK);
        var restored = new RandomSource(original.state());

        assertEquals(original.shuffle(DECK), restored.shuffle(DECK));
        assertEquals(original.state(), restored.state());
    }

    @Test
    void boundedValuesStayInRange() {
        var random = new RandomSource(new RngState(1, 0));

        for (int i = 0; i < 1_000; i++) {
            int value = random.nextInt(3);
            assertTrue(value >= 0 && value < 3);
        }
        assertThrows(IllegalArgumentException.class, () -> random.nextInt(0));
    }
}
