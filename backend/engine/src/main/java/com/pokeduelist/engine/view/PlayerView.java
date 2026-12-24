package com.pokeduelist.engine.view;

import com.pokeduelist.engine.choice.ChoiceKind;
import com.pokeduelist.engine.choice.PendingChoice;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameResult;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PokemonInPlay;
import com.pokeduelist.engine.model.StadiumInPlay;
import com.pokeduelist.engine.model.TurnState;
import java.util.List;
import java.util.Optional;

/**
 * What one player may see. Deck order and prize contents are hidden from both players, and the opponent's
 * hand is only a count. It carries no random generator state, which would reveal future draws.
 */
public record PlayerView(
        MatchId matchId,
        long version,
        MatchStatus status,
        Own own,
        Opponent opponent,
        Optional<TurnState> turn,
        Optional<StadiumInPlay> stadium,
        Optional<Choice> choice,
        Optional<GameResult> result) {

    /** The open choice. {@code details}, with the options, is present for the chooser only. */
    public record Choice(ChoiceKind kind, Optional<PendingChoice> details) {
    }

    public record Own(
            PlayerId id,
            List<CardInstance> hand,
            int deckCount,
            int prizeCount,
            List<CardInstance> discard,
            Optional<PokemonInPlay> active,
            List<PokemonInPlay> bench) {

        public Own {
            hand = List.copyOf(hand);
            discard = List.copyOf(discard);
            bench = List.copyOf(bench);
        }
    }

    /** @param faceDownCount Pokemon placed face down and not revealed yet; 0 once the first turn starts */
    public record Opponent(
            PlayerId id,
            int handCount,
            int deckCount,
            int prizeCount,
            List<CardInstance> discard,
            Optional<PokemonInPlay> active,
            List<PokemonInPlay> bench,
            int faceDownCount) {

        public Opponent {
            discard = List.copyOf(discard);
            bench = List.copyOf(bench);
        }
    }
}
