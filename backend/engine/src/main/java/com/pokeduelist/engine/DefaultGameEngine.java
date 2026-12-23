package com.pokeduelist.engine;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.GameEngine;
import com.pokeduelist.engine.api.GameSetup;
import com.pokeduelist.engine.api.PlayerSetup;
import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.api.RejectionCode;
import com.pokeduelist.engine.api.Result;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.event.Visibility;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameResult;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.TurnState;
import com.pokeduelist.engine.model.WinReason;
import com.pokeduelist.engine.random.RandomSource;
import com.pokeduelist.engine.random.RngState;
import com.pokeduelist.engine.view.ActionOption;
import com.pokeduelist.engine.view.PlayerView;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.IntStream;

public final class DefaultGameEngine implements GameEngine {

    private static final int OPENING_HAND = 7;

    @Override
    public Result start(GameSetup setup) {
        var random = new RandomSource(new RngState(setup.seed(), 0));
        List<CardInstance> firstDeck = random.shuffle(instances("p1", setup.first()));
        List<CardInstance> secondDeck = random.shuffle(instances("p2", setup.second()));
        PlayerState first = openingState(setup.first().id(), firstDeck);
        PlayerState second = openingState(setup.second().id(), secondDeck);

        List<GameEvent> events = new ArrayList<>();
        emit(events, Optional.empty(), EventType.GAME_STARTED, Visibility.PUBLIC, Map.of());
        for (PlayerState player : List.of(first, second)) {
            emit(events, Optional.of(player.id()), EventType.DECK_SHUFFLED, Visibility.PUBLIC, Map.of());
        }
        for (PlayerState player : List.of(first, second)) {
            emit(events, Optional.of(player.id()), EventType.CARDS_DRAWN, Visibility.OWNER_FULL_OTHERS_COUNT,
                    Map.of("cards", player.hand(), "count", player.hand().size()));
        }

        var state = new GameState(setup.matchId(), 0, MatchStatus.SETUP, random.state(), first, second,
                Optional.empty(), Optional.empty(), 0, Optional.empty(), events.size());
        return new Accepted(state, events);
    }

    @Override
    public Result apply(GameState state, PlayerId by, Command command) {
        if (state.status() == MatchStatus.FINISHED) {
            return new Rejected(RejectionCode.GAME_FINISHED, Map.of());
        }
        if (!isPlayer(state, by)) {
            return new Rejected(RejectionCode.NOT_YOUR_TURN, Map.of());
        }
        return switch (command) {
            case Command.Concede concede -> concede(state, by);
        };
    }

    @Override
    public List<ActionOption> legalActions(GameState state, PlayerId player) {
        if (state.status() == MatchStatus.FINISHED || !isPlayer(state, player)) {
            return List.of();
        }
        return List.of(new ActionOption(new Command.Concede()));
    }

    @Override
    public PlayerView view(GameState state, PlayerId player) {
        if (!isPlayer(state, player)) {
            throw new IllegalArgumentException("not a player of this match: " + player.value());
        }
        boolean isFirst = state.first().id().equals(player);
        PlayerState own = isFirst ? state.first() : state.second();
        PlayerState other = isFirst ? state.second() : state.first();
        // Opening placements are face down until both players have chosen.
        boolean faceDown = state.status() == MatchStatus.SETUP;

        return new PlayerView(state.matchId(), state.version(), state.status(),
                new PlayerView.Own(own.id(), own.hand(), own.deck().size(), own.prizes().size(), own.discard(),
                        own.active(), own.bench()),
                new PlayerView.Opponent(other.id(), other.hand().size(), other.deck().size(), other.prizes().size(),
                        other.discard(),
                        faceDown ? Optional.empty() : other.active(),
                        faceDown ? List.of() : other.bench()),
                state.turn(), state.stadium(), state.result());
    }

    private static Result concede(GameState state, PlayerId by) {
        PlayerId winner = state.first().id().equals(by) ? state.second().id() : state.first().id();
        var result = new GameResult(Optional.of(winner), WinReason.CONCEDE);
        var event = new GameEvent(state.nextEventSeq(), state.turn().map(TurnState::number).orElse(0),
                Optional.of(by), EventType.GAME_ENDED, Visibility.PUBLIC,
                Map.of("winner", winner, "reason", result.reason()));
        var finished = new GameState(state.matchId(), state.version() + 1, MatchStatus.FINISHED, state.rng(),
                state.first(), state.second(), state.turn(), state.stadium(), state.suddenDeathRound(),
                Optional.of(result), state.nextEventSeq() + 1);
        return new Accepted(finished, List.of(event));
    }

    private static boolean isPlayer(GameState state, PlayerId player) {
        return state.first().id().equals(player) || state.second().id().equals(player);
    }

    private static List<CardInstance> instances(String prefix, PlayerSetup player) {
        return IntStream.range(0, player.deck().size())
                .mapToObj(i -> new CardInstance(new InstanceId(prefix + "-" + (i + 1)), player.deck().get(i)))
                .toList();
    }

    private static PlayerState openingState(PlayerId id, List<CardInstance> shuffled) {
        return new PlayerState(id, shuffled.subList(OPENING_HAND, shuffled.size()),
                shuffled.subList(0, OPENING_HAND), List.of(), List.of(), Optional.empty(), List.of());
    }

    /** Appends a setup event: turn 0, sequence numbers starting at 0. */
    private static void emit(List<GameEvent> events, Optional<PlayerId> actor, EventType type,
            Visibility visibility, Map<String, Object> payload) {
        events.add(new GameEvent(events.size(), 0, actor, type, visibility, payload));
    }
}
