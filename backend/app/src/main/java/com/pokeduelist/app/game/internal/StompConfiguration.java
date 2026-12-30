package com.pokeduelist.app.game.internal;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.scheduling.TaskScheduler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/** STOMP part of the match contract (section 3). Boot converts the messages with the application JsonMapper. */
@Configuration(proxyBeanMethods = false)
@EnableWebSocketMessageBroker
class StompConfiguration implements WebSocketMessageBrokerConfigurer {

    static final String USER_PREFIX = "/user";

    private static final long HEARTBEAT_MILLIS = 10_000;

    private final StompGuard guard;
    private final TaskScheduler heartbeats;
    private final String[] allowedOrigins;

    /** The scheduler is lazy because the broker configuration that declares it depends on this class. */
    StompConfiguration(StompGuard guard,
            @Lazy @Qualifier("messageBrokerTaskScheduler") TaskScheduler heartbeats,
            @Value("${game.websocket.allowed-origins}") String[] allowedOrigins) {
        this.guard = guard;
        this.heartbeats = heartbeats;
        this.allowedOrigins = allowedOrigins;
    }

    /** Do not enable {@code preserveReceiveOrder}: it swallows the refusals of {@link StompGuard}. */
    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOrigins(allowedOrigins);
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix(USER_PREFIX);
        registry.enableSimpleBroker("/queue")
                .setTaskScheduler(heartbeats)
                .setHeartbeatValue(new long[] {HEARTBEAT_MILLIS, HEARTBEAT_MILLIS});
        // Messages leave through a thread pool: without this, the updates of a match could arrive out of order.
        registry.setPreservePublishOrder(true);
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(guard);
    }
}
