package com.pokeduelist.engine.model;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

/** The six zones of one player (RF-05a). The first card of {@code deck} is the top one. */
public record PlayerState(
        PlayerId id,
        List<CardInstance> deck,
        List<CardInstance> hand,
        List<CardInstance> prizes,
        List<CardInstance> discard,
        Optional<PokemonInPlay> active,
        List<PokemonInPlay> bench) {

    public static final int MAX_BENCH = 5;

    public PlayerState {
        deck = List.copyOf(deck);
        hand = List.copyOf(hand);
        prizes = List.copyOf(prizes);
        discard = List.copyOf(discard);
        bench = List.copyOf(bench);
        if (bench.size() > MAX_BENCH) {
            throw new IllegalArgumentException("the bench holds at most " + MAX_BENCH + " Pokemon");
        }
    }

    /** The Active, if any, followed by the Bench. */
    public List<PokemonInPlay> inPlay() {
        List<PokemonInPlay> all = new ArrayList<>();
        active.ifPresent(all::add);
        all.addAll(bench);
        return all;
    }

    public PlayerState withBoard(List<CardInstance> newHand, Optional<PokemonInPlay> newActive,
            List<PokemonInPlay> newBench) {
        return new PlayerState(id, deck, newHand, prizes, discard, newActive, newBench);
    }

    public Optional<CardInstance> cardInHand(InstanceId id) {
        return hand.stream().filter(card -> card.instanceId().equals(id)).findFirst();
    }
}
