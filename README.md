# tldr

One-click TLDR of the web page you're on. Chrome extension.

Click the icon. It reads the page, asks Claude (or GPT), and shows:

- **In plain English** — 2-3 sentences a non-expert can follow. No jargon.
- **What this is** — one sentence on what the page is.
- **In short** — the main point in one sentence.
- **TLDR** — 3 to 6 short bullets.

Select text first and it summarizes just the selection.

Both engines run through their CLIs (`claude`, `codex`), so it uses your subscriptions, not an API key.
Built from [tweet-qa](https://github.com/clawdbotatg/tweet-qa); same setup.

## Setup

1. Bridge (already installed on this Mac; rerun after moving the folder):
   ```sh
   sh bridge/install.sh
   ```
   Or run it in a terminal: `python3 bridge/bridge.py`. Logs: `~/.tldr/bridge.log`.
2. Extension: `chrome://extensions` → Developer mode → **Load unpacked** → pick `extension/`. Pin the icon.
3. Open any page and click the icon.

## Parts

- `extension/` — Manifest V3 popup. Grabs the page text (selection, else the main
  article, else the whole page; capped at 120k characters), POSTs it to the bridge,
  and shows the result. Results are kept per URL until the browser closes, so
  reopening the popup is instant. **Redo** asks again.
- `bridge/bridge.py` — stdlib-only server on **127.0.0.1:8794**. `POST /tldr`
  shells out to `claude -p` or `codex exec` and returns `{simple, what, short, points}`.
  Only accepts requests from Chrome extensions, not web pages.

## Which Claude account

The bridge uses the 1-year `CLAUDE_TOKEN_*` tokens from the harness's `.clawd-harness.env`
(or `~/.tldr/tokens.env`). No sign-in needed.

Every 10 minutes it checks usage on each token and ranks them: spare weekly quota divided by
hours until the weekly reset. So quota that is about to expire unused gets spent first.
Accounts that are nearly out go last. If the pick fails, it tries the next one.

See the current order: `curl -s http://127.0.0.1:8794/usage`. The popup footer shows which
account answered.

## Tuning

The prompt is at the top of `bridge/bridge.py`. Edit it, then restart the bridge:
`sh bridge/install.sh`.

| env var | default | |
|---|---|---|
| `TLDR_PORT` | `8794` | also change in `extension/manifest.json` + `popup.js` |
| `TLDR_CLAUDE_MODEL` | `claude-fable-5-2` | |
| `TLDR_CLAUDE_FALLBACK_MODEL` | `claude-opus-5-5` | used when every account is limited on the main model |
| `TLDR_CODEX_MODEL` | *(codex default)* | |
| `TLDR_TIMEOUT` | `180` | seconds |

Test without the browser:
```sh
python3 bridge/bridge.py --once claude < some-page.txt
```

## Notes

- Keep the popup open until the answer lands. Closing it cancels the request.
- Chrome blocks extensions on `chrome://` pages and the Web Store. PDFs in Chrome's viewer have no readable text either.
- Only the top frame is read, so text inside iframes is skipped.
