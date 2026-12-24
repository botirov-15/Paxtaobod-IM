# Paxtaobod Mini App — 60 bosqichli tekshiruv rejasi

Holat belgilari: [x] tasdiqlangan, [ ] bajarilmagan, [!] xato aniqlangan. Har bir band real tekshiruvdan keyin yangilanadi.

## 1. Supabase va ma'lumotlar bazasi
1. [x] Eski bazadan 45 ta public jadval ro'yxati olindi.
2. [x] 82 ta tashqi kalit bog'lanishi eksport qilindi.
3. [x] 10 ta qo'shimcha indeks eksport qilindi.
4. [x] 13 ta updated_at triggeri va set_updated_at() funksiyasi eksport qilindi.
5. [x] 7 ta Storage bucket sozlamasi eksport qilindi.
6. [x] 7 sinf, 6 admin roli, 5 daraja va 8 o'yin seed ma'lumoti eksport qilindi.
7. [x] Tiklash migratsiyasi GitHub'ga saqlandi: supabase/migrations/20261224070000_restore_platform_schema.sql.
8. [ ] Yangi Supabase ACTIVE_HEALTHY holatiga kelishi.
9. [ ] Migratsiyani yangi bazaga qo'llash.
10. [ ] 45 jadval, 82 FK, indekslar va triggerlarni yangi bazada solishtirish.
11. [ ] RLS va grantlarni tekshirish.
12. [ ] Storage bucketlar va fayl ruxsatlarini tekshirish.

## 2. Vercel va backend
13. [x] Production bosh sahifa HTTP 200 qaytarishi tekshirildi.
14. [!] /api/auth/classes hozir HTTP 500 qaytarmoqda.
15. [!] Backend logida publishable/anon kalit backend secret o'rnida ishlatilayotgani aniqlandi.
16. [ ] Yangi Supabase URL'ni Vercel Production/Preview muhitlariga qo'yish.
17. [ ] SUPABASE_SERVICE_ROLE_KEY uchun yangi loyiha sb_secret_ kalitini Vercel'ga maxfiy kiritish.
18. [ ] Backend health va /api/auth/classes javobini qayta tekshirish.
19. [ ] Telegram initData imzosini tekshirish.
20. [ ] Xatoli so'rovlar uchun aniq HTTP status va xavfsiz xabarlarni tekshirish.

## 3. Telegram bot
21. [x] /start xush kelibsiz xabari yangilandi.
22. [x] Mini App'ni ochish inline tugmasi qo'shildi.
23. [x] Foydalanish yo'riqnomasi callback'i qo'shildi.
24. [x] /open buyrug'i qo'shildi.
25. [x] Webhook'da qayta urinishga imkon beradigan init xatolik boshqaruvi qo'shildi.
26. [x] Telegram command menu va Mini App chat menu button sozlash kodi qo'shildi.
27. [ ] Eng so'nggi bot kodi production deploy'da READY bo'lishi.
28. [ ] Telegram orqali /start va /open amalda tekshirilishi.
29. [ ] Telegram menyusidagi Mini App tugmasi ochilishi.
30. [ ] Bot yordam callback'i va /help amalda tekshirilishi.

## 4. Kirish va profil
31. [ ] Telegram ichida haqiqiy foydalanuvchi autentifikatsiyasi.
32. [ ] Telegram tashqarisidagi so'rov rad etilishi.
33. [ ] Yangi foydalanuvchi profili yaratilishi.
34. [ ] Ism va familiya validatsiyasi.
35. [ ] Nickname takrorlanishi va format validatsiyasi.
36. [ ] Sinf tanlash va saqlash.
37. [ ] Profilni qayta ochganda ma'lumotlar saqlangan bo'lishi.
38. [ ] Administrator roli faqat tasdiqlangan hisobga berilishi.

## 5. Administrator paneli va jadvallar
39. [ ] Umumiy statistika haqiqiy bazadan kelishi.
40. [ ] O'quvchilar jadvali to'g'ri yuklanishi.
41. [ ] Ism va nickname bo'yicha qidiruv.
42. [ ] Sinflarni qo'shish.
43. [ ] Sinfni faol/nofaol qilish.
44. [ ] Ruxsatsiz rol boshqaruv amallarini bajara olmasligi.
45. [ ] Jadval mobil ekranda gorizontal siljishi va ustunlar o'qilishi.
46. [ ] Bo'sh holat, yuklanish va xato holatlari to'g'ri ko'rsatilishi.

## 6. Kontent modullari
47. [ ] Kitoblar ro'yxati, muqova va PDF ko'rish.
48. [ ] Kitob o'qish jarayonini saqlash.
49. [ ] Testlar, savollar va javoblarni topshirish.
50. [ ] Test natijasi va qayta urinish qoidalari.
51. [ ] O'yinlar ro'yxati va o'yin sessiyalari.
52. [ ] Zakovat jamoasi, taklif va musobaqa jarayoni.
53. [ ] Yangiliklar, rasmlar va yoqtirishlar.
54. [ ] Bildirishnomalar va Telegram yetkazib berish.

## 7. Interfeys va moslashuv
55. [ ] Krem-yashil maktab dizayni barcha bo'limlarda bir xil.
56. [ ] Android Telegram WebView safe-area va orqaga qaytish tugmasi.
57. [ ] Kichik telefon, katta telefon, planshet va desktop ko'rinishi.
58. [ ] Tugmalar, formalar, fokus va xato xabarlari.

## 8. Yakuniy chiqarish
59. [ ] Production API, bot webhook va barcha asosiy oqimlar qayta sinovdan o'tkazilishi.
60. [ ] Supabase issues, Vercel runtime errors va yakuniy regressiya tekshiruvi.

## Hozirgi bloklovchi masalalar
- Yangi Supabase loyiha hali COMING_UP holatida; migratsiya qo'llanmagan.
- Vercel backend kaliti publishable/anon turida; server uchun sb_secret_ kerak.
- So'nggi Telegram menyu o'zgarishlari deploy navbatida; Telegram ichida hali tasdiqlanmagan.
- Kitob, test, o'yin, Zakovat va yangiliklar modullari to'liq ishlab turishi hali isbotlanmagan.
