# Paxtaobod Ixtisoslashgan Maktabi — Telegram Mini App

Paxtaobod ixtisoslashgan maktabi uchun Telegram ichida ishlaydigan ta’lim va ijtimoiy platforma. Telegram bot — kirish nuqtasi; asosiy mahsulot Mini App.

## Arxitektura
- `apps/mini-app`: React 19 + TypeScript + Vite + Telegram Web Apps SDK.
- `apps/backend`: NestJS API; Telegram `initData` serverda HMAC orqali tekshiriladi.
- `apps/bot`: grammY Telegram bot.
- `api/`: Vercel serverless entrypointlari; backend va webhook shu production loyihada ishlaydi.
- `packages/shared`: umumiy TypeScript turlari.
- `supabase/migrations/`: ma’lumotlar bazasi sxemasi va seedlar.
- `supabase/types/database.types.ts`: Supabase turlari.
- Repository rootidagi `talaba_*/` va `admin_*/` papkalar: Stitch dizayn manbalari.

## Production xizmatlari
- Mini App: https://paxtaobod-mini-app.vercel.app
- Telegram bot: https://t.me/ixtisoslashgan_paxtaobod_bot
- Supabase project ref: `vlbgaajomjvzudlpvkqk`
- Vercel project: `paxtaobod-mini-app`, GitHub branch: `main`.

## Local run
1. Node.js 22+ o‘rnating.
2. `.env.example` dan lokal `.env` nusxa yarating.
3. Maxfiy qiymatlarni faqat lokal environment yoki hosting secrets ichiga kiriting.
4. `npm install`.
5. API: `npm run dev:api`; Mini App: `npm run dev:app`; bot: `npm run dev:bot`.
6. Tekshiruv: `npm run typecheck`; build: `npm run build:workspaces`.

## Security
- Bot tokeni va Supabase backend secret faqat server muhitida saqlanadi; hech qachon `VITE_` prefiksi bilan berilmaydi.
- Telegram `initData` imzosi va muddati backendda tekshiriladi.
- Admin rollari browser yuborgan qiymatga qarab belgilanmaydi.
- Public schema jadvallarida RLS yoqilgan; hozirgi dizaynda client uchun policy yo‘q, backend service credential orqali va server-side ruxsat tekshiruvlari bilan ishlaydi.
- Yangi foydalanuvchi Telegram ID orqali `app_users` jadvaliga yoziladi; o‘quvchi profili 4 bosqichli jarayonda to‘ldiriladi va administrator tasdig‘idan keyin faollashadi.
- Soxta o‘quvchi yoki kontent yozuvlari seed qilinmaydi.

## Hozirgi tasdiqlangan holat (2026-12-25)
- Oxirgi tasdiqlangan production deploy READY; commit `5e0a124797612c0d45dcee6a36a33c7fb14fd3aa`. `main` branchdagi undan keyingi o‘zgarishlar hali productionga chiqarilmagan.
- Oxirgi production smoke test: bosh sahifa HTTP 200, `/api/auth/classes` HTTP 200 (7 faol sinf), `/api/auth/news` HTTP 200, webhook GET HTTP 200. Haqiqiy Telegram webhook POST alohida tekshirilmagan.
- GitHub Actions: mini-app, backend va bot build muvaffaqiyatli; dependency security audit muvaffaqiyatli.
- Supabase: 56 public jadval, 108 FK, 17 trigger, 12 Storage bucket; 7 faol sinf, 6 faol admin roli, 8 o‘yin, 10 test/57 savol, 0 kitob, 1 published yangilik, 0 Zakovat musobaqasi. `app_users` ichida 2 hisob; 1 faol admin.
- Ro‘yxatdan o‘tishning 4 bosqichli UI, ariza yuborish holati, admin tasdig‘i/rad etishi va rad etish sababi saqlanishi kodga kiritildi. Haqiqiy Telegram akkauntlari bilan E2E sinov hali alohida bajariladi.
- Admin panelga statistika, media inventari, tizim sozlamalari, administrator vakolatlarini boshqarish va o‘quvchini bloklash/qayta ochish amallari qo‘shildi. Test yaratish sinf+fan bo‘yicha tekshiriladi; Zakovat jadvali va a’zolik cheklovlari kuchaytirildi.
- Asosiy funksional kod snapshot: `90e1aa631c670df64166d109209a53c9f00a085f`; GitHub CI, Vercel API typecheck va dependency security auditi muvaffaqiyatli. Keyingi commitlar migratsiya va deployment hujjatlarini yangiladi. Bu build tekshiruvi, Telegram E2E emas.

Batafsil ish holati va tekshiruvlar: [docs/qa-checklist-60.md](docs/qa-checklist-60.md).
