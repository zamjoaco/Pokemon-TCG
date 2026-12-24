package com.pokeduelist.engine.rules;

import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.PokemonInPlay;
import com.pokeduelist.engine.model.TurnFlags;
import com.pokeduelist.engine.model.TurnState;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/** The actions of the main phase that do not end the turn. {@link RuleValidator} has accepted them already. */
public final class TurnActions {

    public void placeBasic(Draft draft, PlayerId by, Command.PlaceBasic command) {
        PlayerState player = draft.player(by);
        CardInstance card = player.cardInHand(command.card()).orElseThrow();
        List<CardInstance> hand = new ArrayList<>(player.hand());
        hand.remove(card);
        List<PokemonInPlay> bench = new ArrayList<>(player.bench());
        bench.add(PokemonInPlay.entering(card, draft.turn().orElseThrow().number()));
        draft.put(player.withBoard(hand, player.active(), bench));
        draft.emit(by, EventType.POKEMON_PLACED, Map.of("card", card));
    }

    public void attachEnergy(Draft draft, PlayerId by, Command.AttachEnergy command) {
        PlayerState player = draft.player(by);
        CardInstance card = player.cardInHand(command.card()).orElseThrow();
        List<CardInstance> hand = new ArrayList<>(player.hand());
        hand.remove(card);
        Optional<PokemonInPlay> active = player.active()
                .map(pokemon -> pokemon.id().equals(command.target()) ? pokemon.withEnergy(card) : pokemon);
        List<PokemonInPlay> bench = player.bench().stream()
                .map(pokemon -> pokemon.id().equals(command.target()) ? pokemon.withEnergy(card) : pokemon)
                .toList();
        draft.put(player.withBoard(hand, active, bench));
        TurnState turn = draft.turn().orElseThrow();
        TurnFlags flags = turn.flags();
        draft.turn(new TurnState(turn.number(), turn.current(), turn.phase(),
                new TurnFlags(true, flags.supporterPlayed(), flags.stadiumPlayed(), flags.retreated())));
        draft.emit(by, EventType.ENERGY_ATTACHED, Map.of("card", card, "target", command.target()));
    }
}
