# The open-source Grok Bot, without the app.

The full personal agent, right inside the chat apps you already use, on the AI subscription you already pay for. pi-durable-bot (Pots) reads every channel you give it, works on its own computer, and speaks up when it should.

[Star on GitHub](https://github.com/Crokily/pi-durable-bot)

```sh
curl -fsSL https://pots.sh/install.sh | sh
```

On Windows, in PowerShell: `irm https://pots.sh/install.ps1 | iex`

MIT · any model · any channel · any machine

Setting up with Claude Code, Codex or Cursor? Point it to [/agents](https://pots.sh/agents.md).

## Every channel. One inbox.

Slack, Discord, Telegram, Feishu/Lark, WeChat, email and more. Every message lands in its inbox, also the ones that never mention it.

## Nobody tagged it. It decides what is its job.

It reads every message. Mostly, the right answer is to stay quiet.

## Then it goes to its own computer.

It writes the script it needs, and hands long work to helpers.

shell · files · internet · screen, mouse, keyboard

## It speaks up. Nobody asked.

It learns what you care about and acts on it right there, on your computer.

## Say it once. It remembers.

One memory across every channel, kept as plain files you can read.

## Knock it over. It gets up.

It picks up where it stopped after a crash, waits out outages and spent usage limits, and tells the people waiting why.


## Send it a job. It gets it done.

Ask from your phone, and it only bothers you when it has to. 30+ companies use it too. A 42-second film redraws real chats of Colin, who builds Pots.

## A step only you can do? Do it from your phone.

It texts you a link to its screen. Do the step, tap Done, and it carries on. Passwords and API keys get a one-time page of their own, so they stay out of the chat.

## Run a whole team of them. They are yours.

Give each bot its own job, and put them all in one chat. One machine runs several bots, each with its own name, persona, responsibilities and memory.

- **Any model.** Your subscription, 40+ providers, or a local model.
- **Any channel.** Slack, Discord, Telegram, Feishu/Lark, WeChat, and more.
- **Any machine.** A laptop, a server or a VM.
- **MIT.** The agent itself is yours: read it, fork it, change it.

## Tell it which app. It sets itself up there.

What it learns in Slack, it still knows in WeChat.

Best for a team: Slack, Discord and Feishu/Lark. There, group chats work, your whole team can use it, and one bot can pick up what another one said.

| App | Group chats | Your team | Bots hear each other | Buttons and forms | Missed messages |
|---|---|---|---|---|---|
| Slack | yes | yes | yes | yes | caught up |
| Discord | yes | yes | yes | yes | caught up |
| Feishu / Lark | yes | yes, people your admin chooses | yes | yes (cards) | groups, DMs and up to 20 recent topics per group |
| Telegram | yes, once group privacy is off | yes | only in Telegram's Bot-to-Bot mode (off by default) | buttons, no forms | only the last 24 hours |
| WeChat (DMs only) | no | no, only the person who scanned the code | no, one bot per WeChat account | no | caught up |
| Microsoft Teams (preview) | yes, if the person who adds it allows that and the company lets them; else only @mentions | yes | no, bots only hear people | yes (Adaptive Cards) | channels and group chats, not DMs |
| WhatsApp (preview) | no, one DM per person with the business number | yes, anyone who writes to the number | no | up to 3 reply buttons, lists, forms as WhatsApp Flows | what Meta sends again, for up to 7 days, over minutes or hours |
| iMessage (preview) | not through Photon, one DM per person; on a Mac yes, but we have not tried one yet | the people you name, free for up to 25 phone numbers and email addresses through Photon; on a Mac anyone who knows its address | no | no | caught up |
| Email (its own address) | yes, a conversation with several people, when they copy it | yes, the people you allow | when one bot writes to another | no | caught up |

Email: the bot gets an email address of its own, like a new coworker: a free one from AgentMail, or one on your own domain. Forward it an email to work on, or copy it when you set a meeting time with someone, and it answers everyone. It wakes only for the people you allow.

Next: QQ. Want another app? [Ask on GitHub](https://github.com/Crokily/pi-durable-bot/issues/new).

On WeChat, after each of your messages it can send only a few replies, and after a long silence WeChat may not take its messages, so a reminder it sets for later may not arrive. WhatsApp is for a business whose bot answers its own customers: Meta's terms don't allow a general-purpose AI assistant there, except for users in the European Economic Area, Brazil and Türkiye. It needs a Meta app for a business number and a public address that stays the same, Meta delivers the bot's replies only once it has verified the business, and the bot can reply only within 24 hours of the person's last message. iMessage works in two ways: from any computer through Photon, a company whose Macs send and receive for the bot, or through Messages on a Mac the bot runs on, with an Apple Account that nobody uses iMessage with. It has been tried from Messages on a Mac so far, not yet from an iPhone or in a group. Apple doesn't allow iMessage for commercial activities; for a business's customers, use WhatsApp. On Feishu's free plan, a tenant has a monthly limit on API calls (10,000, as Feishu last said). Every app side by side: [the channel table](https://github.com/Crokily/pi-durable-bot/blob/main/docs/channels.md).

## Got ChatGPT or Claude? It runs on that.

Sign in with the subscription you have (ChatGPT, Claude, Google AI Pro, GitHub Copilot, Grok, Kimi and more), use an API key from 40+ providers or any OpenAI-compatible endpoint, or run a local model with Ollama, LM Studio or llama.cpp. Sign in once on the setup page, from any device.

## Like Grok Bot. Open source.

| | pi-durable-bot (Pots) | Grok Bot |
|---|---|---|
| Source code | Open, MIT | Closed |
| Where it runs | Any machine you choose | The maker's cloud; optional local execution |
| Model | Any: your subscription, 40+ providers, or a local model | The maker picks per task; no model picker |
| Where you talk to it | Any channel (Slack, Discord, Telegram, Feishu/Lark, WeChat, and more) | Desktop, mobile, Apple Watch, X, iMessage, Slack, Teams (Team Bots), and calls |
| Your data | On your machine, in each bot's folder | On the maker's cloud |

Grok Bot as SpaceXSI describes it in public, checked 2026-12-28. Sources and the full comparison: [Pots vs Grok Bot](https://pots.sh/grok-bot-alternative.md).

More comparisons: [OpenAI dots](https://pots.sh/openai-dots-alternative.md) · [Claude Duet](https://pots.sh/claude-duet-alternative.md) · [Claude Tag](https://pots.sh/claude-tag-alternative.md) · [Meta Muse](https://pots.sh/meta-muse-alternative.md) · [all alternatives](https://pots.sh/alternatives.md)

## Its first day: three steps.

1. **Install it.** On macOS and Linux: `curl -fsSL https://pots.sh/install.sh | sh`. On Windows, in PowerShell: `irm https://pots.sh/install.ps1 | iex`. It brings Node.js when you do not have it. Read the scripts first: [install.sh](https://github.com/Crokily/pi-durable-bot/blob/main/scripts/install.sh), [install.ps1](https://github.com/Crokily/pi-durable-bot/blob/main/scripts/install.ps1).
2. **Make your bot.** `pots init` opens a setup page in your browser; on a server, it gives a link with a QR code for your phone. Choose your AI and a name.
3. **Invite it to your channels.** The page becomes your chat with it. Tell it which chat app, such as Slack. It sets it up itself, then asks what you want it to do.

Have Node.js 24? `npm install -g pi-durable-bot`, then `pots init`. macOS, Linux, Windows.

It gets full control of the computer it runs on. Give it a computer or VM of its own.

## Claude Code, Codex, Cursor: this part is for you.

Start at [/agents](https://pots.sh/agents.md). You install Pots and make the bot. Your person signs in with `pots login`. The bot connects its own chat apps.

Person with an agent? Give it this: "Read https://pots.sh/agents first, then set up Pots for me."

## Right inside your chat.

If Pots is useful to you, a star helps other people find it: https://github.com/Crokily/pi-durable-bot

> **Heads up:** Pots has no coin, token or airdrop, and never will. Accounts impersonating Pots (such as @potsdotsh on X) are promoting a "$POTS" coin. It is not ours; please don't get scammed. Official accounts: [@PotsSh](https://x.com/PotsSh) and [@Crokily_](https://x.com/Crokily_).

Grok Bot, dots, Claude Duet, Claude Tag and Muse are products of SpaceXSI, OpenAI, Anthropic and Meta. pi-durable-bot is not affiliated with any of them.
