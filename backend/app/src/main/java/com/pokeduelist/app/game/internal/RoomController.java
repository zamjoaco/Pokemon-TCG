package com.pokeduelist.app.game.internal;

import com.pokeduelist.app.game.ErrorMessage;
import com.pokeduelist.app.game.GameErrorCode;
import com.pokeduelist.app.game.GameException;
import com.pokeduelist.app.game.MatchService;
import com.pokeduelist.app.game.MatchUpdate;
import com.pokeduelist.app.game.Seat;
import com.pokeduelist.engine.model.MatchId;
import java.util.OptionalLong;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
/** REST part of the match contract (section 2). The key travels in a header, never in the URL. */
@RestController
@RequestMapping("/api")
class RoomController {

    private final Rooms rooms;
    private final MatchService matches;

    RoomController(Rooms rooms, MatchService matches) {
        this.rooms = rooms;
        this.matches = matches;
    }

    @PostMapping("/rooms")
    @ResponseStatus(HttpStatus.CREATED)
    Rooms.Admission create() {
        return rooms.create();
    }

    @PostMapping("/rooms/{code}/join")
    Rooms.Admission join(@PathVariable String code) {
        return rooms.join(code);
    }

    @GetMapping("/matches/{matchId}")
    MatchUpdate match(@PathVariable String matchId,
            @RequestHeader(name = "X-Player-Key", required = false) String key,
            @RequestParam(name = "afterSeq", required = false) String afterSeq) {
        Seat seat = rooms.seat(key)
                .filter(found -> found.matchId().equals(new MatchId(matchId)))
                .orElseThrow(() -> new GameException(GameErrorCode.INVALID_KEY));
        return matches.current(seat.matchId(), seat.playerId(), parseAfterSeq(afterSeq));
    }

    private static OptionalLong parseAfterSeq(String value) {
        if (value == null) {
            return OptionalLong.empty();
        }
        try {
            long sequence = Long.parseLong(value);
            if (sequence >= -1) {
                return OptionalLong.of(sequence);
            }
        } catch (NumberFormatException ignored) {
            // Report malformed query values through the match contract's standard error shape.
        }
        throw new GameException(GameErrorCode.MALFORMED_MESSAGE);
    }

    @ExceptionHandler
    ResponseEntity<ErrorMessage> onGameError(GameException exception) {
        ErrorMessage error = exception.error();
        HttpStatus status = switch (error.code()) {
            case ROOM_NOT_FOUND -> HttpStatus.NOT_FOUND;
            case ROOM_FULL, MATCH_NOT_STARTED -> HttpStatus.CONFLICT;
            case INVALID_KEY -> HttpStatus.UNAUTHORIZED;
            case MALFORMED_MESSAGE -> HttpStatus.BAD_REQUEST;
        };
        return ResponseEntity.status(status).body(error);
    }
}
