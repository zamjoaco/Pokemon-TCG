package com.pokeduelist.engine.random;

/**
 * Complete generator state.
 *
 * @param counter number of values drawn so far
 */
public record RngState(long seed, long counter) {
}
