# ClassPulse

Multi-tenant School Management SaaS — MVP.

One account can belong to multiple Schools, with a different role in each. Principals run their school (classes, students, teachers, attendance review) from the web app; Teachers submit daily attendance from the mobile app.

**Status:** MVP implementation in progress. The database, backend, web, and mobile foundations are in place; see the documentation for scope and acceptance criteria.

📦 **Full documentation:** [docs/README.md](docs/README.md)

## Local development

1. Install the workspace dependencies with `npm install`.
2. Copy `web/.env.example` to `web/.env.local` and `mobile/.env.example` to `mobile/.env`.
3. Set each app's Supabase URL and publishable key. Never put a service-role key in either client app.
4. Apply the database migrations and configure the Edge Function as described in [docs/](docs/README.md).
5. Start everything with one command — Supabase stack (if not running), the Resend mock (invitation emails land in [Mailpit](http://127.0.0.1:54324)), the Edge Function, and the web app:

   ```sh
   scripts/dev.sh
   ```

   or start the apps individually from the repository root:

   ```sh
   npm run web
   npm run mobile
   ```

For Expo Go on a physical device, the Supabase URL must be reachable from that device; `localhost` or `127.0.0.1` points to the device itself, not your development computer.

## Stack

Supabase (Auth · PostgreSQL + RLS · Edge Functions) · Next.js · React · TypeScript · Tailwind CSS · shadcn/ui · Expo · Expo Router · NativeWind · TanStack Query · Zustand · React Hook Form · Zod

## Git hooks (Lefthook)

Hooks are managed with [Lefthook](https://lefthook.dev/) and install automatically on `npm install` (via the root `prepare` script). Rules live in [`lefthook.yml`](lefthook.yml); helper scripts in [`scripts/hooks/`](scripts/hooks/).

**pre-commit** (staged files only, runs in parallel): no direct commits to `main`/`master` · gitleaks secret scan · large files (>1 MB) and junk paths (`node_modules/`, `.next/`, `dist/`, `.DS_Store`…) blocked · leftover debug code (`console.log`, `debugger`, conflict markers) blocked · ESLint on staged web files · `tsc --noEmit` for web/shared/mobile.

**commit-msg**: Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `refactor:`, `test:`, `perf:`, `ci:`, `build:`, `revert:` — optional scope allowed as in `feat(web): …`) with a subject of 72 characters or fewer.

**pre-push**: pushes to protected branches blocked (checks the remote ref, not just the current branch) · force pushes to protected branches blocked · branch names must match `^(feat|fix|chore|docs|refactor|test|hotfix)/[a-z0-9._-]+$` · full lint + typecheck across workspaces. The database integration suites (`scripts/ip*.sh`) need a live Supabase stack and stay manual; no production build runs here (it corrupts the Turbopack dev cache while `next dev` is live — Vercel builds remotely on deploy).

Hooks are skipped during merges/rebases. To bypass in a genuine emergency — this should be rare:

```sh
LEFTHOOK=0 git commit …          # skip all hooks
ALLOW_MAIN_COMMIT=1 git commit … # only the protected-branch guard
git push --no-verify             # skip pre-push
```

**Local hooks are advisory.** They can be bypassed, so server-side protection is still required: enable branch protection rules on GitHub (require pull requests, require status checks, disallow force pushes to `main`).
