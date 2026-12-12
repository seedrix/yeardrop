# AGENTS.md

Guidance for AI agents and contributors working in this repository.

## Project

yeardrop (always lowercase; formerly Songs Timeline) is a SvelteKit (Svelte 5, runes) single-page
app that talks to the Spotify API directly from the browser. It is built with
`@sveltejs/adapter-static` (SPA fallback, `ssr = false`) and deployed to Firebase Hosting. The stack
is TypeScript, Tailwind CSS 4 (design tokens in `src/app.css`, no component library), and Prettier
for formatting. UI copy is German.

The old name stays in places users or deployments depend on: the `songs-timeline.*` localStorage
keys, the manifest `id` (installed apps), the Firebase project and the `songs-timeline.web.app`
address. The Firebase project hosts the same build on two sites, `songs-timeline.web.app` and
`yeardrop.web.app` (`firebase.json`); the old address does not forward to the new one yet. Other
names we liked: songly, backtrack.

- `src/routes`
  - `sign-in`, `callback` — Spotify sign-in (Authorization Code with PKCE)
  - `(app)` — everything that needs a Spotify session, except home and `play` in the YouTube-only
    mode (`without-spotify.svelte.ts`); its layout connects the Spotify player, holds the hidden
    YouTube player (`YouTubeHost.svelte`) and reports player errors
    - `+page.svelte` — home screen: choose a way to play, or print cards
    - `play` — the main mode, no printed cards: shuffled playlist; the right button, a tap or a
      swipe to the left reveals year and title, then moves to the next song; a swipe to the right
      goes back a song, up or down on a revealed card opens the song info. By default everyone
      guesses the year at once and the closest guess wins; the paper timeline is a variant
      (`RulesSheet.svelte`). Plays Spotify playlists, or YouTube / YouTube Music playlist links
    - `scan` — scan a QR card printed with `cards` and play the song (Hitster-style); never shows the title
    - `cards` — turn a playlist into printable QR cards (Word export)
  - `player`, `game`, `playlist` — old addresses that redirect to the ones above
- `src/lib/spotify` — `app-settings.svelte.ts` (which Spotify app signs in: the built-in client ID
  from `.env`, or a user's own stored in localStorage; the redirect URI is the page's own
  `<origin>/callback`), `auth.svelte.ts` (session, token refresh with
  rotation; tokens remember their client ID), `api.ts`
  (`spotifyRequest` with 401 refresh-and-retry and 429 back-off, typed endpoint helpers),
  `player.svelte.ts` (one Web Playback SDK player for the whole app), `errors.ts` (user-facing messages)
- `src/lib/player/music-player.ts` — the `MusicPlayer` interface the game talks to. Spotify
  (`src/lib/spotify/player.svelte.ts`, the default) and YouTube (`src/lib/youtube/player.svelte.ts`)
  implement it; what only one can do (Spotify's context mode, favorites, scanning and printing cards)
  stays on that player and is not offered with the other
- `src/lib/youtube` — `player.svelte.ts` (YouTube's IFrame player, kept invisible behind the game;
  YouTube's API rules forbid hiding the player, so this is for private use only; asks for one tap
  on the player when the browser blocks autoplay), `songs.ts` (playlist links, oEmbed title and
  artist, no API key), `YouTubeHost.svelte`. There is no YouTube Music API, not even for Premium
- `src/lib/game` — playlist/track helpers, title cleaning, manual year replacements, the rules
  sheet, the song info sheet shown on a revealed card (with a Google search to check the year),
  and `favorites.svelte.ts` (the "yeardrop Favoriten" playlist the info sheet saves to, created on
  the first save; an older "Songs Timeline Favoriten" playlist is found and kept),
  `musicbrainz.ts` (earliest release of a song: studio recordings with the exact title plus singles
  of that name; MusicBrainz allows about one request per second) and `song-details.ts` (fills in
  each song in the background: for YouTube title, artist, year and cover; for Spotify the
  MusicBrainz year, shown on the card behind an info icon when it is older than Spotify's)
- `src/lib/cards` — QR generation and the Word document layout
- `src/lib/ui` — small components (Button, Icon, Record, PageHeader, Sheet, PlaybackBar, PlaylistPicker,
  Scanner, Toaster)
  and shared state (`toasts.svelte.ts`, `shell.svelte.ts`)
- `src/lib/app/report.ts` — error reporting; signs out when the session is gone for good
- `src/lib/app/without-spotify.svelte.ts` — the YouTube-only mode chosen on the sign-in page
- `src/lib/app/navigation.svelte.ts` — back-to-home that cooperates with the phone's back button
- `src/service-worker.ts` — PWA service worker (caches same-origin only, never Spotify responses)
- `static` — icons, `manifest.json`, `robots.txt`
- `other/icons` — icon source files, not shipped with the app

Spotify notes: since the February 2026 Web API changes playlist contents come from
`/playlists/{id}/items` and only for playlists the user owns or collaborates on; other playlists
(including Spotify's own) are played as a context and observed through the player. QR cards encode
`https://open.spotify.com/track/{id}` plus `?type=movie` for film soundtracks; keep that format so
already printed cards work.

Scopes live in `SCOPES` in `auth.svelte.ts`. Adding one does not extend existing sessions: the
session records the scopes Spotify granted (`session.hasScopes`), and features that need a new
scope must ask for a new sign-in instead of failing (see `FavoriteToggle.svelte`).

## Commands

Use `npm` (a `package-lock.json` is committed). The repository is public: `.env` files are not
committed. Copy `.env.example` to `.env` and put in the client ID of your own Spotify app.

- `npm run dev` — start the dev server. Spotify sign-in only redirects to `127.0.0.1:5173`, but
  YouTube refuses to embed on IP addresses: test YouTube on `localhost`
  (`npm run dev -- --host localhost --port 5174`) or on the deployed site
- `npm run build` — production build to `build/`
- `npm run check` — type-check with svelte-check
- `npm run lint` / `npm run format` — Prettier check / write
- `npm run deploy` — build and deploy to Firebase Hosting (both sites)

## Git workflow

- Always commit and push directly to `main`. Do not create feature branches or pull requests.
- Keep commit messages short and lowercase, matching the existing history (for example `add replacements and icons`).
- Never add AI attribution (such as `Co-Authored-By: Claude` or "Generated with Claude Code") to commit messages or any other output.
