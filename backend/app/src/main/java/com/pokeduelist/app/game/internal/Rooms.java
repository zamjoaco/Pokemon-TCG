package com.pokeduelist.app.game.internal;

import com.pokeduelist.app.game.GameErrorCode;
import com.pokeduelist.app.game.GameException;
import com.pokeduelist.app.game.PlayerKeys;
import com.pokeduelist.app.game.Seat;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.PlayerId;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Service;

/** Rooms joined by code, in memory. A room waits (RF-03b {@code WAITING}) until its second player arrives. */
@Service
class Rooms implements PlayerKeys {

    /** No 0/O or 1/I/L: codes are read aloud and typed. */
    private static final String CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final int CODE_LENGTH = 6;

    private final Map<String, Room> rooms = new ConcurrentHashMap<>();
    private final Map<String, Seat> seats = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();
    private final Matches matches;

    Rooms(Matches matches) {
        this.matches = matches;
    }

    Admission create() {
        var matchId = new MatchId("m-" + HexFormat.of().formatHex(randomBytes(8)));
        var room = new Room(matchId);
        String code;
        do {
            code = randomCode();
        } while (rooms.putIfAbsent(code, room) != null);
        return admit(code, matchId, Matches.HOST);
    }

    /** Seats the second player and starts the match. If it cannot start, the room keeps waiting. */
    Admission join(String typedCode) {
        String code = typedCode.strip().toUpperCase(Locale.ROOT);
        Room room = rooms.get(code);
        if (room == null) {
            throw new GameException(GameErrorCode.ROOM_NOT_FOUND, Map.of("code", code));
        }
        synchronized (room) {
            if (room.full) {
                throw new GameException(GameErrorCode.ROOM_FULL, Map.of("code", code));
            }
            matches.start(room.matchId);
            room.full = true;
        }
        return admit(code, room.matchId, Matches.GUEST);
    }

    @Override
    public Optional<Seat> seat(String key) {
        return Optional.ofNullable(key).map(seats::get);
    }

    private Admission admit(String code, MatchId matchId, PlayerId player) {
        String key = Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes(18));
        seats.put(key, new Seat(matchId, player));
        return new Admission(code, matchId, player, key);
    }

    private String randomCode() {
        var code = new StringBuilder(CODE_LENGTH);
        for (int i = 0; i < CODE_LENGTH; i++) {
            code.append(CODE_ALPHABET.charAt(random.nextInt(CODE_ALPHABET.length())));
        }
        return code.toString();
    }

    private byte[] randomBytes(int length) {
        var bytes = new byte[length];
        random.nextBytes(bytes);
        return bytes;
    }

    /** Response of creating or joining a room. It is the only time the key is sent. */
    record Admission(String code, MatchId matchId, PlayerId playerId, String key) {

        /** Keeps the key out of logs that print the response. */
        @Override
        public String toString() {
            return "Admission[code=" + code + ", matchId=" + matchId.value() + ", playerId=" + playerId.value() + "]";
        }
    }

    /** {@code full} is guarded by the monitor of the instance. */
    private static final class Room {

        private final MatchId matchId;
        private boolean full;

        private Room(MatchId matchId) {
            this.matchId = matchId;
        }
    }
}
