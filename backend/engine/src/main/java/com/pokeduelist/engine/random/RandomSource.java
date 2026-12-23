package com.pokeduelist.engine.random;

import java.util.ArrayList;
import java.util.List;

/**
 * Deterministic generator: SplitMix64, implemented here so that its output never changes between Java versions.
 * Value {@code n} depends only on the seed and {@code n}, so {@link #state()} is enough to resume the sequence.
 * Create one per operation and store its final state back in {@code GameState}.
 */
public final class RandomSource {

    private static final long GOLDEN_GAMMA = 0x9E3779B97F4A7C15L;

    private final long seed;
    private long counter;

    public RandomSource(RngState state) {
        this.seed = state.seed();
        this.counter = state.counter();
    }

    public RngState state() {
        return new RngState(seed, counter);
    }

    public long nextLong() {
        long z = seed + ++counter * GOLDEN_GAMMA;
        z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9L;
        z = (z ^ (z >>> 27)) * 0x94D049BB133111EBL;
        return z ^ (z >>> 31);
    }

    /** Uniform value in {@code [0, bound)}. */
    public int nextInt(int bound) {
        if (bound <= 0) {
            throw new IllegalArgumentException("bound must be positive");
        }
        long bits;
        long value;
        do {
            bits = nextLong() >>> 1;
            value = bits % bound;
        } while (bits - value + (bound - 1) < 0); // reject the incomplete last block to avoid modulo bias
        return (int) value;
    }

    /** Fisher-Yates shuffle of a copy of {@code items}. */
    public <T> List<T> shuffle(List<T> items) {
        List<T> shuffled = new ArrayList<>(items);
        for (int i = shuffled.size() - 1; i > 0; i--) {
            int j = nextInt(i + 1);
            T swapped = shuffled.get(i);
            shuffled.set(i, shuffled.get(j));
            shuffled.set(j, swapped);
        }
        return List.copyOf(shuffled);
    }
}
