# Lexy

A quiet place to spend time with words (Next.js). Look up a word, or describe what you mean and find the word for it. Keep the ones you love, and they come back to be used.

- **Search** (`/`): both ways. Type a word to open its page, or describe a meaning (“someone who keeps their thoughts locked away”) to get the words for it, closest first (*reticent*, *taciturn*, *guarded*…).
- **Word page** (`/word/[word]`): the meaning, how it's used, where it came from, and its kin. Rate it to keep it.
- **Words** (`/words`): everything you've kept.
- **Discover** (`/discover`): words chosen for your taste. Rate them to keep them, and each rating tunes what comes next.
- **Play** (`/play`): short games for everyday speech, so you get more apt day by day.
  - **A round a day:** eight games built for you. Games you've played come back for review, new ones come from the area you're working on, plus one of your kept words. Each round ends with a line to say better, typed or spoken.
  - **Ten areas:** Beyond very, Exact verbs, Naming feelings, Disagreeing gracefully, Praise and thanks, Asking and declining, Words people mix up, Fillers and padding, Linking ideas, and Small talk with grace. Each has a short primer to study, and a status that moves from Learning to Steady to Fluent.
  - **Four kinds of game:** choose the apt word or line, order words by strength, spot the slip, and say a plain line better. Lexy judges that last one. Games you get wrong come back the next day; games you get right come back after longer and longer gaps.
  - **A phrase to carry:** each daily round ends with a phrase to use in real conversation. The next day Lexy asks whether you did.
  - **Progress in words:** how the week went compared with the week before. There are no streaks to keep.
  - **Fresh rounds:** once you've learned most of an area, Lexy can write new games for it.
  - **Pre-suasion** (`/play/presuasion`): the moment before a hard conversation. There are 36 tricky situations across four worlds: work and ventures, friendship, love and family, and society. In most you pick the best of a few ways to begin, then see why it works and why the others miss. The last one in each round you open in your own words, and Lexy reads it. Six ideas sit behind a good opening: choose the moment, point the spotlight, start from "we", ask before you tell, lead with your weak spot, and ask for advice. One rule sits over them all: open honestly. Inspired by Robert Cialdini's book *Pre-Suasion*; the situations and wording are Lexy's own (`lib/presuasion/`).
  - Two more ways to practise are linked from Play: Recall (your words come back to be used in a sentence) and Morning page, for writing freely (`/practice/…`).
  - **Signed in, progress follows you:** Play progress is saved to your account and merged across devices, so a round started on your phone can be finished on your laptop.

Sign in with [Clerk](https://clerk.com) to sync your words. The app runs on a single shared Anthropic key set by whoever deploys it, so no user ever needs a key of their own.

## Quick start

```bash
npm install
cp .env.example .env.local
```

Fill in `.env.local` with:

- `ANTHROPIC_API_KEY`: powers every Claude feature, for everyone.
- Clerk keys from the [Clerk dashboard](https://dashboard.clerk.com).
- For cloud sync, a [Neon](https://neon.tech) `DATABASE_URL`. Run `scripts/neon-schema.sql` once in Neon's SQL editor.

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Models are set in `lib/model.ts`. Two jobs use the stronger model (`LEXY_DEEP_MODEL`), at low effort, with a fixed answer shape and refusal fallback on: meaning → word search, and Play's spoken-line judging, Pre-suasion openings and fresh rounds. Everything else uses the fast model. Play's own games and Pre-suasion's situations are hand-written (`lib/speech/bank.ts`, `lib/presuasion/bank.ts`), so they work instantly, need no sign-in and cost nothing.

## Checks

```bash
npx tsc --noEmit
npm run lint
npm test
```

## Deploy (e.g. Vercel)

1. Push the repo and **Import** it in the [Vercel dashboard](https://vercel.com/new).
2. Add these **environment variables** (Project → Settings → Environment Variables):
   - `ANTHROPIC_API_KEY`: the one shared key, never exposed to the browser
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `CLERK_SECRET_KEY`
   - `DATABASE_URL`: the Neon pooled connection string
   - `NEXT_PUBLIC_FEEDBACK_URL` (optional): a form for the “Write to us” link in Settings. Without it, the link opens email.
3. In [Clerk](https://dashboard.clerk.com) → your application → **Domains**, add your Vercel URL so sign-in works in production.
4. Deploy.

## Data & privacy

- **Your words (signed in):** stored per Clerk user in your Postgres database.
- **Recall sentences:** kept on the device only, never synced.
- **Play progress (signed in):** saved per Clerk user in your Postgres database (`speech_progress`), merged with each device's copy so two devices never undo each other. Signed out, it stays on the device.
- **Microphone in Play:** uses the browser's own speech recognition, only where the browser offers it.
- **Claude key:** set on the server, never sent to the browser. The browser calls Lexy's own `/api/lexy` and `/api/word-story` routes; prompts live on the server.
- **Exports:** in Settings, download your words as text or as a backup, and merge in or restore a backup.
