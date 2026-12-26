package com.pokeduelist.app.game.internal;

import com.pokeduelist.engine.api.Command;
import com.pokeduelist.engine.choice.ChoiceId;
import com.pokeduelist.engine.model.InstanceId;
import java.util.ArrayList;
import java.util.List;
import tools.jackson.core.JsonGenerator;
import tools.jackson.core.JsonParser;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.SerializationContext;
import tools.jackson.databind.ValueDeserializer;
import tools.jackson.databind.ValueSerializer;

/**
 * {@link Command} as JSON: {@code type} is the record name. Reading is strict, so that a missing or mistyped field
 * is a malformed message instead of a default value.
 */
final class CommandJson {

    private CommandJson() {
    }

    static final class Serializer extends ValueSerializer<Command> {

        @Override
        public void serialize(Command command, JsonGenerator json, SerializationContext context) {
            json.writeStartObject();
            json.writeStringProperty("type", command.getClass().getSimpleName());
            switch (command) {
                case Command.ChooseOpening opening -> {
                    json.writeStringProperty("active", opening.active().value());
                    writeStrings(json, "bench", opening.bench().stream().map(InstanceId::value).toList());
                }
                case Command.PlaceBasic place -> {
                    json.writeNumberProperty("expectedVersion", place.expectedVersion());
                    json.writeStringProperty("card", place.card().value());
                }
                case Command.AttachEnergy attach -> {
                    json.writeNumberProperty("expectedVersion", attach.expectedVersion());
                    json.writeStringProperty("card", attach.card().value());
                    json.writeStringProperty("target", attach.target().value());
                }
                case Command.Attack attack -> {
                    json.writeNumberProperty("expectedVersion", attack.expectedVersion());
                    json.writeNumberProperty("attackIndex", attack.attackIndex());
                }
                case Command.EndTurn end -> json.writeNumberProperty("expectedVersion", end.expectedVersion());
                case Command.ResolveChoice resolve -> {
                    json.writeNumberProperty("expectedVersion", resolve.expectedVersion());
                    json.writeStringProperty("choiceId", resolve.choiceId().value());
                    writeStrings(json, "selection", resolve.selection());
                }
                case Command.Concede concede -> {
                }
            }
            json.writeEndObject();
        }

        private static void writeStrings(JsonGenerator json, String name, List<String> values) {
            json.writeName(name);
            json.writeStartArray();
            values.forEach(json::writeString);
            json.writeEndArray();
        }
    }

    static final class Deserializer extends ValueDeserializer<Command> {

        @Override
        public Command deserialize(JsonParser parser, DeserializationContext context) {
            JsonNode node = context.readTree(parser);
            return switch (text(context, node.get("type"), "type")) {
                case "ChooseOpening" -> new Command.ChooseOpening(
                        instance(context, node, "active"),
                        texts(context, node, "bench").stream().map(InstanceId::new).toList());
                case "PlaceBasic" -> new Command.PlaceBasic(version(context, node), instance(context, node, "card"));
                case "AttachEnergy" -> new Command.AttachEnergy(version(context, node),
                        instance(context, node, "card"), instance(context, node, "target"));
                case "Attack" -> new Command.Attack(version(context, node), attackIndex(context, node));
                case "EndTurn" -> new Command.EndTurn(version(context, node));
                case "ResolveChoice" -> new Command.ResolveChoice(version(context, node),
                        new ChoiceId(text(context, node.get("choiceId"), "choiceId")),
                        texts(context, node, "selection"));
                case "Concede" -> new Command.Concede();
                default -> context.reportInputMismatch(Command.class, "unknown command type");
            };
        }

        private static InstanceId instance(DeserializationContext context, JsonNode node, String field) {
            return new InstanceId(text(context, node.get(field), field));
        }

        private static String text(DeserializationContext context, JsonNode value, String field) {
            if (value == null || !value.isString()) {
                return context.reportInputMismatch(Command.class, "'%s' must be a string", field);
            }
            return value.stringValue();
        }

        private static List<String> texts(DeserializationContext context, JsonNode node, String field) {
            JsonNode array = node.get(field);
            if (array == null || !array.isArray()) {
                return context.reportInputMismatch(Command.class, "'%s' must be an array", field);
            }
            List<String> values = new ArrayList<>();
            array.forEach(value -> values.add(text(context, value, field)));
            return values;
        }

        private static long version(DeserializationContext context, JsonNode node) {
            JsonNode value = node.get("expectedVersion");
            if (value == null || !value.isIntegralNumber() || !value.canConvertToLong()) {
                return context.<Long>reportInputMismatch(Command.class, "'expectedVersion' must be an integer");
            }
            return value.longValue();
        }

        private static int attackIndex(DeserializationContext context, JsonNode node) {
            JsonNode value = node.get("attackIndex");
            if (value == null || !value.isIntegralNumber() || !value.canConvertToInt()) {
                return context.<Integer>reportInputMismatch(Command.class, "'attackIndex' must be an integer");
            }
            return value.intValue();
        }
    }
}
