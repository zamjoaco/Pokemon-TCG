package com.pokeduelist.app.catalog.internal;

import java.util.List;
import tools.jackson.databind.JsonNode;

/** Where the raw data of a set comes from. */
interface CardSource {

    String name();

    /** Returns the whole set or throws; it never returns part of it. */
    SetData fetch(String setId);

    /** Every card carries its set under {@code set}, as the API sends it and the mapper expects. */
    record SetData(JsonNode set, List<JsonNode> cards) { }
}
