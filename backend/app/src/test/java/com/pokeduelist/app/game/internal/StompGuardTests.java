package com.pokeduelist.app.game.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.pokeduelist.app.game.Seat;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.PlayerId;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;

class StompGuardTests {

    private static final Seat SEAT = new Seat(new MatchId("m-1"), new PlayerId("p2"));

    private final StompGuard guard =
            new StompGuard(key -> "good-key".equals(key) ? Optional.of(SEAT) : Optional.empty());

    @Test
    void theKeyIsRemovedFromTheFrameWhetherItIsKnownOrNot() {
        Message<byte[]> known = connect("good-key");
        guard.preSend(known, null);

        assertThat(StompHeaderAccessor.wrap(known).getUser().getName()).isEqualTo("m-1:p2");
        assertThat(known.toString()).doesNotContain("good-key");

        Message<byte[]> unknown = connect("bad-key");
        assertThatThrownBy(() -> guard.preSend(unknown, null)).isInstanceOf(MessageDeliveryException.class);
        assertThat(unknown.toString()).doesNotContain("bad-key");
    }

    @Test
    void framesBeforeConnectingAreRefused() {
        for (StompCommand command : new StompCommand[] {StompCommand.SUBSCRIBE, StompCommand.SEND}) {
            var frame = StompHeaderAccessor.create(command);
            frame.setDestination(command == StompCommand.SEND ? "/app/matches/m-1/commands" : "/user/queue/match");
            assertThatThrownBy(() -> guard.preSend(message(frame), null))
                    .isInstanceOf(MessageDeliveryException.class);
        }
    }

    @ParameterizedTest
    @ValueSource(strings = {"/user/queue/match", "/user/queue/errors"})
    void theQueuesOfTheContractAreAccepted(String destination) {
        Message<byte[]> subscribe = subscribe(destination);

        assertThat(guard.preSend(subscribe, null)).isSameAs(subscribe);
    }

    /** The broker reads a subscription as a pattern, so one that is not exact could match other sessions. */
    @ParameterizedTest
    @ValueSource(strings = {"/user/queue/{x:.*)|(.*}", "/user/queue/**", "/user/queue/match/extra",
            "/user/queue/matc*", "/user/queue/"})
    void anyOtherSubscriptionIsRefused(String destination) {
        assertThatThrownBy(() -> guard.preSend(subscribe(destination), null))
                .isInstanceOf(MessageDeliveryException.class)
                .hasMessage("Destination not allowed");
    }

    private static Message<byte[]> subscribe(String destination) {
        var frame = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        frame.setUser(new SeatPrincipal(SEAT));
        frame.setDestination(destination);
        return message(frame);
    }

    private static Message<byte[]> connect(String key) {
        var frame = StompHeaderAccessor.create(StompCommand.CONNECT);
        frame.setNativeHeader(StompGuard.KEY_HEADER, key);
        return message(frame);
    }

    private static Message<byte[]> message(StompHeaderAccessor frame) {
        frame.setLeaveMutable(true);
        return MessageBuilder.createMessage(new byte[0], frame.getMessageHeaders());
    }
}
