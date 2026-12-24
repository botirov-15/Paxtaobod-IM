# Paxtaobod Mini App — 60 bosqichli tekshiruv rejasi

Holat belgilari: [x] tekshiruvdan o'tgan, [ ] bajarilmagan, [!] xato yoki bloklovchi masala.

## 1. Supabase va ma'lumotlar bazasi
1. [x] Eski bazadan 45 ta public jadval ro'yxati olindi.
2. [x] 82 ta tashqi kalit bog'lanishi eksport qilindi.
3. [x] 10 ta mavjud qo'shimcha indeks eksport qilindi.
4. [x] 13 ta updated_at triggeri va set_updated_at() funksiyasi eksport qilindi.
5. [x] 7 ta Storage bucket sozlamasi eksport qilindi.
6. [x] 7 sinf, 6 admin roli, 5 daraja va 8 o'yin seed ma'lumoti eksport qilindi.
7. [x] Tiklash migratsiyasi GitHub'ga saqlandi: supabase/migrations/20261224070000_restore_platform_schema.sql.
8. [x] Yangi Supabase ACTIVE_HEALTHY holatiga keldi.
9. [x] Sxema migratsiyasi yangi bazaga muvaffaqiyatli qo'llandi.
10. [x] Yangi bazada 45 jadval, 82 FK, 13 trigger va 7 bucket tekshirildi.
11. [x] RLS va grantlar tekshirildi: anon/authenticated SELECT huquqiga ega emas, service_role huquqi bor.
12. [x] Storage bucket nomlari, maxfiylik va fayl limitlari tekshirildi.
13. [x] 64 ta yetishmayotgan FK indeksi qo'shildi; unindexed FK linter ogohlantirishi bartaraf etildi.
14. [x] SQL orqali service_role SELECT huquqi va anon/authenticated uchun ruxsat yo'qligi alohida tasdiqlandi.
15. [x] Seed ma'lumotlari tekshirildi: classes=7, admin_roles=6, games=8; app_users=0, books=0, tests=0.

## 2. Vercel va backend
16. [x] Production bosh sahifa HTTP 200 qaytarishi tekshirildi.
17. [!] /api/auth/classes production'da HTTP 500: runtime log backend kaliti publishable/anon ekanini tasdiqladi.
18. [x] SUPABASE_URL Vercel Production/Preview/Development uchun yangi loyiha URL'iga yangilandi.
19. [!] Vercel'da SUPABASE_SECRET_KEY yo'q; SUPABASE_SERVICE_ROLE_KEY noto'g'ri qiymat bilan turibdi.
20. [ ] To'g'ri sb_secret_ kalitni Vercel Sensitive env sifatida kiritish.
21. [ ] Backend health va /api/auth/classes javobini 200 bilan qayta tekshirish.
22. [ ] Telegram initData imzosini haqiqiy Telegram sessiyasi bilan tekshirish.
23. [ ] Xatoli so'rovlar uchun aniq HTTP status va xavfsiz xabarlarni tekshirish.
24. [x] Vercel deployment READY; frontend HTML va Telegram webhook GET javobi 200.
25. [ ] Preview muhitida kerakli Telegram env o'zgaruvchilari bilan alohida test.

## 3. Telegram bot
26. [x] /start xush kelibsiz xabari yangilandi.
27. [x] Mini App'ni ochish inline tugmasi qo'shildi.
28. [x] Foydalanish yo'riqnomasi callback'i qo'shildi.
29. [x] /open buyrug'i qo'shildi.
30. [x] Webhook'da bot.init() va init xatosidan keyin qayta urinish kodi mavjud.
31. [x] Telegram command menu va Mini App chat menu button sozlash kodi qo'shildi.
32. [x] Webhook GET route HTTP 200 qaytarishi tekshirildi.
33. [ ] Telegram orqali /start va /open amalda tekshirilishi.
34. [ ] Telegram menyusidagi Mini App tugmasi ochilishi.
35. [ ] Bot yordam callback'i va /help amalda tekshirilishi.
36. [ ] Webhook POST update haqiqiy Telegram update bilan tekshirilishi.

## 4. Kirish va profil
37. [x] Telegram initData HMAC tekshiruvi kodi mavjudligi ko'rib chiqildi.
38. [x] initData muddati va Telegram user ID validatsiyasi kodi ko'rib chiqildi.
39. [ ] Telegram ichida haqiqiy foydalanuvchi autentifikatsiyasi.
40. [ ] Telegram tashqarisidagi so'rov rad etilishi.
41. [ ] Yangi foydalanuvchi profili yaratilishi.
42. [ ] Ism va familiya validatsiyasi.
43. [ ] Nickname takrorlanishi va format validatsiyasi.
44. [ ] Sinf tanlash va saqlash.
45. [ ] Profilni qayta ochganda ma'lumotlar saqlangan bo'lishi.
46. [ ] Administrator roli faqat tasdiqlangan hisobga berilishi.

## 5. Administrator paneli va jadvallar
47. [x] Admin API metodlari initData orqali role tekshirishi kodi ko'rib chiqildi.
48. [ ] Umumiy statistika haqiqiy bazadan kelishi.
49. [ ] O'quvchilar jadvali to'g'ri yuklanishi.
50. [ ] Ism va nickname bo'yicha qidiruv.
51. [ ] Sinflarni qo'shish.
52. [ ] Sinfni faol/nofaol qilish.
53. [ ] Ruxsatsiz rol boshqaruv amallarini bajara olmasligi.
54. [ ] Jadval mobil ekranda gorizontal siljishi va ustunlar o'qilishi.
55. [ ] Bo'sh holat, yuklanish va xato holatlari to'g'ri ko'rsatilishi.

## 6. Kontent modullari
56. [!] Hozirgi frontend kodida kitoblar, testlar, o'yinlar va Zakovat bo'limlari placeholder/“tez orada” holatida; to'liq funksiyalar hali yo'q.
57. [ ] Kitoblar ro'yxati, muqova va PDF ko'rish.
58. [ ] Kitob o'qish jarayonini saqlash.
59. [ ] Testlar, savollar va javoblarni topshirish.
60. [ ] Test natijasi va qayta urinish qoidalari.
61. [ ] O'yinlar ro'yxati va o'yin sessiyalari.
62. [ ] Zakovat jamoasi, taklif va musobaqa jarayoni.
63. [ ] Yangiliklar, rasmlar va yoqtirishlar.
64. [ ] Bildirishnomalar va Telegram yetkazib berish.

## 7. Interfeys va moslashuv
65. [ ] Krem-yashil maktab dizayni barcha bo'limlarda bir xil.
66. [ ] Android Telegram WebView safe-area va orqaga qaytish tugmasi.
67. [ ] Kichik telefon, katta telefon, planshet va desktop ko'rinishi.
68. [ ] Tugmalar, formalar, fokus va xato xabarlari.

## 8. Yakuniy chiqarish
69. [ ] Production API, bot webhook va barcha asosiy oqimlar qayta sinovdan o'tkazilishi.
70. [ ] Supabase issues, Vercel runtime errors va yakuniy regressiya tekshiruvi.

## 12 martalik audit jurnali
- [x] 1/12 — Production, Supabase, env, runtime logs, auth/admin kodlari va frontend modullari dastlabki tekshirildi.
- [x] 2/12 — Auth/initData va admin role oqimi ko‘rib chiqildi; parallel birinchi login uchun atomic upsert, bir nechta faol admin role uchun ustuvor role tanlash va super_admin grant xatolarini tekshirish tuzatildi. Build/deploy tasdig‘i kutilmoqda.
- [ ] 3/12 — Admin ruxsatlari va role escalation tekshiruvi.
- [ ] 4/12 — Supabase jadvallari, FK, unique/check constraints va seed tekshiruvi.
- [ ] 5/12 — API endpoint va request/response contract tekshiruvi.
- [ ] 6/12 — Telegram webhook, command va menu flow.
- [ ] 7/12 — Mini App UI va mobil responsive.
- [ ] 8/12 — Kitoblar va fayl Storage.
- [ ] 9/12 — Testlar va natijalar.
- [ ] 10/12 — O'yinlar va Zakovat.
- [ ] 11/12 — Yangiliklar, chat va bildirishnomalar.
- [ ] 12/12 — Production regression, security va yakuniy QA.

## Hozirgi bloklovchi masalalar
- Vercel'da SUPABASE_SECRET_KEY yo'q; mavjud SUPABASE_SERVICE_ROLE_KEY qiymati publishable/anon turida. To'g'ri sb_secret_ kalit Supabase Dashboard'dan olinib, Vercel Environment Variables ichiga Sensitive sifatida qo'shilishi kerak. Kalitni chatga yubormang.
- Production GET / va GET /api/telegram/webhook 200; GET /api/auth/classes 500.
- Runtime error guruhlaridagi eski Bot not initialized, req.header va permission denied xatolari oldingi deploymentlarga tegishli; hozirgi webhook kodida bot.init() va qo'lda update handler bor. Yangi POST Telegram update bilan hali tasdiqlanmagan.
- 300 soniyalik Telegram webhook timeout eski deploymentlarda qayd etilgan; joriy deploymentda qayta uchragani hozircha tasdiqlanmadi.
- Vite 7.3.8 va esbuild 0.28.2 bilan production build muvaffaqiyatli bo'lgan; npm audit 0 vulnerabilities.
- Kitob, test, o'yin, Zakovat va yangiliklar modullari frontendda to'liq ishlab turgani isbotlanmagan; ayrimlari aniq placeholder.
- Yangi bazada app_users=0, books=0, tests=0; haqiqiy foydalanuvchi va kontent ma'lumotlari hali yo'q.
- Eski Supabase loyiha o'chirilmagan, zaxira sifatida INACTIVE holatda saqlanmoqda.
