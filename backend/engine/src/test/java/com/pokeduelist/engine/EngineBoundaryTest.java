package com.pokeduelist.engine;

import static com.tngtech.archunit.core.domain.JavaClass.Predicates.belongToAnyOf;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.domain.AccessTarget.CodeUnitAccessTarget;
import com.tngtech.archunit.core.domain.JavaAccess;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import java.io.Serializable;
import org.junit.jupiter.api.Test;

/**
 * Enforces ADR-004: the engine is pure Java, with no frameworks and no I/O, and takes randomness and time
 * only from its input. Reflection can bypass these rules and is left to code review.
 */
class EngineBoundaryTest {

    private static final JavaClasses ENGINE = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.pokeduelist.engine");

    @Test
    void engineDependsOnlyOnItselfAndJdkWithoutIo() {
        // An allow list rejects Spring, JPA, Hibernate, servlet, JAX-RS, WebSocket and any other library.
        // The JDK packages that do I/O are then excluded one by one.
        var jdkIo = resideInAnyPackage(
                        "java.io..",
                        "java.net..",
                        "java.nio.channels..",
                        "java.nio.file..",
                        "java.sql..",
                        "java.util.logging..")
                .and(DescribedPredicate.not(belongToAnyOf(Serializable.class)));

        classes()
                .should()
                .onlyDependOnClassesThat(resideInAnyPackage("java..", "com.pokeduelist.engine..")
                        .and(DescribedPredicate.not(jdkIo)))
                .because("the engine must stay free of frameworks and I/O (ADR-004)")
                .check(ENGINE);
    }

    @Test
    void engineDoesNotReadClockUnseededRandomnessOrProcess() {
        noClasses()
                .should()
                .accessTargetWhere(DescribedPredicate.describe(
                        "reads the clock, unseeded randomness or the process environment",
                        EngineBoundaryTest::isNonDeterministic))
                .because("the same input must always produce the same result (ADR-004)")
                .check(ENGINE);
    }

    private static boolean isNonDeterministic(JavaAccess<?> access) {
        if (!(access.getTarget() instanceof CodeUnitAccessTarget target)) {
            return false;
        }
        String owner = target.getOwner().getName();
        String name = target.getName();
        boolean noArguments = target.getRawParameterTypes().isEmpty();

        if (owner.startsWith("java.time.") && name.equals("now")) {
            return true;
        }
        return switch (owner) {
            case "java.time.Clock" -> name.startsWith("system") || name.startsWith("tick");
            case "java.lang.System" ->
                name.equals("currentTimeMillis")
                        || name.equals("nanoTime")
                        || name.equals("getenv")
                        || name.startsWith("getProp");
            // A seeded generator is deterministic; the no-argument constructors are not.
            case "java.util.Random", "java.util.SplittableRandom", "java.util.Date" ->
                name.equals("<init>") && noArguments;
            case "java.lang.Math", "java.lang.StrictMath" -> name.equals("random");
            case "java.util.Collections" -> name.equals("shuffle") && target.getRawParameterTypes().size() == 1;
            case "java.util.UUID" -> name.equals("randomUUID");
            case "java.util.random.RandomGenerator" -> name.equals("getDefault") || name.equals("of");
            case "java.security.SecureRandom",
                    "java.util.concurrent.ThreadLocalRandom",
                    "java.util.random.RandomGeneratorFactory",
                    "java.lang.Runtime",
                    "java.lang.ProcessBuilder",
                    "java.lang.Thread" -> true;
            default -> false;
        };
    }
}
