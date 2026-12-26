package com.pokeduelist.app.game.internal;

import com.pokeduelist.app.game.DemoDecks;
import com.pokeduelist.app.game.GameErrorCode;
import com.pokeduelist.app.game.GameException;
import com.pokeduelist.app.game.MatchService;
import com.pokeduelist.app.game.MatchUpdate;
import com.pokeduelist.app.game.MatchUpdated;
import com.pokeduelist.app.game.RejectedMessage;
import com.pokeduelist.engine.DefaultGameEngine;
import com.pokeduelist.engine.api.Accepted;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.api.GameEngine;
import com.pokeduelist.engine.api.GameSetup;
import com.pokeduelist.engine.api.PlayerSetup;
import com.pokeduelist.engine.api.Rejected;
import com.pokeduelist.engine.api.Result;
import com.pokeduelist.engine.event.GameEvent;
import com.pokeduelist.engine.model.GameState;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.PlayerId;
import java.security.SecureRandom;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;

/**
 * Adapter between the pure engine and the application: keeps each state in memory (no persistence yet) and applies
 * one command at a time per match, holding the lock of that match.
 */
@Service
class Matches implements MatchService {

    static final PlayerId HOST = new PlayerId("p1");
    static final PlayerId GUEST = new PlayerId("p2");

    private static final Logger LOG = LoggerFactory.getLogger(Matches.class);

    private final Map<MatchId, Match> matches = new ConcurrentHashMap<>();
    private final SecureRandom seeds = new SecureRandom();
    private final DemoDecks decks;
    private final ApplicationEventPublisher publisher;

    Matches(Optional<DemoDecks> decks, ApplicationEventPublisher publisher) {
        this.decks = decks.orElseGet(MissingDemoDecks::new);
        this.publisher = publisher;
    }

    /** Creates the match and publishes its first update. Nothing is stored if it cannot start. */
    void start(MatchId matchId) {
        var engine = new DefaultGameEngine(decks.catalog());
        var setup = new GameSetup(matchId, seeds.nextLong(),
                new PlayerSetup(HOST, decks.hostDeck()), new PlayerSetup(GUEST, decks.guestDeck()));
        if (!(engine.start(setup) instanceof Accepted started)) {
            throw new IllegalStateException("the engine did not start match " + matchId.value());
        }
        var match = new Match(engine, started.state());
        synchronized (match) {
            if (matches.putIfAbsent(matchId, match) != null) {
                throw new IllegalStateException("match already started: " + matchId.value());
            }
            publish(match, started.events());
        }
    }

    @Override
    public Optional<RejectedMessage> submit(MatchId matchId, PlayerId player, Command command) {
        Match match = find(matchId);
        synchronized (match) {
            Result result = match.engine.apply(match.state, player, command);
            return switch (result) {
                case Rejected rejected ->
                    Optional.of(new RejectedMessage(rejected.code(), rejected.details(), command));
                case Accepted accepted -> {
                    match.state = accepted.state();
                    publish(match, accepted.events());
                    yield Optional.empty();
                }
            };
        }
    }

    @Override
    public MatchUpdate current(MatchId matchId, PlayerId player) {
        Match match = find(matchId);
        synchronized (match) {
            return updateFor(match, player, List.of());
        }
    }

    /** The complete state, which never leaves the module: tests check the messages against it. */
    GameState state(MatchId matchId) {
        Match match = find(matchId);
        synchronized (match) {
            return match.state;
        }
    }

    private Match find(MatchId matchId) {
        Match match = matches.get(matchId);
        if (match == null) {
            throw new GameException(GameErrorCode.MATCH_NOT_STARTED);
        }
        return match;
    }

    private void publish(Match match, List<GameEvent> events) {
        for (PlayerId player : List.of(match.state.first().id(), match.state.second().id())) {
            try {
                MatchUpdate update = updateFor(match, player, events);
                publisher.publishEvent(new MatchUpdated(match.state.matchId(), player, update));
            } catch (RuntimeException e) {
                // The command is already applied: failing to build or deliver an update must not look like a failed
                // command, nor keep the other player from getting theirs. The client recovers with a GET.
                LOG.error("Could not deliver an update of match {}", match.state.matchId().value(), e);
            }
        }
    }

    private static MatchUpdate updateFor(Match match, PlayerId player, List<GameEvent> events) {
        return new MatchUpdate(
                match.engine.view(match.state, player),
                match.engine.legalActions(match.state, player),
                events.stream().map(event -> event.visibleTo(player)).flatMap(Optional::stream).toList());
    }

    /** {@code state} is guarded by the monitor of the instance. */
    private static final class Match {

        private final GameEngine engine;
        private GameState state;

        private Match(GameEngine engine, GameState state) {
            this.engine = engine;
            this.state = state;
        }
    }
}
