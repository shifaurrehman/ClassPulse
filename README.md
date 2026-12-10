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
5. Start the apps from the repository root:

   ```sh
   npm run web
   npm run mobile
   ```

For Expo Go on a physical device, the Supabase URL must be reachable from that device; `localhost` or `127.0.0.1` points to the device itself, not your development computer.

## Stack

Supabase (Auth · PostgreSQL + RLS · Edge Functions) · Next.js · React · TypeScript · Tailwind CSS · shadcn/ui · Expo · Expo Router · NativeWind · TanStack Query · Zustand · React Hook Form · Zod
