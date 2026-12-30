package com.pokeduelist.app.game.internal;

import com.pokeduelist.app.game.Seat;
import java.security.Principal;

/** The user of a STOMP session. Its name addresses the player of one match and never contains the key. */
record SeatPrincipal(Seat seat) implements Principal {

    @Override
    public String getName() {
        return seat.matchId().value() + ":" + seat.playerId().value();
    }
}
