# Outfit

Self-hosted rather than linked from Google Fonts, so the site makes no
third-party requests and still works with no network.

`outfit-latin.woff2` is the Latin subset of the variable font, covering weights
300 to 700 in a single 32KB file. Licensed under the SIL Open Font License 1.1;
the full text is in `OFL.txt`.

To refresh it:

```sh
curl -A "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120" \
  "https://fonts.googleapis.com/css2?family=Outfit:wght@300..700&display=swap"
# then download the URL from the /* latin */ block
```
