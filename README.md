# Paxtaobod Ixtisoslashgan Maktabi — Telegram Mini App

Stitch dizayn arxivi root papkalarda o‘z holicha saqlanadi. Ilova kodi `apps/` va `packages/` ichida joylashadi.

## Arxitektura
- `apps/mini-app`: React + TypeScript + Vite + Telegram Web Apps SDK.
- `apps/backend`: NestJS API; Telegram initData serverda tekshiriladi.
- `apps/bot`: grammY Telegram bot.
- `packages/shared`: umumiy TypeScript shartnomalari.
- `supabase/types`: mavjud Supabase sxemasidan generatsiya qilingan turlar.

## Mavjud xizmatlar
- Supabase: `paxtaobod-school`, ref `zmmsrpsbwcepxeztrlfm`.
- GitHub Stitch arxivi: https://github.com/botirov-15/Paxtaobod-IM

## Ishga tushirish
1. Node.js 22+ o‘rnating.
2. `.env.example` dan lokal `.env` yarating va maxfiy qiymatlarni kiriting.
3. `npm install`.
4. API: `npm run dev:api`; Mini App: `npm run dev:app`; bot: `npm run dev:bot`.

Bot tokeni va Supabase service-role kaliti hech qachon GitHub yoki frontendga joylanmaydi.

## Holat
Ushbu boshlang‘ich commit monorepo, Telegram Mini App interfeys karkasi va ishga tushirish konfiguratsiyasini tayyorlaydi. Auth API, bot, to‘liq o‘quvchi/admin modullari, Storage siyosatlari, realtime, testlar va deploy keyingi bosqichlarda bajariladi. Soxta o‘quvchi yozuvlari kiritilmaydi.
