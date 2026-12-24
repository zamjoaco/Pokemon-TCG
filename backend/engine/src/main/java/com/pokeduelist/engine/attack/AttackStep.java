package com.pokeduelist.engine.attack;

import com.pokeduelist.engine.api.Rejected;
import java.util.Optional;

/**
 * One step of the attack sequence of RF-01c (Chain of Responsibility). A rejection stops the chain. Only the steps a
 * damage-only attack needs exist: energy requirement (1) and damage (6).
 */
interface AttackStep {

    Optional<Rejected> run(AttackContext attack);
}
