# Deployment notes

## Mini App frontend (Vercel)
The Vercel project `paxtaobod-mini-app` is connected to this GitHub repository. The repository-level `vercel.json` builds `apps/mini-app` from the monorepo root.

Required public build variable:
- `VITE_API_BASE_URL`: set to the public backend URL (for example, the Railway API domain). Do not set this to a localhost address in production.

## Backend (Railway or another Node.js host)
Create a Node service from this repository and select Dockerfile `apps/backend/Dockerfile` with repository root as build context.
Set these environment variables in the hosting dashboard:
- `PORT` (provided by the host)
- `FRONTEND_ORIGIN` (the Vercel Mini App domain)
- `SUPABASE_URL` = `https://zmmsrpsbwcepxeztrlfm.supabase.co`
- `SUPABASE_SERVICE_ROLE_KEY` (secret; copy directly from Supabase dashboard to host)
- `TELEGRAM_BOT_TOKEN` (secret; copy directly from BotFather to host)\n- `INITIAL_SUPER_ADMIN_TELEGRAM_ID` (your Telegram numeric ID, set once to bootstrap the first super administrator)

## Telegram bot
Create a second Node service from the same repository and select `apps/bot/Dockerfile`, repository root as build context. Set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_MINI_APP_URL` to the production Mini App URL.

Never put bot tokens or Supabase service-role keys in GitHub, frontend variables, source code, or chat messages. The frontend must use only the public API URL.
