# tldr

One-click TLDR of the web page you're on. Chrome extension.

Click the icon. It reads the page, asks Claude (or GPT), and shows:

- **In plain English** — 2-3 sentences a non-expert can follow. No jargon.
- **What this is** — one sentence on what the page is.
- **In short** — the main point in one sentence.
- **TLDR** — 3 to 6 short bullets.

Select text first and it summarizes just the selection.

It runs through the `claude` or `codex` CLI on your own computer, so it uses your
existing Claude or ChatGPT subscription. No API key. Nothing goes to any server
except the one your CLI already talks to.

## What you need

- Chrome (or any Chromium browser)
- Python 3
- The [Claude Code](https://claude.com/claude-code) CLI, signed in (`claude` works in your terminal).
  Optional: the `codex` CLI for the GPT button.

## Setup

1. Get the code:
   ```sh
   git clone https://github.com/austintgriffith/tldr && cd tldr
   ```
2. Start the bridge. This is a small local server the extension talks to.
   - macOS, runs in the background and starts at login:
     ```sh
     sh bridge/install.sh
     ```
   - Anything else, or just to try it: `python3 bridge/bridge.py` and leave it running.
3. Load the extension: open `chrome://extensions`, turn on **Developer mode**,
   click **Load unpacked**, pick the `extension/` folder. Pin the icon.
4. Open any page and click the icon.

## Parts

- `extension/` — Manifest V3 popup. Grabs the page text (selection, else the main
  article, else the whole page; capped at 120k characters), POSTs it to the bridge,
  and shows the result. Results are kept per URL until the browser closes, so
  reopening the popup is instant. **Redo** asks again.
- `bridge/bridge.py` — stdlib-only server on **127.0.0.1:8794**. `POST /tldr`
  shells out to `claude -p` or `codex exec` and returns `{simple, what, short, points}`.
  It only listens on localhost and only accepts requests from Chrome extensions, not web pages.

## Which Claude account

By default the bridge uses whatever account your `claude` CLI is signed in to.

Optional, if you have more than one subscription: make long-lived tokens with
`claude setup-token` and put them in `~/.tldr/tokens.env`, one per line:

```
CLAUDE_TOKEN_WORK=sk-ant-oat01-...
CLAUDE_TOKEN_PERSONAL=sk-ant-oat01-...
```

Keep that file private. Never commit it. Every 10 minutes the bridge checks usage
on each token and ranks them: spare weekly quota divided by hours until the weekly
reset, so quota that is about to expire unused gets spent first. If the pick fails,
it tries the next one. See the order: `curl -s http://127.0.0.1:8794/usage`.

## Tuning

The prompt is at the top of `bridge/bridge.py`. Edit it, then restart the bridge
(`sh bridge/install.sh`, or stop and rerun `python3 bridge/bridge.py`).

| env var | default | |
|---|---|---|
| `TLDR_PORT` | `8794` | also change in `extension/manifest.json` + `popup.js` |
| `TLDR_CLAUDE_MODEL` | `claude-fable-5-2` | |
| `TLDR_CLAUDE_FALLBACK_MODEL` | `claude-opus-5-5` | used when every account is limited on the main model |
| `TLDR_CODEX_MODEL` | *(codex default)* | |
| `TLDR_TIMEOUT` | `180` | seconds |
| `TLDR_TOKENS_ENV` | | extra file to read `CLAUDE_TOKEN_*` lines from |

Test without the browser:
```sh
python3 bridge/bridge.py --once claude < some-page.txt
```

Logs (macOS install): `~/.tldr/bridge.log`.

## Notes

- Keep the popup open until the answer lands. Closing it cancels the request.
- Chrome blocks extensions on `chrome://` pages and the Web Store. PDFs in Chrome's viewer have no readable text either.
- Only the top frame is read, so text inside iframes is skipped.
- The page text is sent to Claude or GPT through your CLI. Don't use it on pages you wouldn't paste into a chat.

Based on [tweet-qa](https://github.com/clawdbotatg/tweet-qa). MIT license.
