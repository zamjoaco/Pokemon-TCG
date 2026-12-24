package com.pokeduelist.app.catalog.internal;

import java.util.List;
import tools.jackson.databind.JsonNode;

/**
 * Where the raw data of a set comes from. Strategy pattern: the importer tries the API source first and switches to the
 * fallback source when it keeps failing, without knowing how either one reads the data.
 */
interface CardSource {

    String name();

    /** Returns the whole set or throws; it never returns part of it. */
    SetData fetch(String setId);

    /** Every card carries its set under {@code set}, as the API sends it and the mapper expects. */
    record SetData(JsonNode set, List<JsonNode> cards) { }
}
