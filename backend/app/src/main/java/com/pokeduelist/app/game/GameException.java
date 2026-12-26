package com.pokeduelist.app.game;

import java.util.Map;

public class GameException extends RuntimeException {

    private final transient ErrorMessage error;

    public GameException(GameErrorCode code, Map<String, Object> details) {
        super(code.name());
        this.error = new ErrorMessage(code, details);
    }

    public GameException(GameErrorCode code) {
        this(code, Map.of());
    }

    public ErrorMessage error() {
        return error;
    }
}
