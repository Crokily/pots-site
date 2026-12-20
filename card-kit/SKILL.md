---
name: pots-weekly-card
description: Make the person's weekly card, four images of what their Pots bots did for them this week, from the bots' own records on this computer, in the style of {{BASE}}, in the language they wrote in. Use when someone asks for their weekly card, for example "make my weekly card: pots.sh/card", "帮我做本周周卡：pots.sh/card" or "faz meu card da semana: pots.sh/card".
---

# Your weekly card

Someone asked you for their weekly card. You make four images of what their Pots bots did for them in the last 7 days, read from the bots' own records on this computer, in the language they wrote to you in, and send them back in the chat, ready to post. You post nothing yourself: they look first and share it if they want.

Model: picking the week's highlights and fitting them on the card takes judgment. It works best on a strong model (it was tested with Claude Opus 5.5). If you run on a small or fast model, tell them the card may come out plainer, and that switching to a stronger model for this one task gives a better card.

What you need: Node.js 24 or newer (Pots runs on it), `tar`, and a Chrome, Chromium, Edge or Brave on this computer (step 6 says what to do without one). Nothing else, and no account. It takes many steps: tell them you are on it (one short line, no time estimate), and if you can start children (sub-agents), do steps 1 to 6 in one; a child cannot send, so it gives you the image paths and you send them.

## 1. Get the kit

In a new folder of your workspace, such as `weekly-card/<today's date>/`:

```sh
curl -fsSL {{BASE}}-kit.tar.gz | tar -xz                                # macOS, Linux
curl.exe -fsSL -o kit.tar.gz {{BASE}}-kit.tar.gz; tar -xzf kit.tar.gz   # Windows PowerShell
```

You get `kit/`: `gather.mjs` (reads the week), `render.mjs` and `deck.html` (draw the images), `example-card.json` (and `.zh.json`, `.pt.json`), `assets/` (fonts and art), and this file.

A card in Chinese also needs the Chinese font (2 MB). In the same folder:

```sh
curl -fsSL {{BASE}}-kit-zh.tar.gz | tar -xz                                   # macOS, Linux
curl.exe -fsSL -o kit-zh.tar.gz {{BASE}}-kit-zh.tar.gz; tar -xzf kit-zh.tar.gz   # Windows PowerShell
```

## 2. Read the week

```sh
node kit/gather.mjs --me "<their name as the chat shows it>" --out week
```

- It reads every bot on this computer (each `~/.pots/bots/<id>/bot.sqlite`, or under `$POTS_HOME`; `--home <dir>` if `pots status` shows another home), read-only, over the last 7 days, today included. It also reads each bot's `bot.json` and `responsibilities.md` (or the start of its `AGENTS.md`), and, to price the week, pi's `auth.json` and `models.json`, from which it takes only whether each sign-in is a subscription, an API key or a local model, never a key. It writes only into `--out` and sends nothing. "My weekly card" from someone with several bots means all of them; `--bots <id>,<id>` for some, such as only you when they ask about you alone. `--days N`, or `--from YYYY-MM-DD --to YYYY-MM-DD` (the end day not included).
- `--me`: the person who asked, by their name or their address from your wake. Their messages, in every bot's log, tell when they were away. The same name on other chat apps counts too, and the person on the terminal always does. Without it, it takes the person who writes to the bots most in DMs; check that it is the right one in what it prints.
- It writes `week/stats.json` (numbers only, and `what_each_counts`), `week/journal/<bot>.md` and `week/private-words.json`, and prints a summary and warnings. Read them.
- A journal is PRIVATE: each bot's week as a timeline, from which you choose the highlights. ← their messages to the bot, → what the bot sent (the last message of a run), ⊕ a sub-agent and what it was for, ⚑ what a sub-agent reported, ⟳ a routine (work nobody asked for), ▣ a page it made, ✋🔑🔐 times it needed them, ☾ while they were away (6 hours or more since their last message). Never send or quote a journal.

## 3. Choose what goes on the card

The card shows what the bots did for this person this week, honestly, in a way a stranger gets at a glance. Read `stats.json`, then each journal; a bot's `notes.md` and memory can tell you what a job was for. With two or more bots, or a journal over 60 KB, give each journal to a child: "From this journal, list the 3 to 8 jobs the bot finished for the person this week and up to 2 things that happened while they were away (☾), each with its times and how you know it was finished; plain words, no names of people, companies or places." Then choose from their lists.

- Cover: one big number with what it counts (usually the actions: `totals.actions`, "actions on my computer"); a line that makes it felt (`seconds_per_action`: "one every 14 seconds, day and night"; when that is slower than one a minute, another line, such as its busiest day); 2 or 3 rows from `stats.json`, such as sub-agents, most working at once (with its time) and times they needed me.
- Receipt: one group per bot, 2 to 6 rows each (6 to 18 rows in all; a quiet week can count its checks nobody asked for, the messages it heard and let pass, the pages it made), a count and a finished job: "3 Pots releases", "1 grocery delivery tracked", "1 price check at 2 pharmacies". Outcomes, not activity ("read 40 files" is not a job). A count of many (12 posts) must come from counting what the journal shows. One feature: the biggest single job, such as `totals.biggest_fanout` ("79 sub-agents on one research job"). A last group for all the bots together, such as pages made for me and work nobody asked for (`totals.proactive`: "117 looks nobody asked for → 68 found something").
- Night: two short timelines (2 to 4 events each, real times from the journal) of one or two things that happened while they were away, each ending with what came of it, or with "My first message of the day". The band between them: their hours away and what ran in them (`totals.offline`). One story only: split it into its night and its morning. Nothing worth showing: `"night": null`, and the card has three images.
- People: how often the bots needed them (`totals.hands`), with only the kinds ("2 passwords, 1 CAPTCHA", from the ✋🔑🔐 lines) and their minutes on the screen as a stamp. None at all: "They never needed me" is the best line of the card. Then one row per bot (at most 6): a name its numbers earn ("The shipper", "The quiet one"), its job ("Dev bot"), one number, and if you like a dry aside ("Knows its lane.").

Write as the person, in the first person, in the language they wrote to you in.

- English: short, plain, a little proud, dry humour welcome, no hype words. One bot: "My bot this week", "It only needed me twice", "Meet my bot".
- Every other language: the card is a plain receipt, nouns and numbers. No names for the bots ("The shipper"), no asides, no jokes, no slogans, no English wordplay put into their language: in another language they read as a translation. Write it the way a person there says it, not a translation of an English line: short, spoken, common words, one idea per line, active voice, the same word for the same thing each time (simplified technical writing, like ASD-STE100). Keep product and tech names as people there say them: Pots, PR, CAPTCHA, 2FA, API, bot, sub-agent ("子 agent" in Chinese, "subagentes" in Portuguese). In the crew, `name` is the bot's job, the same as `role` ("开发 bot"), `stat` is its numbers, and there is no `aside`.

The card's own words (the cost line, the stamp, TOTAL, PAID WITH) are built in for `"lang"`: `"en"`, `"zh"` (Simplified Chinese) and `"pt"` (Portuguese, Brazil), each with an example card: `example-card.json`, `example-card.zh.json`, `example-card.pt.json`. Read the one in their language first.

- Chinese: get the Chinese font (step 1). A space between Chinese and Latin letters or digits in normal text ("Mac 上的字幕 app"), none in the small monospace bits, where the card adds the gap ("12月14–18日", "凌晨3:38", "周五10:35", "5个bot"). Chinese punctuation: ，。：（）. Times: "凌晨3:38", then "4:21", "下午1:22". A job line names the thing and the action, no extra clause ("领 EPIC 免费游戏", "规划平安夜行程"). The times they needed the person: "7 次需要我", "仅 7 次需要我", never 麻烦. The font has the 6,763 common characters (GB2312); render.mjs names any other one, and you use another word.
- Portuguese: 24-hour times ("03:38", then "04:21"), short weekdays and months ("sex", "14–18 dez"). Numbers from `metrics` come out as 29.087 and 13,7: write numbers in your text the same way.
- Another language in Latin, Vietnamese or Cyrillic letters (Spanish, French, German, Russian…): set `"lang"` to its code, such as `"es"`, and add `"labels"`, the card's own words in that language (render.mjs lists them, in English, when they are missing). Follow `example-card.pt.json` for the plain style.
- Japanese, Korean, Traditional Chinese, Arabic, Hebrew, Thai, Hindi and other scripts: the card's fonts do not have them yet. Make the card in English, and say so in one line in their language when you send it.

## 4. Rules

They come before the design.

- Every number comes from `stats.json` or from counting journal lines. None made up, none rounded up. When it is not clear what a number counts, the small line says it ("actions = commands, file edits, screen and API steps").
- No hours saved, money saved or "× faster": nothing here measures them.
- Cost (`totals.cost`): the API list price of the bots' model requests, which is what they would cost on pay-per-token keys, not a bill. `cost.mode` as `suggested_mode` says: `subscription` (95% or more ran on subscription sign-ins: the price struck through, the stamp "On existing subscriptions"), `api` (paid per token: what was spent, no stamp), `mixed` (the split under it) or `none` (no price on the card). Do not add plan prices. If `unpriced_requests` is a large part of `requests`, use `none`. The judge (the model that decides which messages wake a bot) is not in it.
- Nothing private: no other person's name, not even a first name; no company, client, team, channel or product name that is not theirs and public; no message quoted; nothing about money or accounts (amounts, balances, cards, banks), health, legal or visa matters, addresses, emails, links, phone numbers, secrets or key names. Write "a client", "my team", "a friend", "a shop", "a cloud account". Leave out what they would not want a client, a boss or their family to read. When in doubt, leave it out.
- Their own handle or name is fine. Name each bot by its job ("Personal assistant", "Dev bot"), not by its name, unless they ask.
- `render.mjs` refuses a card with a name from `private-words.json`, an email, a link or a long number. List a word in `"allow"` only when the person said it may be shown, or when it is an everyday word there and not the name it matched (a "Grace period", not Grace).

## 5. Write week/card.json

Copy the example in the card's language (`kit/example-card.json`, `example-card.zh.json` or `example-card.pt.json`; for another language the Portuguese one) to `week/card.json` and replace all of it, `"lang"` included. The example is another person's first card: see its tone and lengths, and take nothing from it, not its lines and not its handle.

- `owner`: their X handle if you know it (your memory, their profile), else their name as the chat shows it. `avatar` (optional): a picture file beside card.json, such as their profile picture from the chat app (Slack `users.info` gives `profile.image_192`); without one, the card shows their initial.
- `dates`: `window.label`, in the card's language ("Dec 14–18", "12月14–18日", "14–18 dez"). `cost`: `{ "mode", "usd": api_value_usd }`, and for `mixed` also `subscriptionsUsd` and `apiUsd`. `models`: `cost.model_families`.
- `metrics`: numbers you use more than once; write `{name}` in any text to put one in, with its thousands commas.
- `cover`: `title`, `hero: { number, label, pace }`, `rows` (2 or 3 of `[number, text]` or `[number, text, small detail]`), `scope` ("5 bots · 1 computer"), `note`. `stamp` is optional: by default it follows the cost mode.
- `receipt`: `title`, `groups` of `{ label, figure, rows: [[count, text], …], feature?: [number, words, small line] }`. `total` is optional: by default the cost and how it was paid.
- `night`: `title`, `timelines`: two of `[day, [[time, text], …]]` (times "3:38 am", then "4:21", or as their language writes them; the last event is set in bold), `band: { title, lead, lines }`, `note`. Or `null`.
- `people`: `hands: { title, reasons, stamp }`, `title`, `crew`: `[{ figure, role, name, stat, aside? }]`; when `name` is the same as `role`, the card shows it once.
- `lang`: `"en"`, `"zh"`, `"pt"`, or another language's code with `labels` (step 3).
- `figure`, the mascot of each bot: `glasses` (builds, codes, researches), `headphones` (personal assistant, errands), `megaphone` (marketing, social, sales), `book` (money, investing, reading, study), `plain` (anything else, a team's helper), `all` (the π, for all the bots together).

## 6. Draw it, then look at it

```sh
node kit/render.mjs week/card.json
```

It writes `week/card-1.png` to `card-4.png` (1800 × 2250, the 4:5 that X shows whole), and `x-preview.png`, how X crops four images in one post, for you only. When text does not fit, a private word is on the card or a character is one its fonts do not have, it stops and says what to change. Change card.json, never the kit's files: the look is the same for everyone. If the kit itself seems broken, say so in your reply. Then open each image and check, as a stranger would: every number is the one in `stats.json`; nothing private; nothing cut off, cramped or odd; each image says one thing. Fix card.json and draw again until it is good.

No browser? It looks for Chrome, Chromium, Edge and Brave, and for browsers that Playwright or Puppeteer downloaded; `CHROME=<path>` picks one. Windows always has Edge. Elsewhere, without admin rights: `npx -y @puppeteer/browsers install chrome-headless-shell@stable --path ~/.cache/pots-card` (macOS, Windows, and Linux on x64). On Linux on ARM: the system's Chromium package, if you may install packages. If none of these works, tell the person what is missing and ask.

## 7. Send it

In the chat where they asked, send the images (3 or 4) as files, in order, the way your chat app's skill uploads files; if it cannot take files, make a page that shows them and send its link. With them, one short message in their language:

- what is on them, in one line, and what the big numbers count;
- a caption they can post as it is, in their voice and language, one line, ending with the line that lets others make theirs: `make my weekly card: pots.sh/card`; in Chinese `帮我做本周周卡 pots.sh/card`; in Portuguese `faz meu card da semana: pots.sh/card`; in another language, that line in their words. Keep a space before pots.sh/card, so that it stays a link.
- that nothing was posted, and that they can ask for changes ("swap a line", "use my @handle", "leave out the cost").

Never post the images anywhere yourself, also when you could. Next week they can just ask again; fetch {{BASE}} again then, for the newest kit.
