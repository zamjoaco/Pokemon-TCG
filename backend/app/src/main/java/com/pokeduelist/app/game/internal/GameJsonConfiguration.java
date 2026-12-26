package com.pokeduelist.app.game.internal;

import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.choice.ChoiceId;
import com.pokeduelist.engine.model.CardId;
import com.pokeduelist.engine.model.InstanceId;
import com.pokeduelist.engine.model.MatchId;
import com.pokeduelist.engine.model.PlayerId;
import java.util.function.Function;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import tools.jackson.core.JsonGenerator;
import tools.jackson.databind.JacksonModule;
import tools.jackson.databind.SerializationContext;
import tools.jackson.databind.ValueSerializer;
import tools.jackson.databind.module.SimpleModule;

/**
 * JSON conventions of the match contract for the engine types, which carry no annotations. Boot adds the module to
 * the application {@code JsonMapper}, so REST and STOMP share it.
 */
@Configuration(proxyBeanMethods = false)
class GameJsonConfiguration {

    @Bean
    JacksonModule gameJsonModule() {
        var module = new SimpleModule("game");
        asString(module, PlayerId.class, PlayerId::value);
        asString(module, MatchId.class, MatchId::value);
        asString(module, CardId.class, CardId::value);
        asString(module, InstanceId.class, InstanceId::value);
        asString(module, ChoiceId.class, ChoiceId::value);
        module.addSerializer(Command.class, new CommandJson.Serializer());
        module.addDeserializer(Command.class, new CommandJson.Deserializer());
        return module;
    }

    private static <T> void asString(SimpleModule module, Class<T> type, Function<T, String> value) {
        module.addSerializer(type, new ValueSerializer<T>() {
            @Override
            public void serialize(T id, JsonGenerator json, SerializationContext context) {
                json.writeString(value.apply(id));
            }
        });
    }
}
