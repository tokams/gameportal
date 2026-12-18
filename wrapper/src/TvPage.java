package no.hereme.gameportal.tv;

import java.net.URI;

/** The build and the WebView use the same URL parser and origin rules. */
final class TvPage {
    final String startUrl;
    private final URI start;

    TvPage(String value) {
        start = parseHttps(value);
        if (start == null) {
            throw new IllegalArgumentException("TV_START_URL must be an absolute HTTPS URL without credentials");
        }
        startUrl = value;
    }

    boolean allows(String value) {
        URI target = parseHttps(value);
        return target != null && start.getHost().equalsIgnoreCase(target.getHost())
            && effectivePort(start) == effectivePort(target);
    }

    private static int effectivePort(URI uri) {
        return uri.getPort() == -1 ? 443 : uri.getPort();
    }

    private static URI parseHttps(String value) {
        if (value == null) return null;
        URI uri;
        try {
            uri = URI.create(value);
        } catch (IllegalArgumentException malformedUrl) {
            return null;
        }
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null
                || uri.getRawUserInfo() != null || uri.getRawAuthority().endsWith(":")
                || effectivePort(uri) < 1 || effectivePort(uri) > 65535) {
            return null;
        }
        return uri;
    }
}
