# Production muhit o‘zgaruvchilari

Qiymatlarni faqat Vercel Project → Settings → Environment Variables orqali boshqaring. Token va secret qiymatlarini GitHub yoki chatga yubormang.

| O‘zgaruvchi | Manba | Vazifasi | Saqlash |
|---|---|---|---|
| `TELEGRAM_BOT_TOKEN` | BotFather | Telegram initData tekshiruvi va webhook bot | Sensitive |
| `SUPABASE_SECRET_KEY` | Supabase Dashboard → API Keys | Backend DB/Storage | Sensitive |
| `SUPABASE_SERVICE_ROLE_KEY` | Legacy service_role key, faqat zarurat bo‘lsa | `SUPABASE_SECRET_KEY` bo‘lmasa backend fallback | Sensitive |
| `SUPABASE_URL` | Faol Supabase project | Backend DB manzili | Plain |
| `TELEGRAM_MINI_APP_URL` | Production Mini App | Botdagi Mini App tugmasi | Plain |
| `FRONTEND_ORIGIN` | Production Mini App origin | CORS | Plain |
| `INITIAL_SUPER_ADMIN_TELEGRAM_ID` | Botdagi `/myid` | Dastlabki super-adminni aniqlash | Plain |
| `VITE_API_BASE_URL` | Frontend API origin; Vercel same-origin bo‘lsa bo‘sh | Browser API manzili | Public |

Backend `SUPABASE_SECRET_KEY` ni afzal ko‘radi, keyin `SUPABASE_SERVICE_ROLE_KEY` ni tekshiradi. Kalit `sb_secret_` formatida yoki legacy JWT bo‘lsa `service_role` bo‘lishi kerak. Publishable/anon kalitni backendga bermang.

## Production tekshiruvi
2026-12-24 kuni Vercel env ro‘yxatida `SUPABASE_SECRET_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, `INITIAL_SUPER_ADMIN_TELEGRAM_ID`, `SUPABASE_URL`, `FRONTEND_ORIGIN`, `TELEGRAM_MINI_APP_URL` mavjudligi ko‘rildi. Secret qiymatlari ataylab ochilmadi. `/api/auth/classes` production so‘rovi HTTP 200 qaytardi — backend Supabase ulanishi ishlayotganini tasdiqlovchi smoke test.

Secret qiymatlarini o‘zgartirgandan keyin production deployni qayta ishga tushiring va API smoke testlarini takrorlang.
