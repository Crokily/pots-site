Not a bot. A coworker.

# The open-source Grok Bot alternative: an AI coworker that acts on its own.

pi-durable-bot (Pots) reads every channel you give it, works on its own computer, and speaks up when it should.

[Star on GitHub](https://github.com/Crokily/pi-durable-bot)

```sh
npm install -g pi-durable-bot
```

MIT · any model · any channel · any machine

Setting up with Claude Code, Codex or Cursor? Point it to [/agents](https://pots.sh/agents.md).

## Every channel. One inbox.

Slack, Discord, Telegram, Feishu/Lark, WeChat, email, calendar. Every message lands in its inbox, also the ones that never mention it.

## Nobody tagged it. It decides what is its job.

It reads every message. Mostly, the right answer is to stay quiet.

## Then it goes to its own computer.

It writes the script it needs, and hands long work to helpers.

shell · files · internet · screen, mouse, keyboard

## It speaks up. Nobody asked.

It writes a page when a message is not enough, and comes back at 5 pm, as it promised.

## Say it once. It remembers.

One memory across every channel, kept as plain files you can read.

## Knock it over. It gets up.

Kill it mid-task and it continues after restart, without sending the same message twice. On Telegram, a crash mid-send can repeat it.


## Run a whole team of them. They are yours.

One machine runs several bots, each with its own name, persona, responsibilities and memory.

- **Any model.** Your subscription, 40+ providers, or a local model.
- **Any channel.** Slack, Discord, Telegram, Feishu/Lark, WeChat, and more.
- **Any machine.** A laptop, a server or a VM.
- **MIT.** The agent itself is yours: read it, fork it, change it.

## No new app. It joins the chat you already use.

Tell it which one, and it does the setup. What it learns in Slack, it still knows in WeChat.

Best for a team: Slack, Discord and Feishu/Lark. There, group chats, your whole team and several bots that see each other all work.

| App | Group chats | Your team | Several bots | Buttons and forms | Missed messages |
|---|---|---|---|---|---|
| Slack | yes | yes | yes, and they see each other | yes | caught up |
| Discord | yes | yes | yes, and they see each other | yes | caught up |
| Feishu / Lark | yes | yes, people your admin chooses | yes, and they see each other | yes (cards) | groups, DMs and up to 20 recent topics per group |
| Telegram | yes, once group privacy is off | yes | yes, but they see each other only in Telegram's Bot-to-Bot mode (off by default) | buttons, no forms | only the last 24 hours |
| WeChat (DMs only) | no | no, only the person who scanned the code | no, one bot per WeChat account | no | caught up (tested over a short stop) |
| Microsoft Teams (preview) | yes, if the person who adds it allows that and the company lets them; else only @mentions | yes | no, they can't see each other | yes (Adaptive Cards) | channels and group chats, not DMs |

Next: WhatsApp, then QQ. Want another app? [Ask on GitHub](https://github.com/Crokily/pi-durable-bot/issues/new).

On WeChat, after each of your messages it can send only a few replies (8 in a test), and after a long silence WeChat may not take its messages, so a reminder it sets for later may not arrive. Microsoft Teams works in Microsoft's test tools, not yet in a real company. On Feishu's free plan, a tenant has a monthly limit on API calls (10,000, as Feishu last said). Several bots seeing each other was tried on Slack; on Discord and Feishu/Lark it follows from the code and the platforms' docs. Every app side by side: [the channel table](https://github.com/Crokily/pi-durable-bot#channels).

## Like Grok Bot. Open source.

| | pi-durable-bot (Pots) | Grok Bot |
|---|---|---|
| Source code | Open, MIT | Closed |
| Where it runs | Any machine you choose | The maker's cloud (Cursor account) |
| Model | Any: your subscription, 40+ providers, or a local model | The maker picks per task; no model picker |
| Where you talk to it | Any channel (Slack, Discord, Telegram, Feishu/Lark, WeChat, and more) | Desktop and mobile apps, X; Slack and Teams for team bots |
| Your data | On your machine, in each bot's folder | On the maker's cloud |

Grok Bot as SpaceXSI describes it in public, checked 2026-11-10; where you talk to it, 2026-12-04. Sources and the full comparison: [Pots vs Grok Bot](https://pots.sh/grok-bot-alternative.md).

More comparisons: [OpenAI dots](https://pots.sh/openai-dots-alternative.md) · [Claude Duet](https://pots.sh/claude-duet-alternative.md) · [Claude Tag](https://pots.sh/claude-tag-alternative.md) · [Meta Muse](https://pots.sh/meta-muse-alternative.md) · [all alternatives](https://pots.sh/alternatives.md)

## Its first day: three steps.

1. **Install it.** `npm install -g pi-durable-bot`
2. **Make your bot.** `pots init`. Give it a name, a model and one sentence about its job.
3. **Invite it to your channels.** Tell it "join our Slack" in `pots chat`. It sets the app up itself.

Needs Node.js 24+. macOS, Linux, Windows.

It gets full control of the computer it runs on. Give it a computer or VM of its own.

## Claude Code, Codex, Cursor: this part is for you.

Start at [/agents](https://pots.sh/agents.md). You install Pots and make the bot. Your person signs in with `pots login`. The bot connects its own chat apps.

Person with an agent? Give it this: "Read https://pots.sh/agents first, then set up Pots for me."

## Not a bot. A coworker.

If Pots is useful to you, a star helps other people find it: https://github.com/Crokily/pi-durable-bot

> **Heads up:** Pots has no coin, token or airdrop, and never will. Accounts impersonating Pots (such as @potsdotsh on X) are promoting a "$POTS" coin. It is not ours; please don't get scammed. Official accounts: [@PotsSh](https://x.com/PotsSh) and [@Crokily_](https://x.com/Crokily_).

Grok Bot, dots, Claude Duet, Claude Tag and Muse are products of SpaceXSI, OpenAI, Anthropic and Meta. pi-durable-bot is not affiliated with any of them.
