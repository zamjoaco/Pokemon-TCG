package com.pokeduelist.app;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.modulith.Modulithic;

@Modulithic
@SpringBootApplication
public class PokeDuelistApplication {

    public static void main(String[] args) {
        SpringApplication.run(PokeDuelistApplication.class, args);
    }
}
