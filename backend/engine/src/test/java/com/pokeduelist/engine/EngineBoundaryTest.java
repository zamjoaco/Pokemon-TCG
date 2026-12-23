package com.pokeduelist.engine;

import static com.tngtech.archunit.core.domain.JavaClass.Predicates.belongToAnyOf;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;

import com.tngtech.archunit.base.DescribedPredicate;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import java.io.Serializable;
import org.junit.jupiter.api.Test;

/** Enforces ADR-004: the engine is pure Java, with no frameworks and no I/O. */
class EngineBoundaryTest {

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
                .check(new ClassFileImporter()
                        .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                        .importPackages("com.pokeduelist.engine"));
    }
}