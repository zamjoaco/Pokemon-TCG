package com.pokeduelist.engine.model;

import java.util.Optional;

/** @param winner empty on a technical draw */
public record GameResult(Optional<PlayerId> winner, WinReason reason) {
}
