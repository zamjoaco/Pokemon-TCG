package com.pokeduelist.app.catalog.internal;

import static org.assertj.core.api.Assertions.assertThat;

import com.pokeduelist.app.TestcontainersConfiguration;
import java.time.LocalDate;
import java.util.TimeZone;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/** A set's release date must not depend on the time zone of the process that writes or reads it. */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class CatalogDateStorageTests {

    private final TimeZone original = TimeZone.getDefault();

    @Autowired
    CardSetRepository cardSetRepository;

    @AfterEach
    void restoreTimeZone() {
        TimeZone.setDefault(original);
    }

    @Test
    void releaseDateSurvivesWritingAndReadingInDifferentTimeZones() {
        LocalDate releaseDate = LocalDate.of(2014, 2, 5);
        CardSet set = new CardSet("tz-test", "XY", "XY", 146, 146, releaseDate, "XY");

        TimeZone.setDefault(TimeZone.getTimeZone("GMT+02:00"));
        cardSetRepository.save(set);

        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        assertThat(cardSetRepository.findById("tz-test")).get()
                .extracting(CardSet::releaseDate).isEqualTo(releaseDate);
    }
}
