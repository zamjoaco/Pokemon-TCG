package com.pokeduelist.engine.choice;

public enum ChoiceKind {
    /** Draw cards because the opponent took mulligans. Each option is a number of cards. */
    EXTRA_DRAWS,
    /** Replace a knocked out Active Pokemon. Each option is the instance id of a benched Pokemon. */
    PROMOTE_ACTIVE
}
