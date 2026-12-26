package com.pokeduelist.app.game;

import java.util.Optional;

/** Authenticates players by the secret key of their room. Never log a key. */
public interface PlayerKeys {

    /** The seat of the key; empty if the key is missing or unknown ({@link GameErrorCode#INVALID_KEY}). */
    Optional<Seat> seat(String key);
}
