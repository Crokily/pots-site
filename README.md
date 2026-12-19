# pots.sh

Source of [pots.sh](https://pots.sh), the website of [pi-durable-bot (Pots)](https://github.com/Crokily/pi-durable-bot): an open-source AI coworker that acts on its own.

## Build

No dependencies. Needs Node.js 20 or later.

```bash
node build.mjs            # local build into dist/, pages keep noindex
node build.mjs --release  # the build to deploy
```

- `static/`: the home page, styles, scripts and assets.
- `content/`: the text of the comparison pages, `/alternatives` and `/agents` (format in `content/SCHEMA.md`), the Markdown home page and `llms.txt`.
- `build.mjs`: writes every page and its Markdown twin to `dist/`.
- `card-kit/`: the weekly card kit that a Pots bot downloads when someone sends it `make my weekly card: pots.sh/card`. `build.mjs` serves its `SKILL.md` as `/card.md` and packs the folder as `/card-kit.tar.gz`; `card-kit-zh/` (the Chinese font, 2 MB) becomes `/card-kit-zh.tar.gz`, which a bot fetches only for a card in Chinese; the page is `content/card.json`. `CARD_BASE=http://127.0.0.1:8765/card node build.mjs` points the bot's links at a local server for a test.
- `.github/workflows/indexnow.yml`: after each deploy, sends the pages that changed to IndexNow (Bing and other engines).
- Keep the search engines' verification: `static/BingSiteAuth.xml`, the IndexNow key `static/<key>.txt` and the `google-site-verification` tag in `static/index.html`.

Cloudflare Pages builds it with `node build.mjs --release` and serves `dist/`.

## License

MIT
