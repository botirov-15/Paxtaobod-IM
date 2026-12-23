# Required private configuration before live Telegram testing

Set these values directly in the Vercel project environment settings. Do not commit them to Git or paste them into chat.

| Variable | Where it comes from | Used by |
|---|---|---|
| `TELEGRAM_BOT_TOKEN` | BotFather for the existing school bot | Telegram initData verification and grammY webhook |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase project API keys | Trusted backend database/storage access only |
| `INITIAL_SUPER_ADMIN_TELEGRAM_ID` | Send `/myid` to the bot after the token is configured | One-time first super-admin bootstrap |

Already configured in Vercel: `SUPABASE_URL`, `FRONTEND_ORIGIN`, and `TELEGRAM_MINI_APP_URL`.

After adding the bot token and service-role key, redeploy the Vercel project. Open the bot and send `/myid`; set that numeric ID as `INITIAL_SUPER_ADMIN_TELEGRAM_ID`, then redeploy again. The first authenticated session for that ID receives the active `super_admin` role. The backend never trusts a role supplied by the browser.

The Supabase service-role key must remain a server-side secret. Never use a `VITE_` prefix for it.
