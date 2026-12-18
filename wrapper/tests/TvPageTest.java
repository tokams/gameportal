package no.hereme.gameportal.tv;

public final class TvPageTest {
    public static void main(String[] args) {
        String original = "https://TV.example.org/display%2Fmain?lang=pl&x=a+b%23c#seat/1";
        TvPage page = new TvPage(original);
        if (!original.equals(page.startUrl)) throw new AssertionError("Start URL changed");
        expect(page, true, original, "HTTPS://tv.example.org:443/next", "https://tv.EXAMPLE.org");
        expect(page, false, "https://tv.example.org:8443", "https://tv.example.org.evil.test/",
            "https://tv.example.org@evil.test/", "https://sub.tv.example.org/", "https://example.org/");
        TvPage custom = new TvPage("https://tv.example.org:8443");
        expect(custom, true, "https://TV.example.org:8443/room?x=1#join");
        expect(custom, false, original, "https://tv.example.org:443/", "https://tv.example.org:8444");

        for (String value : new String[] {null, "", " ", "/display", "//tv.example.org", "https:///display",
                "https://", "http://tv.example.org:443/", "file:///android_asset/foo", "intent://tv.example.org",
                "javascript:alert(1)", "data:text/html,foo", "https://tv.example.org:0",
                "https://tv.example.org:", "https://tv.example.org:invalid", "https://tv.example.org:65536",
                "https://user:pass@tv.example.org/", "https://tv.example.org/a b", "https://tv.example.org/%XX",
                "https://evil.test\\@tv.example.org/", "https://tv.example.org/\"foo\""}) {
            expect(page, false, value);
            try {
                new TvPage(value);
                throw new AssertionError("Accepted invalid setting " + value);
            } catch (IllegalArgumentException expected) {
                // Invalid build settings must stop the build.
            }
        }
        System.out.println("Start URL and navigation checks passed.");
    }

    private static void expect(TvPage page, boolean allowed, String... urls) {
        for (String url : urls) {
            if (page.allows(url) != allowed) throw new AssertionError("Wrong navigation result for " + url);
        }
    }
}
