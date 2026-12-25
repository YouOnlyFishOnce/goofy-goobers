# Goofy Goobers

Do goofy objectives, get vouched for, make friends.

Goobers pick an objective made by a taskmaster or admin (like "Get 10 high fives"), do it, and then someone else scans their QR code to vouch for them. Points depend on who scans:

| Who scans | Doer gets | Scanner gets |
| --- | --- | --- |
| Someone without the app (phone camera opens the web page) | base points | nothing, plus a download prompt |
| A signed-in goober | base × 1.5 (always more than base) | base × 0.5 |
| A goober, and both say they did it together | base × 1.5 | the same as the doer |

After a scan, either side can send a friend request. It only becomes a friendship once the other person accepts. The multipliers, QR code lifetime and the cooldown are admin-editable in the app.

The app is Expo (React Native, TypeScript, expo-router) and targets iOS first, then Android and web from the same code. The backend is Supabase: Auth, Postgres with row level security, and Postgres RPCs that do all scoring on the server.

## Project layout

```
src/app/                 expo-router screens
  index.tsx              opening screen: title + sign in / create account
  c/[token].tsx          QR landing page (web guests and in-app scans)
  (app)/(tabs)/          home feed, Go (objectives), profile + custom bottom bar
  (app)/...              friends, scan, objective, attempt (QR), history, preferences, admin (objectives, categories, users)
src/lib/                 Supabase client, API wrappers, auth context, types
src/components/          shared UI
supabase/migrations/     schema + RLS, scoring RPCs, seed objectives
supabase/config.jsonc    Supabase CLI config (local stack)
db-tests/                runs the migrations on plain Postgres and checks RLS + scoring
```

## Set up Supabase

You need a Supabase project. From the dashboard you'll use the **Project URL** and the **publishable (anon) key** (Project Settings > API). The service-role key is not used by the app and must never go in `.env`.

1. Apply the migrations, which include the seed objectives. Either:
   - With the Supabase CLI: `npx supabase login`, `npx supabase link --project-ref <your-ref>`, then `npx supabase db push`.
   - Or paste each file in `supabase/migrations/` into the dashboard SQL editor, in filename order.
2. Auth: email + password is enabled by default. New projects require email confirmation; either confirm from the email or turn off **Confirm email** under Authentication > Providers > Email while testing.
3. Make yourself an admin. Sign up in the app first, then run this in the SQL editor:

   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@example.com');
   ```

   After that, give other people roles in the app from **Profile > Manage users**. Everyone signs in the same way; their role decides what they can do:

   | Role | Can |
   | --- | --- |
   | Member | Play objectives |
   | Taskmaster | Also create objectives and edit any objective (title, description, category, points, active) |
   | Admin | Everything a taskmaster can, plus delete objectives, manage categories, tune scoring and change roles |

   Taskmasters and admins see **Manage objectives** on their profile; admins also see **Manage categories** and **Manage users**. The database enforces all of this with RLS and admin-only RPCs. Nobody can change their own role, so an admin can't lock everyone out by demoting themselves.

## Run the app

Requires Node 20+.

```sh
npm install
cp .env.example .env    # then fill in your Supabase URL and publishable key
npm start               # Expo dev server
```

### iOS with Expo Go

1. Install **Expo Go** from the App Store on your iPhone.
2. Run `npm start` on a computer on the same Wi-Fi network. If your network blocks device-to-computer traffic, run `npx expo start --tunnel` instead.
3. Scan the QR code shown in the terminal with the iPhone Camera app. It opens the project in Expo Go.
4. Create an account, start an objective, and have a second account (another phone, or the web build) scan your code from **Go > Scan a code**.

Everything used here (camera, SQLite-backed session storage, SVG for QR codes) ships in Expo Go, so no development build is needed yet.

### Web

```sh
npm run web            # dev server at http://localhost:8081
npm run export:web     # static build in dist/
```

The web build also serves the QR landing page at `/c/<token>`. Set `EXPO_PUBLIC_WEB_URL` to wherever you host it so QR codes point there. The build is a single-page app (`web.output: "single"`), so the host must rewrite unknown paths to `index.html`. [EAS Hosting](https://docs.expo.dev/eas/hosting/introduction/), Netlify, and Vercel all support that.

## Checks

```sh
npm run typecheck      # TypeScript
npm run test:db        # needs a local Postgres: PGHOST/PGUSER/... as for psql
```

`test:db` creates a throwaway database, stubs the bits of Supabase the migrations use (`auth.users`, `auth.uid()`, the `anon` and `authenticated` roles), applies every migration and runs `db-tests/scenarios.sql`. Those scenarios check that clients can't award points, read QR tokens, start attempts directly, or promote themselves; what taskmasters and admins can and can't do; and they cover all three scoring modes, token reuse, expiry and rotation, the cooldown, and two-sided friendships. CI runs both checks plus a web export on every pull request.

## How scoring stays honest

- Clients have read-only access, through RLS, to attempts, points and friendships. Every change goes through a `security definer` RPC that takes the caller from `auth.uid()` and computes points from the server-side `scoring_config`.
- QR tokens are stored in `attempt_tokens`, which no client role can read. Only the doer can fetch their own token, through `get_attempt_qr`. Tokens expire after 30 minutes, rotate automatically, and are single-use.
- You can't scan your own code, and the same doer, scanner and objective can only score once every 20 hours.
- "Together" mode needs both sides: the doer turns it on before showing the code and the scanner confirms it.
- Friend requests need a completed scan between the two users, and a friendship needs the other side to accept.

## Environment variables

See `.env.example`. Only `EXPO_PUBLIC_*` values are read by the app, and they are bundled into the client, so they must be public values.

| Variable | Required | Purpose |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Publishable or anon key (`EXPO_PUBLIC_SUPABASE_ANON_KEY` also works) |
| `EXPO_PUBLIC_WEB_URL` | for real QR scans | Public URL of the web build; QR codes encode `<url>/c/<token>` |
| `EXPO_PUBLIC_IOS_APP_URL`, `EXPO_PUBLIC_ANDROID_APP_URL` | later | Store links on the web download prompt |
