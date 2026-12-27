<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo.svg" alt="Core Caffe" width="420">
  </picture>
</h1>

<p align="center">
  <b>A small, quiet coffee shop that lives behind your chat in Claude Code.</b><br>
  Claude and its subagents are the guests, so one look tells you<br>who is working and who is waiting for you.
</p>

<p align="center">
  <a href="#install">Install</a> ·
  <a href="#in-the-café">In the café</a> ·
  <a href="#make-it-yours">Make it yours</a> ·
  <a href="#in-a-terminal">In a terminal</a> ·
  <a href="#what-you-can-type">Commands</a> ·
  <a href="#privacy">Privacy</a> ·
  <a href="#help">Help</a>
</p>

![Someone types /cafe in Claude Code, and a small, warm café appears behind the conversation. The barista waves. They ask for something, and the subagents walk in through the door, sit down and get to work, with signs for what they do. Then the café changes: cherry blossom, a bamboo garden, New Year with fireworks, a moon in space and a neon city](docs/cafe.webp)

<p align="center"><sub>From the film about the café. The window of the app is recreated for it.</sub></p>

| ☕ No extra tokens | 🔒 It stays with you | 🌍 37 languages |
|---|---|---|
| The café only watches and draws. It never calls a model and adds nothing to what Claude reads. | No account and no tracking. It connects to nothing, unless you ask for the weather of your city. | It speaks the language that you write to Claude in. |

## Install

You need **Claude Code 2.1.337 or later**, in the Code tab of the Claude desktop app or in a terminal.

1. In a session, type

   ```
   /plugin install core-caffe --marketplace EmirYilmaz1/Core-Caffe
   ```

2. Start a new local session.
3. Type `/cafe`.

In the app the café appears behind your conversation, and in every new session from then on. In a
terminal it opens [next to it](#in-a-terminal). `/cafe off` closes it again.

<details>
<summary><b>It does not work?</b></summary>

- `/status` shows your version. In an older one `/cafe` is an unknown command: run `claude update` first.
- You can also install it from your shell: `claude plugin install core-caffe --marketplace EmirYilmaz1/Core-Caffe`.
- Core Caffe is a Claude Code [mod](https://code.claude.com/docs/en/plugins/mods/overview). It does not run
  in ordinary chats, and in the app only in local sessions, not over SSH, in WSL or in the cloud.

</details>

## In the café

- **The guests are the agents.** The one next to the door is the main conversation. When
  Claude starts subagents, each of them walks in through the street door to a seat, and goes out
  again when the work is done. There is room for five, the next ones wait for their turn. In a
  wide window the first four sit left and right of your messages.
- **You see what they do.** The sign over their head shows it.
- **A yellow sign means "I need you!"** Somebody waits for your permission or answer. If the
  conversation covers that guest, look at [their line above your prompt](#in-the-chat).
- **Press on Claude in the café.** They wave, and a short note at the top right of the app says what
  they do and for how long, what they need from you, or how the last job ended.
- **GPT, Gemini, DeepSeek, Kimi, Copilot and Cursor come by.** When Claude asks one of them
  for help, a guest with that name sits down, works while the call runs, and goes home when
  nobody asks again. See [which calls it knows](#other-ais).
- **The café keeps your time.** The light goes from day to dusk to night. When you have not
  typed for a while the lights go down, and at the first key they come back.

| Sign | What they do | Sign | What they do |
|:---:|---|:---:|---|
| 📖 | Reads files | ⏳ | Runs a command |
| ✏️ | Writes files | 💬 | Thinks |
| 🔍 | Searches | ❗ | Needs you |

## In the chat

- **Every message lies on paper**, so the café never makes it hard to read.
- **One line for each helper, above your prompt:** who it is, what they do right now and for
  how long. Press one to read along. *Hide* folds them into one line.
- **A napkin for what comes to mind while Claude works.** Your notes stay there, and Claude
  gets them only when you press *Send notes*.
- **A quiet table when you want to focus.** Press *Quiet table*, and one lamp burns at Claude's
  table while the rest of the café goes dark, silent and still. If somebody needs you, that
  lamp glows a little brighter. *Back to the café* brings everything back.
- **When a job is done** you see how many tokens it took, with a receipt to open.
- **When your usage limit is reached** the café runs out of beans and takes a break. When the
  limit renews, a small truck stands outside with new ones, and *Continue* picks up the work
  where it stopped. Nothing goes on before you press it.

## Make it yours

![One café in six themes side by side, from a beach by day to a town under the moon, while Claude and the subagents work in it. A cat waves. Below stand a cat, a dog, a penguin, Mocha and two looks for Claude, with the words Make it yours](docs/yours.webp)

`/cafe design` opens the menu of the café. You choose

- **a whole café:** seven ready-made ones, such as a winter cabin, a night café and one at the seaside.
  Each has things of its own, by day and by night: snowy firs, a telescope, a lighthouse,
- **a theme**, which takes the café somewhere else: New Year, autumn, a moon far out in space, or a
  neon city in the rain,
- **the colours**, and whether it is light or dark,
- **how Claude looks:** hair, clothes, skin, a cap, a bow or headphones, and a name,
- **what the barista wears**,
- **a pet:** a cat, a dog, a penguin, or Mocha, our little coffee bean,
- **a record** for the record player, and the place to see the café from,
- **the weather** of your city outside the window, and a birthday.

![The café in four themes: New Year with fireworks over snowy firs, autumn on a sunny morning, a moon far out in space, and a neon city at night](docs/themes.webp)

![The menu board of the café, once with pictures of the ready-made cafés, and once with the page for how Claude looks. The names of the pages stand on the left](docs/design.webp)

It stays that way in your next sessions.

## In a terminal

A terminal has a café of its own, in pixel art and seen from the front.

![A terminal with Claude Code on the left and on the right a café in pixel art, seen from the front: guests with laptops at the tables, the barista at the bar and a cat on its cushion. One guest holds up a sign that says I need you!](docs/terminal.webp)

`/cafe` opens it next to the conversation. From then on it opens by itself when you start `claude`, if
the window is at least 110 columns wide. `/cafe` closes it, and it stays closed until you ask for it again.

## Send a postcard

![A postcard of the café at night with a stamp that shows the cat, a postmark with the date, and the words Greetings from the café](docs/postcard.webp)

`/cafe postcard` makes a postcard of your café as it is right now, and copies it, so that you can
paste it anywhere. It shows who is there, your pet and the date, but no names, files or words of the
conversation. This works on Windows.

## What you can type

| Command | What it does |
|---|---|
| `/cafe` | Opens the café, now and in every new session |
| `/cafe off` | Closes it |
| `/cafe design` | Makes it yours |
| `/cafe postcard` | Makes a postcard of your café, to paste anywhere (Windows) |
| `/cafe quiet` | Takes you to the quiet table, and back |
| `/cafe americano` | Shows how to make one. `/cafe menu` has all ten coffees |
| `/cafe panel` | Opens the café in a panel, with a chat of its own |
| `/cafe français` | Speaks another language |

The panel has a tab for each subagent, where you can read its answer and write to it. Writing
to one that has finished wakes it again, which counts towards your usage. On Windows you can
also add photos there and dictate.

## Other AIs

Core Caffe does not connect Claude to other AIs. It shows the calls that Claude makes with
the tools you have:

| Guest | Programs | MCP servers |
|---|---|---|
| GPT | `codex exec`, and OpenAI's Codex plugin | with `codex`, `openai` or `gpt` in the name |
| Gemini | `gemini -p` | with `gemini` in the name |
| DeepSeek | `dsh headless` from DeepSeek, `deepseek exec`, and `ollama run deepseek-…` | with `deepseek` in the name |
| Kimi | `kimi -p` | with `kimi` or `moonshot` in the name |
| Copilot | `copilot -p`, `gh copilot -p` | with `copilot` in the name |
| Cursor, now Grok Build | `cursor-agent -p`, `agent -p`, `grok -p` | with `cursor`, `grok` or `xai` in the name |

An MCP server that passes questions on to several models counts by the model that the call
names. Setting up those tools, and what they cost, is between you and their makers.

## Privacy

The mod watches what Claude and its subagents do, and sends Claude what you write in
its field. When Claude calls another AI, it reads that one call to show who was asked what,
but nothing that the other program keeps on your disk. It does not change prompts, tool
calls or permissions. [What it can do, exactly](#what-it-can-do-exactly) lists every program, address and
prompt.

- **What you write:** while you type, the café only notices that a key was pressed, to turn the
  lights back on. The messages you send and the answers to them it does read, on your computer: to
  speak your language, to show what everyone works on, and for the chat in its panel. It sends them
  nowhere.
- **The network:** it connects to nothing, unless you type your city under *Weather*. Then it
  asks [Open-Meteo.com](https://open-meteo.com/), once for the place and later for the weather
  there, with coordinates rounded to about 11 km. Like every website, Open-Meteo sees your
  IP address with that. It gets nothing about you, Claude or your conversation. *Turn off*
  ends it, and without a city the café has showers of its own.
- **Your computer:** behind the conversation the café is one picture that stands still. Your
  graphics card paints the people, the lamps, the steam and the snow over it, so that the app has
  little to do. If the app may not use the card, or your system asks for less motion, the café
  stands still, and who comes and goes is seen only when it is drawn again.
- **What it keeps:** all of it on your computer, in the file that [Update and remove](#update-and-remove)
  names. These are your choices, with a name, a birthday or a city if you gave them, notes that are
  still on the napkin, the time of the limit, and a few things such as the last weather, the name of
  the model and when the café was last drawn. For the receipt of the day it also keeps a list of the finished jobs: the time,
  and the name of the helper or the first 80 characters of what you asked. The list starts again with
  the first job that is finished on another day.

### What it can do, exactly

**Programs it runs.** None on a Mac or on Linux. On Windows it runs `powershell.exe`, with a hidden window and
one of four short scripts that are written out in [hooks/windows.js](hooks/windows.js). It does that only when you press
one of these buttons above the field of the panel, or type `/cafe postcard`:

- **Add photo** opens a window to choose files and makes small copies to show.
- **Paste photo** reads the picture on the clipboard, and saves it in
  `%TEMP%\core-caffe` so that Claude can open it. The files stay there until you or
  Windows clean the folder.
- **Dictate** presses Win + H. The voice typing belongs to Windows: it listens in the
  language of your keyboard, and Microsoft's online service turns the speech into text.
- **Share the café**, like `/cafe postcard`, writes a page with the postcard to `%TEMP%`, and lets
  Microsoft Edge, or Google Chrome, take a picture of it without a window and with an empty
  profile. Both are deleted again. The picture is copied, and stays in the folder `Core Caffe` in your pictures.

It installs nothing and downloads no code.

**Addresses it contacts.** Two, both of Open-Meteo, and only after you have typed a city:

| Address | What it gets |
|---|---|
| `https://geocoding-api.open-meteo.com/v1/search` | The city as you typed it, and the language of the café |
| `https://api.open-meteo.com/v1/forecast` | The coordinates of that city, rounded to one decimal |

**What it puts in prompts.** Nothing by itself. It sends a prompt to Claude, or a message to a subagent, only
when you press a button or Enter, and then as if you had typed it:

- what you wrote in the field of the panel, or on the napkin,
- for each photo you added, a line `Photo:` with its path. Claude opens it with its own Read tool, so
  it may ask you for permission first. A photo without words gets "Look at this photo",
- "Go on where you left off.", when you press *Continue* after a usage limit.

These two sentences are in the language of the café.

**What it decides about permissions.** Nothing. The mod is told when Claude asks for your permission, so
that it can put up the yellow sign. It passes the request on as it came, and never allows or refuses one. The same
goes for tool calls and for new subagents. It does not touch the permission mode or Remote Control.

**What it reads from your system.** The path of the folder for temporary files, and for the postcard the folders
in which Edge and Chrome are installed. It does not look for keys, passwords or tokens. The "tokens" in its code
are the ones that a job took.

## Update and remove

Claude Code does not update a mod like this one by itself. To get a new version, run this in your
shell and start a new session:

```
claude plugin update core-caffe@core-caffe
```

Or let it happen by itself: in a terminal session type `/plugin`, go to *Marketplaces*, choose
`core-caffe` and turn on auto-update. Your café keeps its look either way.

`claude plugin uninstall core-caffe` removes it. Your choices stay in a small file whose name begins
with `core-caffe` in `~/.claude/plugins/store`, so the café looks the same if you come back. Delete
the file if you do not want that.

## Languages

The café speaks the language you write to Claude in. It knows 37 of them, also those
that are written from right to left. For another one than it has found, type its name or
code: `/cafe français` or `/cafe fr`.

Claude made the translations, and only a few have been read by someone who speaks the
language. To correct one, change its file in [`languages/`](languages). To add one, copy
`languages/en.json` to a file named after the
[code of the language](https://en.wikipedia.org/wiki/List_of_ISO_639_language_codes) and
translate the right side of `texts`. `commonWords` are about 15 short words that people
write all the time, and `ownLetters` the letters no other language has. By these the café
recognises the language. There is nothing else to register.

## Help

Something is broken, or you have a question or an idea? Open an
[issue](https://github.com/EmirYilmaz1/Core-Caffe/issues). It helps to say which system you use, what
`/status` shows as the version, and whether you are in the app or in a terminal. Issues are public, so leave out
anything private. If you have found a security problem, please write only that you have found one, without the details.

## Code

There are no dependencies. [docs/code.md](docs/code.md) says which file does what and how to run the
tests, and [art/README.md](art/README.md) how the room is made.

## License

The code and the drawings are under the [MIT license](LICENSE): use them, change them, and share what
you make of them. The name "Core Caffe" and the logo are not part of it. They belong to Emir Yilmaz, so
please give your own version another name. [TRADEMARKS.md](TRADEMARKS.md) says what is fine without asking.

Copyright © 2026 Emir Yilmaz
