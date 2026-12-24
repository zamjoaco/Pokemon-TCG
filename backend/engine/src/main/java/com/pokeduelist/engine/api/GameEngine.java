package com.pokeduelist.engine.api;

import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.view.ActionOption;
import com.pokeduelist.engine.view.PlayerView;
import java.util.List;

/** Facade of the engine. Implementations are stateless and deterministic. */
public interface GameEngine {

    /**
     * Shuffles both decks, draws the opening hands and resolves mulligans, leaving the match in setup.
     *
     * @throws IllegalArgumentException if a deck has no Basic Pokemon
     */
    Result start(GameSetup setup);

    Result apply(GameState state, PlayerId by, Command command);

    List<ActionOption> legalActions(GameState state, PlayerId player);

    /** The only projection of the state that may be sent to {@code player} (RNF-05). */
    PlayerView view(GameState state, PlayerId player);
}
