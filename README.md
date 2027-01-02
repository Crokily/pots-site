# pots.sh

Source of [pots.sh](https://pots.sh), the website of [pi-durable-bot (Pots)](https://github.com/Crokily/pi-durable-bot): an open-source AI coworker that acts on its own.

## Build

No dependencies. Needs Node.js 20 or later.

```bash
node build.mjs            # local build into dist/, pages keep noindex
node build.mjs --release  # the build to deploy
```

- `static/`: the home page, styles, scripts and assets. The fonts (Geist and DM Mono, their Latin part, from Google Fonts) are in `static/fonts/`: a page that loads them from Google stays white where Google does not answer.
- `static/zh.html`: the home page in Chinese, [pots.sh/zh](https://pots.sh/zh). It has the layout, `home.css` and `home.js` of `static/index.html`, and the words of `README.zh-CN.md` in the Pots repository. When a fact changes on the home page, change it here too.
- `content/`: the text of the comparison pages, `/alternatives` and `/agents` (format in `content/SCHEMA.md`), the Markdown home page and `llms.txt`.
- `build.mjs`: writes every page and its Markdown twin to `dist/`.
- `card-kit/`: the weekly card kit that a Pots bot downloads when someone sends it `make my weekly card: pots.sh/card`. `build.mjs` serves its `SKILL.md` as `/card.md` and packs the folder as `/card-kit.tar.gz`; `card-kit-zh/` (the Chinese font, 2 MB) becomes `/card-kit-zh.tar.gz`, which a bot fetches only for a card in Chinese; the page is `content/card.json`. `CARD_BASE=http://127.0.0.1:8765/card node build.mjs` points the bot's links at a local server for a test.
- `docs/`: the Markdown of [pots.sh/docs](https://pots.sh/docs), a copy of `docs/` in the Pots repository: change it there, not here. `.github/workflows/plugins.yml` takes it over within the hour, once it is on main there. `content/docs.json` says which file is which page, in what order, and which parts of a page start closed. A link to a file that is not a page here goes to GitHub.
- `functions/` and `install/`: [pots.sh/install.sh](https://pots.sh/install.sh) and [pots.sh/install.ps1](https://pots.sh/install.ps1), two Cloudflare Pages Functions. Each request gets the script from the latest release of the Pots repository and answers with its bytes, not a redirect, so the install line works where GitHub cannot be reached. Change the scripts in `scripts/` there; a release puts them here with no deploy. Every file in `functions/` becomes a route, so the shared code and its tests are in `install/`. Tests: `node --test install/serve.test.mjs`; with `ORIGIN=https://<preview>.pots-site.pages.dev` in front, they also compare that deployment with GitHub.
- `functions/count.js` and `count/` implement [pots.sh/count](https://pots.sh/count). `GET /count` shows yesterday's total, the last seven complete days, and counts by version for yesterday and today so far.
  - Each running Pots can send `POST /count` with `{"version":"0.9.17"}` once per UTC day. The Function checks the exact version of `pi-durable-bot` on npm, including `-next` builds. It increments the day's count for that version and returns 204. Invalid reports and unpublished versions get 400. If the npm lookup or database write fails, the Function returns 503 so Pots can retry.
  - Each Function instance counts up to five reports per IP address per UTC day across all versions. Further reports get 429. The instance keeps `CF-Connecting-IP` and its counter only in memory. It clears them on the first request of a new UTC day. The Function never writes IP addresses to logs or storage. Another instance or a restart can let more reports through.
  - D1 stores only the UTC day, version, and count. Apply [count/schema.sql](count/schema.sql) to the databases bound as `COUNT` (`pots-count` in production and `pots-count-preview` in previews). Run `node --test count/serve.test.mjs` with Node.js 22.13 or later for the built-in SQLite module.
- `vendor/`: [marked](https://github.com/markedjs/marked) 18.0.11, which reads that Markdown.
- `plugins/`: the list of [pots.sh/plugins](https://pots.sh/plugins). Every 30 minutes a routine of the bot Probe starts `.github/workflows/plugins.yml` (GitHub's own timer runs an hourly job of many repositories only about every 6 hours, so it is just the spare), which runs `collect.mjs`, which finds the GitHub repositories with the topic `pots-plugin` and commits `list.json` when a plugin came or went or one we checked has new code, and once a day for new stars and dates (Cloudflare Pages builds each commit, 500 a month on its free plan, so `collect.mjs` stops at 400 in 30 days and goes on once a day). We edit only `notes.json`: `added`, repositories shown without the topic (take one out when its author has added the topic, so that removing the topic takes it off the page); `texts`, our words instead of a repository's description; `checked`, the commit and date of a check; `demos`, quick examples of ours, labelled Demo and not Made by us; `hidden`, the GitHub ID of a repository that must not show (`gh api repos/<owner>/<name> --jq .id`), gone at the next build. The words are in `content/plugins.json`. GitHub's search gives at most 1,000 repositories. Tests: `node --test plugins/collect.test.mjs`.
- `.github/workflows/indexnow.yml`: after each deploy, sends the pages that changed to IndexNow (Bing and other engines).
- Keep the search engines' verification: `static/BingSiteAuth.xml`, the IndexNow key `static/<key>.txt` and the `google-site-verification` tag in `static/index.html`.

Cloudflare Pages builds it with `node build.mjs --release` and serves `dist/`.

## License

MIT
