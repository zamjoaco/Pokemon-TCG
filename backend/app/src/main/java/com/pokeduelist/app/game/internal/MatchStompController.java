package com.pokeduelist.app.game.internal;

import com.pokeduelist.app.game.ErrorMessage;
import com.pokeduelist.app.game.GameErrorCode;
import com.pokeduelist.app.game.GameException;
import com.pokeduelist.app.game.MatchUpdated;
import com.pokeduelist.app.game.RejectedMessage;
import com.pokeduelist.app.game.Seat;
import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.model.MatchId;
import org.springframework.messaging.Message;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageExceptionHandler;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.annotation.SendToUser;
import org.springframework.stereotype.Controller;
import org.springframework.context.event.EventListener;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.json.JsonMapper;

/** STOMP messages of the match contract: commands in; updates, rejections and errors out. */
@Controller
class MatchStompController {

    static final String UPDATES = "/queue/match";
    static final String ERRORS = "/queue/errors";

    private final Matches matches;
    private final SimpMessagingTemplate messages;
    private final JsonMapper json;

    MatchStompController(Matches matches, SimpMessagingTemplate messages, JsonMapper json) {
        this.matches = matches;
        this.messages = messages;
        this.json = json;
    }

    /**
     * Takes the raw body, so that the match is checked before the command is parsed. Rejections and errors go to the
     * session that sent the command, not to other tabs of the same player.
     */
    @MessageMapping("/matches/{matchId}/commands")
    @SendToUser(destinations = ERRORS, broadcast = false)
    RejectedMessage submit(@DestinationVariable String matchId, SeatPrincipal player, Message<byte[]> message) {
        Seat seat = player.seat();
        if (!seat.matchId().equals(new MatchId(matchId))) {
            throw new GameException(GameErrorCode.INVALID_KEY);
        }
        return matches.submit(seat.matchId(), seat.playerId(), parse(message.getPayload())).orElse(null);
    }

    @MessageExceptionHandler
    @SendToUser(destinations = ERRORS, broadcast = false)
    ErrorMessage onGameError(GameException exception) {
        return exception.error();
    }

    /** Runs under the lock of the match. It only queues the message, so it keeps the order without blocking. */
    @EventListener
    void relay(MatchUpdated updated) {
        var player = new SeatPrincipal(new Seat(updated.matchId(), updated.player()));
        messages.convertAndSendToUser(player.getName(), UPDATES, updated.update());
    }

    /** Sends the initial snapshot and ordered events after the broker has registered the first match subscription. */
    @EventListener
    void catchUp(SessionSubscribeEvent event) {
        var headers = SimpMessageHeaderAccessor.wrap(event.getMessage());
        if (!("/user" + UPDATES).equals(headers.getDestination())
                || !(event.getUser() instanceof SeatPrincipal principal)) {
            return;
        }
        Seat seat = principal.seat();
        matches.firstSubscription(seat.matchId(), seat.playerId()).ifPresent(update -> messages.convertAndSendToUser(
                principal.getName(), UPDATES, update));
    }

    private Command parse(byte[] body) {
        Command command;
        try {
            command = json.readValue(body, Command.class);
        } catch (JacksonException e) {
            throw new GameException(GameErrorCode.MALFORMED_MESSAGE);
        }
        if (command == null) { // The JSON literal null.
            throw new GameException(GameErrorCode.MALFORMED_MESSAGE);
        }
        return command;
    }
}
