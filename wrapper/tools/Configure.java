package no.hereme.gameportal.tv;

public final class Configure {
    public static void main(String[] args) {
        TvPage page = new TvPage(System.getenv("TV_START_URL"));
        // java.net.URI rejects raw quotes, backslashes and control characters.
        System.out.println("package no.hereme.gameportal.tv;");
        System.out.println("final class BuildConfig {");
        System.out.println("    static final String TV_START_URL = \"" + page.startUrl + "\";");
        System.out.println("}");
    }
}
