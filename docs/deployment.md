# Deployment va muhit sozlamalari

## Production arxitekturasi
- GitHub: `botirov-15/Paxtaobod-IM`, branch `main`.
- Vercel: `paxtaobod-mini-app`, framework Vite.
- Bitta Vercel project Mini App statik buildini va `api/` ichidagi NestJS serverless endpointlarini xizmat qiladi.
- Telegram webhook: `/api/telegram/webhook`.
- Supabase: project ref `vlbgaajomjvzudlpvkqk`, URL `https://vlbgaajomjvzudlpvkqk.supabase.co`.
- Bot long-polling entrypointi `apps/bot/src/index.ts`; Vercel webhook entrypointi `api/telegram/webhook.ts`. Bir vaqtning o‘zida bir bot uchun ikkala update transportini ishga tushirmaslik kerak.

## Vercel build
Repository rootidagi `vercel.json` ishlatiladi:
- Install: dependencylarni toza o‘rnatish.
- Build: `npm run build`.
- Output: `apps/mini-app/dist`.
- `/admin` Mini App shell'iga rewrite qilinadi.
- `/api/*` NestJS serverless entrypointlariga yo‘naltiriladi.

## Vercel environment variables
Production va kerakli Preview muhitlarida:
- `SUPABASE_URL`: faol Supabase v2 URL.
- `SUPABASE_SECRET_KEY` yoki mos legacy `SUPABASE_SERVICE_ROLE_KEY`: server-only secret/service-role credential. Qiymati Supabase Dashboard'dan olinadi; Sensitive qilib saqlanadi.
- `TELEGRAM_BOT_TOKEN`: BotFather tokeni, Sensitive.
- `TELEGRAM_WEBHOOK_SECRET`: tasodifiy URL-safe secret; Telegram webhook headerini tekshiradi va GET health so‘rovida `setWebhook(secret_token)` bilan sozlanadi, Sensitive.
- `TELEGRAM_MINI_APP_URL`: production Mini App URL.
- `FRONTEND_ORIGIN`: ruxsat etilgan Mini App origin.
- `INITIAL_SUPER_ADMIN_TELEGRAM_ID`: birinchi super-admin Telegram raqami; maxfiy token emas, ammo faqat mas’ul muhitda sozlanadi.
- `VITE_API_BASE_URL`: Vercel ichidagi API uchun bo‘sh qiymat yoki shu origin. Bu public build variable; hech qachon secret joylanmaydi.

Backend `SUPABASE_SECRET_KEY` ni birinchi, u bo‘lmasa `SUPABASE_SERVICE_ROLE_KEY` ni ishlatadi. Publishable/anon kalit backend uchun yaroqsiz.

## Bot ishga tushirish
Productionda webhook rejimi ishlatiladi: Telegram webhook URL `https://paxtaobod-mini-app.vercel.app/api/telegram/webhook` bo‘lishi kerak. `apps/bot/src/index.ts` long-polling rejimi faqat alohida lokal/worker ishga tushirish uchun. Bir bot tokeniga bir vaqtning o‘zida webhook va polling qo‘llamang.

## Supabase migration tartibi
Live Supabase migration history va repository migration fayllarining ayrim timestamplari tarixiy ravishda farq qiladi. Hozirgi DDL o‘zgarishlari faol Supabase loyihasiga qo‘llangan va migration history’da qayd etilgan. **Migration history to‘liq solishtirilmaguncha `supabase db push` ni avtomatik ishga tushirmang** — u eski fayllarni qayta bajarishga urinishi mumkin. Vercel deployning o‘zi database migration bajarmaydi.

## Xavfsizlik
- Hech qachon token yoki Supabase secretni GitHub, frontend build yoki chatga yozmang.
- Service credential faqat serverless/backend ichida ishlatiladi.
- RLS yoqilgan jadvallarga brauzer anon key orqali to‘g‘ridan-to‘g‘ri kirish berilmaydi.
- Har bir admin API amali Telegram initData va role orqali tekshiriladi.

## Oxirgi tekshiruv
2026-12-25: productiondagi oxirgi tasdiqlangan deployment `5e0a124797612c0d45dcee6a36a33c7fb14fd3aa` va holati READY (2026-12-24 20:07 UTC). Asosiy funksional kod snapshoti `90e1aa631c670df64166d109209a53c9f00a085f` uchun GitHub CI, Vercel API typecheck va dependency security audit muvaffaqiyatli; undan keyingi commitlar migratsiya/deployment hujjatlarini yangiladi. Bu kod production deploymentda hali ko‘rinmadi. Production bosh sahifa/API/webhook GET smoke testlari 200 qaytargan, haqiqiy Telegram webhook POST va foydalanuvchi oqimlari E2E sinovdan o‘tmagan.

## Deploy cheklovi
2026-12-25: main commit `0cd9fefcd05ee1d6342874c809db78488077fad6` uchun production deploy so‘rovi Vercel API tomonidan HTTP 402 `api-deployments-free-per-day` limiti sabab rad etildi (100+ deployment/kun, retryAfter 86400 soniya). Runtime muhitida Vercel CLI mavjud emas; CLI fallback bajarib bo‘lmadi. Tarif/billing yoki Vercel limiti foydalanuvchi tomonidan hal qilinmaguncha deploy qayta urinilmaydi.
