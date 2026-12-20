# gorunurluk-pano-acik

<p align="center">
  <img src=".github/kapak.png" alt="Dashboard with clicks, impressions, audit scores and a daily trend for a fictional site" width="100%">
</p>

<p align="center"><b>See how your sites do in search and with AI crawlers, then approve fixes from the same page.</b></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-PolyForm%20Noncommercial-0b2545" alt="license: PolyForm Noncommercial"></a>
  <a href="pano.js"><img src="https://img.shields.io/badge/dependencies-none-2e7d32" alt="dependencies: none"></a>
  <a href="veri.json"><img src="https://img.shields.io/badge/data-fictional-0b2545" alt="data: fictional"></a>
</p>

<p align="center">
  <a href="#try-it">Try it</a> · <a href="#what-it-shows">What it shows</a> · <a href="#use-your-own-data">Use your own data</a> · <a href="README.tr.md">Türkçe</a>
</p>


I run two sites and wanted one page that says what changed this week and what to fix next. This is that page, with made-up sites and numbers in place of mine.

## Try it

```bash
git clone https://github.com/FlyerFukas/gorunurluk-pano-acik.git
cd gorunurluk-pano-acik
python -m http.server 8000     # open http://localhost:8000
```

There is nothing to install. The interface is in Turkish.

## What it shows

- Clicks and impressions for the last 28 days, next to the 28 days before.
- Searches where moving up to third place would bring the most extra clicks.
- Visits from AI crawlers such as ClaudeBot and OAI-SearchBot, by language.
- Audit findings and a weekly list of suggested fixes.
- What happened after a fix went live.

## Approving a fix

On Vercel, the approve button opens a GitHub issue for the fix. When a pull request is ready, the publish button merges it. That means it can change a live site, so every request sits behind a password (`PANO_PAROLA`), and the page stays closed if the password is not set. The GitHub token is read from `GH_ONAY_TOKEN` on the server.

```bash
node --test test/onay.test.js    # 6 passing, GitHub is mocked
```

## Use your own data

Replace `veri.json` with your own numbers in the same shape, and change the site names in `pano.js`. The script that collects data from Search Console and Cloudflare is not part of this repo. Writing an open one would be a good first contribution.

## Licence

Source-available. Free for personal use, study and research under [PolyForm Noncommercial 1.0.0](LICENSE). Commercial use needs a licence, see [COMMERCIAL.md](COMMERCIAL.md).
