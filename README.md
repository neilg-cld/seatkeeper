# SeatKeeper

Track who uses each of your season-ticket seats, what gets sold or passed on, and what each game really cost. It is one web page that runs on your own GitHub account, for any club. There is no server, no sign-up and no crest or logo: club colours and plain text only.

Everything is stored where you choose: in your browser only, or in a secret GitHub gist that you own. Nobody else's data passes through your copy, and yours passes through nobody else's.

## Quick start (about 10 minutes)

1. **Use this template.** On GitHub choose *Use this template → Create a new repository*. Keep it public (GitHub Pages is free for public repos).
2. **Turn on Pages.** In your new repo: *Settings → Pages → Build and deployment → Deploy from a branch → `main` / root → Save*. After a minute your app is at `https://YOUR-NAME.github.io/YOUR-REPO/`.
3. **Open it and follow the setup wizard.** It asks for your club, colours, seats, ticket prices and fixtures, then where to store your data.
4. **Optional: add to your phone's home screen** (Share → Add to Home Screen on iPhone, Install on Android/Chrome). It then opens like an app.

### Where your data lives

| Mode | What you need | Good for |
|---|---|---|
| **Cloud sync** | A free GitHub account and a token with **Gists read/write only** | Several devices; push reminders |
| **This device only** | Nothing | Trying it out. Use *Export* to keep a JSON backup, *Import* to restore |

The token, gist ID, your Anthropic key and the app lock are kept **on each device only**. They are never synced, never in backups and never written to the gist. The gist is "secret" (unlisted), **not private**: anyone with the link can read it. The contacts you add are personal data, so keep that link to yourself.

### Fixtures from AI (optional)

The wizard can build your fixture list from your club and season using the Anthropic API. You paste **your own** key from the Anthropic Console (it uses your own credit, a few pence per list). There is no built-in key. The result is a **starting point to verify** against your club's site: dates and kick-off times change, and all AI kick-offs are saved as provisional. If you prefer, type or paste the fixtures yourself. The app never needs a key to do anything else.

## Push reminders (optional)

Two small GitHub Actions in your copy read your gist each day and send a phone push through [ntfy.sh](https://ntfy.sh):

- **Exchange reminder** (08:00 UTC): a fixture is within your alert window and a seat is still *Pending*.
- **Settle reminder** (10:30 UTC): a played match still has a *Pending* or *Listed* seat, or an unpaid fee.

The app's *Settings → Push reminders* shows a checklist with links straight to your repo. In short:

1. Turn on Cloud sync.
2. Generate a topic in the app and subscribe to it in the free ntfy app.
3. Add repo **secret** `NTFY_TOPIC` (the topic) and repo **variable** `GIST_ID` (shown in the app).
4. *Actions → Exchange reminder → Run workflow* to test.

Good to know:
- GitHub cron runs in **UTC** and can start late. Change the hour in the `cron:` line of each workflow file.
- On a public repo GitHub **pauses scheduled workflows after about 60 days with no repo activity**. If reminders stop, open the Actions tab and re-enable them.
- The ntfy topic works like a password. Anyone who knows it can read it, and ntfy.sh can see opponent and seat names.

## Updating your copy

Your copy is yours: updates never arrive on their own, so you choose when to take them. Your data is not in the repo, so updating never touches it.

1. Back up first: *Settings → Export backup* (or just note that your gist holds the data).
2. In your repo, replace these files with the new versions from the template: `index.html`, `manifest.json`, the two icons, and `.github/workflows/*.yml`. Easiest route on GitHub: open the file, *Edit*, paste the new content, *Commit*. If you know git: add the template as a remote and merge it.
3. Reload the app (on a phone, close and reopen it; a stale installed copy can take one extra reload). The version number is at the bottom of *Settings*, and the changelog there says what changed.
4. If you changed colours or seats inside `index.html` itself, re-apply them. Better still, change them in *Settings → Edit club, seats & prices*, which lives in your data and survives updates.

Version numbers: **patch** = bug fix, **minor** = any visible or functional change, **major** = a change that alters the data structure (the app migrates your data when it opens).

## Moving from the Man City tracker (v1)

If you used `MCFC_tickets` v1.35 or later with Cloud sync, SeatKeeper can import it without losing anything:

1. Open SeatKeeper and choose *Moving from v1* in the wizard.
2. Enter the same token and your **old** gist ID. The old gist is **read only** here and is never changed.
3. Review what was found. Seat numbers, initials and venue text were not stored in v1, so the wizard asks for them.
4. SeatKeeper creates a **new** gist for v2. Your old tracker keeps working.

v1 backup files cannot be imported (they have no fixture list). SeatKeeper keeps its own storage keys (`sk:`), so running both on the same `github.io` address does not mix the data.

## Other features

Contacts with bulk-apply, fee-paid tracking, an A4 availability flyer (one page, all fixtures, date-coded file name), an A4 season print, eight seat statuses (pending, attending, guest, listed, sold, unused, exchanged, transferred), an exchange-alert banner with your own window, a fixture check helper, and an in-app lock.

The lock is a **deterrent only**: it stops a casual look over your shoulder, not someone who can read your browser storage or your gist.

## Files

`index.html` (the whole app, no build step, no external scripts), `manifest.json`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `.github/workflows/`, and `tests/` (optional, for developers: `node tests/t1_migration.js index.html`).

## Licence and data

Use it freely for your own tickets. Club names and colours are used only as plain text and approximate palettes; no club is affiliated with or endorses this app.
