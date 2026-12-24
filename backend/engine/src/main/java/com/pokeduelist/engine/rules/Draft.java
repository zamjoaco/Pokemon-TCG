package com.pokeduelist.engine.rules;

import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.event.EventType;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.event.Visibility;
import com.pokeduelist.engine.choice.PendingChoice;
import com.pokeduelist.engine.model.CardInstance;
import com.pokeduelist.engine.model.GameResult;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.MatchStatus;
import com.pokeduelist.engine.model.PlayerId;
import com.pokeduelist.engine.model.PlayerState;
import com.pokeduelist.engine.model.TurnState;
import com.pokeduelist.engine.model.WinReason;
import com.pokeduelist.engine.random.RandomSource;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * Working copy of the state while one accepted command is applied: the rules change it and collect events, and
 * {@link #accept()} turns it into the next immutable state. It lives for one command only.
 */
public final class Draft {

    private final GameState base;
    private final List<GameEvent> events = new ArrayList<>();
    private final RandomSource random;
    private MatchStatus status;
    private PlayerState first;
    private PlayerState second;
    private Optional<TurnState> turn;
    private List<PendingChoice> pending;
    private Optional<GameResult> result;

    public Draft(GameState base) {
        this.base = base;
        this.random = new RandomSource(base.rng());
        this.status = base.status();
        this.first = base.first();
        this.second = base.second();
        this.turn = base.turn();
        this.pending = base.pending();
        this.result = base.result();
    }

    /** Version the state will have once accepted. */
    public long nextVersion() {
        return base.version() + 1;
    }

    public RandomSource random() {
        return random;
    }

    public PlayerState first() {
        return first;
    }

    public PlayerState second() {
        return second;
    }

    public PlayerState player(PlayerId id) {
        return first.id().equals(id) ? first : second;
    }

    public PlayerState opponent(PlayerId id) {
        return first.id().equals(id) ? second : first;
    }

    /** Replaces the player with the same id. */
    public void put(PlayerState player) {
        if (first.id().equals(player.id())) {
            first = player;
        } else {
            second = player;
        }
    }

    public Optional<TurnState> turn() {
        return turn;
    }

    public void turn(TurnState next) {
        turn = Optional.of(next);
    }

    public void status(MatchStatus next) {
        status = next;
    }

    public boolean finished() {
        return status == MatchStatus.FINISHED;
    }

    public List<PendingChoice> pending() {
        return pending;
    }

    public void pending(List<PendingChoice> next) {
        pending = List.copyOf(next);
    }

    /** Moves the top {@code count} cards of the deck to the hand. */
    public void draw(PlayerId id, int count) {
        PlayerState player = player(id);
        List<CardInstance> drawn = player.deck().subList(0, count);
        List<CardInstance> hand = new ArrayList<>(player.hand());
        hand.addAll(drawn);
        put(new PlayerState(id, player.deck().subList(count, player.deck().size()), hand, player.prizes(),
                player.discard(), player.active(), player.bench()));
        emit(Optional.of(id), EventType.CARDS_DRAWN, Visibility.OWNER_FULL_OTHERS_COUNT,
                Map.of("cards", List.copyOf(drawn), "count", count));
    }

    /** Ends the match. An empty winner is a draw. */
    public void finish(Optional<PlayerId> winner, WinReason reason, Optional<PlayerId> actor) {
        status = MatchStatus.FINISHED;
        result = Optional.of(new GameResult(winner, reason));
        pending = List.of();
        Map<String, Object> payload = new LinkedHashMap<>();
        winner.ifPresent(player -> payload.put("winner", player));
        payload.put("reason", reason);
        emit(actor, EventType.GAME_ENDED, Visibility.PUBLIC, payload);
    }

    public void emit(PlayerId actor, EventType type, Map<String, Object> payload) {
        emit(Optional.of(actor), type, Visibility.PUBLIC, payload);
    }

    /** The event belongs to the turn that is current at this point, 0 during setup. */
    public void emit(Optional<PlayerId> actor, EventType type, Visibility visibility, Map<String, Object> payload) {
        events.add(new GameEvent(base.nextEventSeq() + events.size(), turn.map(TurnState::number).orElse(0), actor,
                type, visibility, payload));
    }

    public Accepted accept() {
        var next = new GameState(base.matchId(), nextVersion(), status, random.state(), first, second, turn,
                base.stadium(), pending, base.setup(), base.suddenDeathRound(), result,
                base.nextEventSeq() + events.size());
        return new Accepted(next, events);
    }
}
