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
| **Cloud sync** | A free GitHub account and a token with **Gists read/write only** | Several devices |
| **This device only** | Nothing | Trying it out. Use *Export* to keep a JSON backup, *Import* to restore |

**This device only mode:** the data lives in this browser alone, so the app reminds you to export a backup every 14 days and asks the browser to protect its storage. Clearing browser data, or Safari after about a week unopened, can still erase it. Use Cloud sync, or keep your exported files somewhere safe.

The token, gist ID, your Anthropic key and the app lock are kept **on each device only**. They are never synced, never in backups and never written to the gist. The gist is "secret" (unlisted), **not private**: anyone with the link can read it. The contacts you add are personal data, so keep that link to yourself.

### Fixtures and colours from AI (optional)

The wizard can build your fixture list from your club and season, suggest club colours and re-check fixtures later. You paste **your own** API key from one of three providers: **Anthropic (Claude)**, **OpenAI (ChatGPT)** or **Google (Gemini)**, and pick a model from a short list or type any model ID your provider accepts. The model must be able to use web search. It uses your own credit, a few cents per list. There is no built-in key.

For Premier League clubs the search **starts with premierleague.com** and cross-checks the club's own site. Other clubs use their competition's official site. The result is a **starting point to verify**: dates and kick-off times change, and every AI kick-off is saved as provisional. You can always type or paste fixtures yourself. Nothing else in the app needs a key.

The key, provider and model are kept on each device only: never synced, never in backups, never in the gist.

## Updating your copy

Your copy is yours: updates never arrive on their own, so you choose when to take them. Your data is not in the repo, so updating never touches it.

1. Back up first: *Settings → Export backup* (or just note that your gist holds the data).
2. In your repo, replace these files with the new versions from the template: `index.html`, `manifest.json` and the icons. Easiest route on GitHub: open the file, *Edit*, paste the new content, *Commit*. If you know git: add the template as a remote and merge it.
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

## Help

Settings → **Help & user guide** opens the full in-app user guide. Settings → **View changelog** lists recent changes in plain language.

## Other features

Contacts with bulk-apply, fee-paid tracking, an A4 availability flyer (one page, all fixtures, date-coded file name), an A4 season print, eight seat statuses (pending, attending, guest, listed, sold, unused, exchanged, transferred), an exchange-alert banner (a fixture is close and a seat is still Pending) with your own window, a fixture check helper, and an in-app lock.

The lock is a **deterrent only**: it stops a casual look over your shoulder, not someone who can read your browser storage or your gist.

## Files

`index.html` (the whole app, no build step, no external scripts), `manifest.json`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, and `tests/` (optional, for developers: `node tests/t1_migration.js index.html`).

## Privacy

- SeatKeeper has no server and no accounts. Nothing you enter is sent to the author or collected by anyone running the site.
- Your data is stored in your own browser on your own device. If you turn on Cloud sync, it is also stored in a secret gist in your own GitHub account.
- A secret gist is unlisted, not private: anyone with its address can read it. Keep the address to yourself.
- AI features are optional. If you use them, your request (club name, season and fixtures) goes directly from your device to the provider you chose (Anthropic, OpenAI or Google), under your own account and their terms. Your key stays on that device and is never synced or backed up.
- Seat names, contacts and phone numbers are personal data. They are kept only in your own copy. Tell people if you save their number.

## Using a shared copy

If someone gives you a link to a hosted copy, you can use it as it is. Your data stays in your own browser and is not visible to the person who hosts it or to other users. Two things to know:

- Everyone using the same link gets updates when the host publishes them.
- Local-only data can be lost if browser data is cleared. Use Settings → Backup or Cloud sync.

For your own copy, follow the Quick start above.

## Licence and data

Use it freely for your own tickets. Club names and colours are used only as plain text and approximate palettes; no club is affiliated with or endorses this app.

The app is provided as it is, with no warranty. Dates, kick-off times and results come from you or from AI and can be wrong, so check them against your club's official site. SeatKeeper is a personal record-keeping tool. It does not hold or process payments.
