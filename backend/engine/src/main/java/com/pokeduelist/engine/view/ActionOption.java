package com.pokeduelist.engine.view;

import com.pokeduelist.engine.api.Command;

/** A command that is ready to be sent. */
public record ActionOption(Command command) {
}
