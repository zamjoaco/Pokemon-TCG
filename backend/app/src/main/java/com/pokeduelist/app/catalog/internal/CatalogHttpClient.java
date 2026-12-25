package com.pokeduelist.app.catalog.internal;

import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.Arrays;
import java.util.Map;
import java.util.function.Function;
import org.springframework.core.retry.RetryPolicy;
import org.springframework.core.retry.RetryTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** HTTP GET with retries for what may pass on its own: 5xx, 429, timeouts and broken bodies. */
final class CatalogHttpClient {
    private static final int MAX_RETRIES = 3;
    private static final Duration MAX_TOTAL_TIME = Duration.ofMinutes(1);
    private static final byte[] PNG_SIGNATURE = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};

    private final RestClient restClient;
    private final RetryTemplate retry;
    private final JsonMapper jsonMapper;

    CatalogHttpClient(JsonMapper jsonMapper, Duration requestTimeout, Duration retryDelay) {
        this.jsonMapper = jsonMapper;
        JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(HttpClient.newBuilder()
                .connectTimeout(requestTimeout).followRedirects(HttpClient.Redirect.NORMAL).build());
        requestFactory.setReadTimeout(requestTimeout);
        this.restClient = RestClient.builder().requestFactory(requestFactory).build();
        this.retry = new RetryTemplate(RetryPolicy.builder().maxRetries(MAX_RETRIES).delay(retryDelay).multiplier(2)
                .timeout(MAX_TOTAL_TIME).predicate(CatalogHttpClient::mayPassOnItsOwn).build());
    }

    /** Parses the body whatever its content type is: the fallback serves JSON as plain text. */
    JsonNode getJson(String url, Map<String, String> headers) {
        return get(url, headers, jsonMapper::readTree);
    }

    /** Rejects a body that is not a PNG, so an error page is never stored as a card image. */
    byte[] getPng(String url) {
        return get(url, Map.of(), body -> {
            if (!Arrays.equals(PNG_SIGNATURE, Arrays.copyOf(body, PNG_SIGNATURE.length))) {
                throw new IllegalStateException("Not a PNG image: " + url);
            }
            return body;
        });
    }

    private <T> T get(String url, Map<String, String> headers, Function<byte[], T> reader) {
        return retry.invoke(() -> {
            byte[] body = restClient.get().uri(URI.create(url)).accept(MediaType.ALL)
                    .headers(target -> headers.forEach(target::set)).retrieve().body(byte[].class);
            if (body == null) throw new IllegalStateException("Empty response from " + url);
            return reader.apply(body);
        });
    }

    private static boolean mayPassOnItsOwn(Throwable failure) {
        return !(failure instanceof HttpClientErrorException error)
                || error.getStatusCode().isSameCodeAs(HttpStatus.TOO_MANY_REQUESTS);
    }
}
