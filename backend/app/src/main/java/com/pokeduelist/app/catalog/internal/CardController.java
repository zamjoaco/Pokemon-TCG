package com.pokeduelist.app.catalog.internal;

import com.pokeduelist.app.catalog.CardLookup;
import com.pokeduelist.app.catalog.CatalogCard;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.S3Exception;

/** Public card data and immutable image objects used by the match board. */
@RestController
@RequestMapping("/api/cards")
class CardController {
    private static final int MAX_IDS = 100;

    private final CardLookup cards;
    private final CardRepository cardDocuments;
    private final CardImageStorage images;

    CardController(CardLookup cards, CardRepository cardDocuments, CardImageStorage images) {
        this.cards = cards;
        this.cardDocuments = cardDocuments;
        this.images = images;
    }

    @GetMapping
    List<CardResponse> cards(@RequestParam(required = false) String ids) {
        if (ids == null || ids.isBlank()) {
            throw new CatalogRequestException("INVALID_CARD_IDS");
        }
        List<String> requested = List.of(ids.split(",", -1));
        if (requested.size() > MAX_IDS || requested.stream().anyMatch(String::isBlank)) {
            throw new CatalogRequestException("INVALID_CARD_IDS");
        }
        Map<String, CatalogCard> found = cards.findAllById(requested).stream()
                .collect(Collectors.toMap(CatalogCard::id, Function.identity()));
        return requested.stream().distinct().map(found::get).filter(card -> card != null)
                .map(CardResponse::from).toList();
    }

    @GetMapping("/{id}/image")
    ResponseEntity<StreamingResponseBody> image(@PathVariable String id,
            @RequestParam(defaultValue = "small") String size) {
        if (!size.equals("small") && !size.equals("large")) {
            throw new CatalogRequestException("INVALID_IMAGE_SIZE");
        }
        Card card = cardDocuments.findById(id).orElseThrow(() -> new CatalogNotFoundException());
        if (card.imageKey() == null || card.imageKey().isBlank()) {
            throw new CatalogNotFoundException();
        }
        ResponseInputStream<GetObjectResponse> stream;
        try {
            stream = images.openPng(card.imageKey() + "/" + size + ".png");
        } catch (S3Exception missing) {
            if (missing.statusCode() == 404) {
                throw new CatalogNotFoundException();
            }
            throw missing;
        }
        StreamingResponseBody body = output -> {
            try (stream) {
                stream.transferTo(output);
            }
        };
        return ResponseEntity.ok().contentType(MediaType.IMAGE_PNG)
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=31536000, immutable")
                .header(HttpHeaders.CONTENT_LENGTH, Long.toString(stream.response().contentLength()))
                .body(body);
    }

    @ExceptionHandler(CatalogRequestException.class)
    ResponseEntity<CatalogError> badRequest(CatalogRequestException exception) {
        return ResponseEntity.badRequest().body(new CatalogError(exception.code, Map.of()));
    }

    @ExceptionHandler(CatalogNotFoundException.class)
    ResponseEntity<CatalogError> notFound() {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(new CatalogError("CARD_NOT_FOUND", Map.of()));
    }

    record CardResponse(String id, String name, CatalogCard.Supertype supertype, List<String> subtypes,
                        Integer hp, List<String> types, List<Attack> attacks,
                        List<CatalogCard.TypeValue> weaknesses, List<CatalogCard.TypeValue> resistances,
                        List<String> retreatCost, String imageUrl) {
        static CardResponse from(CatalogCard card) {
            return new CardResponse(card.id(), card.name(), card.supertype(), card.subtypes(), card.hp(), card.types(),
                    card.attacks().stream().map(Attack::from).toList(), card.weaknesses(), card.resistances(),
                    card.retreatCost(), "/api/cards/" + card.id() + "/image");
        }
    }

    record Attack(String name, List<String> cost, String damage, String text) {
        static Attack from(CatalogCard.Attack attack) {
            return new Attack(attack.name(), attack.cost(), attack.damage(), attack.text());
        }
    }

    record CatalogError(String code, Map<String, Object> details) { }

    static final class CatalogRequestException extends RuntimeException {
        private final String code;

        CatalogRequestException(String code) {
            this.code = code;
        }
    }

    static final class CatalogNotFoundException extends RuntimeException { }
}
