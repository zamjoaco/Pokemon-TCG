package com.pokeduelist.engine;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

class EngineInfoTest {

    @Test
    void reportsXy1Ruleset() {
        assertEquals("XY1", EngineInfo.ruleset());
    }
}
