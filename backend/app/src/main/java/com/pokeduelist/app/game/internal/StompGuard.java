package com.pokeduelist.app.game.internal;

import com.pokeduelist.app.game.GameErrorCode;
import com.pokeduelist.app.game.PlayerKeys;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;

/**
 * Authenticates {@code CONNECT} frames by player key and limits where a client may subscribe and send. An exception
 * thrown here reaches the client as an {@code ERROR} frame and closes the connection.
 */
@Component
class StompGuard implements ChannelInterceptor {

    static final String KEY_HEADER = "playerKey";

    private final PlayerKeys keys;

    StompGuard(PlayerKeys keys) {
        this.keys = keys;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        var frame = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (frame == null || frame.getMessageType() == null) {
            return message;
        }
        switch (frame.getMessageType()) {
            case CONNECT -> authenticate(frame);
            case SUBSCRIBE -> requireDestination(frame, "/user/queue/");
            // Otherwise a client could send straight to the broker and forge a message to the opponent.
            case MESSAGE -> requireDestination(frame, "/app/");
            default -> {
            }
        }
        return message;
    }

    private void authenticate(StompHeaderAccessor frame) {
        String key = frame.getFirstNativeHeader(KEY_HEADER);
        // Spring keeps the frame in events and exceptions, which may be logged.
        frame.removeNativeHeader(KEY_HEADER);
        frame.setUser(keys.seat(key).map(SeatPrincipal::new)
                .orElseThrow(() -> new MessageDeliveryException(GameErrorCode.INVALID_KEY.name())));
    }

    private static void requireDestination(StompHeaderAccessor frame, String prefix) {
        String destination = frame.getDestination();
        if (frame.getUser() == null || destination == null || !destination.startsWith(prefix)) {
            throw new MessageDeliveryException("Destination not allowed");
        }
    }
}
