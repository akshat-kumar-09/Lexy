# Lexy

A quiet place to spend time with words (Next.js). Look up a word, or describe what you mean and find the word for it. Keep the ones you love, and they come back to be used.

- **Search** (`/`): both ways. Type a word to open its page, or describe a meaning (“someone who keeps their thoughts locked away”) to get the words for it, closest first (*reticent*, *taciturn*, *guarded*…).
- **Word page** (`/word/[word]`): the meaning, how it's used, where it came from, and its kin. Rate it to keep it.
- **Words** (`/words`): everything you've kept.
- **Discover** (`/discover`): words, and twelve metaphors a day, chosen for your taste.
- **Practice** (`/practice`): Recall (your words come back to be used in a sentence), Sharpen a line, Turn a phrase, Morning page.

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

Models are set in `lib/model.ts`. Meaning → word search uses the stronger model at low effort, with a fixed answer shape and refusal fallback on. Everything else uses the fast model.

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
- **Claude key:** set on the server, never sent to the browser. The browser calls Lexy's own `/api/lexy` and `/api/word-story` routes; prompts live on the server.
- **Exports:** in Settings, download your words as text or as a backup, and merge in or restore a backup.
