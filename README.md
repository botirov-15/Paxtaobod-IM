# Paxtaobod Ixtisoslashgan Maktabi — Telegram Mini App

Stitch dizayn arxivi repository rootida saqlanadi. Ilova kodi `apps/` va `packages/` ichida.

## Arxitektura
- `apps/mini-app`: React + TypeScript + Vite + Telegram Web Apps SDK.
- `apps/backend`: NestJS API; Telegram initData serverda HMAC orqali tekshiriladi.
- `apps/bot`: grammY bot.
- `packages/shared`: umumiy TypeScript turlari.
- `supabase/types/database.types.ts`: mavjud Supabase sxemasidan yaratilgan turlar.

## Mavjud xizmatlar
- Supabase: `paxtaobod-school`, ref `zmmsrpsbwcepxeztrlfm`.
- Stitch dizaynlar: https://github.com/botirov-15/Paxtaobod-IM
- Vercel frontend project: `paxtaobod-mini-app`.

## Local run
1. Node.js 22+ o‘rnating.
2. `.env.example` dan lokal `.env` nusxa yarating; maxfiy qiymatlarni faqat lokal/hosting environmentga kiriting.
3. `npm install`.
4. API: `npm run dev:api`; Mini App: `npm run dev:app`; bot: `npm run dev:bot`.

## Security
Bot tokeni va Supabase service-role key faqat backend/bot hosting secrets sifatida saqlanadi. Ularni GitHub, frontend yoki chatga joylamang. Telegram initData serverda tekshiriladi. Yangi bot foydalanuvchisi bazada `telegram_seen` sifatida qayd etiladi; rasmiy ism/familiya Telegram profilidan avtomatik olinmaydi. Birinchi ro‘yxatdan o‘tishda o‘quvchi ism, familiya, nickname va sinfni o‘zi kiritadi.

## Implementation status
Hozir monorepo, student Mini App UI, Telegram auth verification, ilk profil yaratish endpointi, Supabase typegen, grammY bot entrypointi, NestJS API va deployment configs mavjud. Kitob/test/assignment/game/Zakovat/chat/admin CRUD, permission enforcement, storage rules, realtime, integration tests, bot notifications and production secrets/deployment are still in progress. No fake student accounts were seeded.
