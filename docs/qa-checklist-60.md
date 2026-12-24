# Paxtaobod Mini App — yakuniy QA nazorat ro‘yxati

**Holat belgisi:** [x] aynan shu band tekshirildi va tasdiqlandi · [ ] bajarilmagan yoki end-to-end tekshirilmagan · [!] muammo / bloklovchi tafovut.

> Eslatma: kod mavjudligi funksiyaning ishlashini isbotlamaydi. Production HTTP 200 javobi ham Telegram ichidagi to‘liq foydalanuvchi oqimini tasdiqlamaydi. Har bir band alohida tekshiriladi.

## A. Supabase va ma’lumotlar bazasi

1. [x] Faol Supabase project ref: `vlbgaajomjvzudlpvkqk`.
2. [x] 45 ta public jadval mavjud.
3. [x] 82 ta foreign key bog‘lanishi migratsiya hujjatida qayd etilgan.
4. [x] 13 ta updated_at trigger migratsiyada mavjud.
5. [x] 7 ta Storage bucket migratsiya/sozlama hujjatida qayd etilgan.
6. [x] 7 ta sinf seed qilingan.
7. [x] 6 ta admin role seed qilingan.
8. [x] 5 ta daraja seed qilingan.
9. [x] 8 ta o‘yin seed qilingan.
10. [x] 64 ta yetishmayotgan FK indeksi qo‘shilgani avvalgi auditda qayd etilgan.
11. [x] 45 jadvalning barchasida RLS yoqilgan.
12. [x] Hozirgi 45 jadvalda client policy soni 0; brauzer to‘g‘ridan-to‘g‘ri DBga kira olmaydi.
13. [ ] Service credential faqat serverda qolishi va hech qaysi VITE_ build variable ichida bo‘lmasligi yangi deploymentda tekshirilsin.
14. [x] 2026-12-24 snapshot: 7 faol sinf, 8 o‘yin, 0 kitob, 0 test, 0 Zakovat musobaqasi, 0 yangilik.
15. [x] 2026-12-24 snapshot: app_users=2; ulardan 1 ta faol admin hisobi.
16. [x] Soxta kitob/test/yangilik/o‘quvchi seed qilinmagan.
17. [ ] Har bir jadvalning nullable, default, unique, check va FK cheklovlari funksiyalar bo‘yicha tekshirilsin.
18. [ ] Storage bucketlarning real upload/download ruxsatlari va MIME/size limitlari sinovdan o‘tkazilsin.
19. [ ] Har bir modul uchun transaction va parallel so‘rovlar xatolari tekshirilsin.
20. [ ] Backup/restore amaliy sinovi bajarilsin.

## B. Vercel, build va backend

21. [x] Vercel project `paxtaobod-mini-app` GitHub main branchga ulangan.
22. [x] 2026-12-24 production deployment READY.
23. [x] Production bosh sahifa HTTP 200.
24. [x] Production `/api/auth/classes` HTTP 200 va 7 sinf qaytardi.
25. [x] Production `/api/auth/news` HTTP 200 va hozircha bo‘sh ro‘yxat qaytardi.
26. [x] Production `/api/telegram/webhook` GET HTTP 200 qaytardi.
27. [x] Vercel env ro‘yxatida Supabase, Telegram, frontend origin va initial admin o‘zgaruvchilari mavjudligi tekshirildi; maxfiy qiymatlar ochilmadi.
28. [x] Backend `SUPABASE_SECRET_KEY` ni, u bo‘lmasa `SUPABASE_SERVICE_ROLE_KEY` ni qabul qiladi.
29. [ ] Vercel Production va Preview uchun secret qiymatlari haqiqiy, to‘g‘ri scope bilan sozlanganini deployment runtime ichida tekshirish.
30. [ ] `npm run typecheck` GitHub main holatida ishga tushirilib, natijasi saqlansin.
31. [ ] Mini App, backend va bot uchun production build alohida muvaffaqiyatli bajarilsin.
32. [ ] Root package-lock.json yaratilishi va dependencylar to‘liq lock qilinishi.
33. [ ] Dependency audit natijasi yangilansin; barcha high/critical zaifliklar bartaraf etilsin.
34. [ ] Runtime loglarda yangi deployment uchun error/fatal yozuvlari kuzatilsin.
35. [ ] 400/401/403/404/409/500 javoblari va foydalanuvchiga ko‘rsatiladigan xabarlar tekshirilsin.
36. [ ] CORS faqat kerakli originlarga ruxsat berishi tekshirilsin.
37. [ ] Serverless cold start, timeout va parallel so‘rovlar tekshirilsin.
38. [ ] Vercel preview deployment alohida smoke testdan o‘tkazilsin.

## C. Telegram bot va kirish

39. [x] `/start`, `/open`, `/help`, `/admin`, `/myid` handlerlari kodda mavjud.
40. [x] Bot Mini App inline tugmasi kodda mavjud.
41. [x] Telegram chat menu button sozlash kodi mavjud.
42. [x] Webhook handler `bot.init()` qiladi va init xatosida keyingi so‘rov uchun qayta urinish imkonini beradi.
43. [ ] Telegram botga real `/start` yuborish.
44. [ ] `/open` va chat menu tugmasini haqiqiy Telegram ilovasida sinash.
45. [ ] `/help` va callback tugmasini sinash.
46. [ ] Webhook POST haqiqiy Telegram update bilan tekshirilsin.
47. [ ] Bitta bot tokeni webhook va polling rejimlarida bir vaqtda ishlamayotgani tasdiqlansin.
48. [x] Backend Telegram initData HMAC tekshiruv kodiga ega.
49. [x] initData auth_date, hash va Telegram user ID tekshiriladi.
50. [ ] Telegram tashqarisida initData bo‘lmagan login rad etilishi.
51. [ ] Yangi Telegram akkaunt bilan birinchi login va app_users upsert tekshirilsin.
52. [ ] Muddati o‘tgan initData rad etilishi.
53. [ ] Soxta hash va o‘zgartirilgan user ID rad etilishi.
54. [ ] Bir foydalanuvchining parallel loginlari duplicate row yaratmasligi.
55. [ ] Admin bo‘lmagan akkaunt /admin sahifasiga kira olmasligi.

## D. Ro‘yxatdan o‘tish va profil

56. [x] Profil formasi ism, familiya, nickname va sinfni so‘raydi.
57. [x] Sinflar ro‘yxati backend API orqali olinadi.
58. [x] Backend ism/familiya uzunligi va nickname formatini tekshiradi.
59. [x] Backend faqat faol sinfni qabul qiladi.
60. [x] Takroriy nickname uchun unique conflict xabari mavjud.
61. [ ] Barcha formalar kichik/katta harf, bo‘sh joy, unicode va chekka holatlarda sinovdan o‘tkazilsin.
62. [ ] Profilni saqlash va qayta kirganda ma’lumotlar saqlanganligi tekshirilsin.
63. [ ] Profilni tahrirlash jarayoni Stitch talabi bilan moslashtirilsin.
64. [ ] Ro‘yxatdan o‘tish tasdiqlanishi kerakmi yoki darhol faollashadimi — maket va biznes talab bilan yakuniy kelishtirilsin.
65. [ ] Telegram akkaunt egasi va o‘quvchi profilining bog‘lanishi tekshirilsin.
66. [ ] Admin akkaunti student ro‘yxati va student statistikalariga kirmasligi productionda tekshirilsin.

## E. Administrator paneli

67. [x] Admin API kirishida Telegram initData va server-side role tekshiruvi mavjud.
68. [x] Admin API o‘quvchi va sinf amallari uchun role chekloviga ega.
69. [x] Admin API yangiliklar amallari uchun role chekloviga ega.
70. [x] O‘quvchilar ro‘yxatidan faol admin hisoblarini chiqarish kodi mavjud.
71. [ ] Dashboard statistikasi real ma’lumot bilan to‘liq tekshirilsin.
72. [ ] O‘quvchilar qidiruvi, sinf filtri va 100+ yozuv pagination tekshirilsin.
73. [ ] Sinf yaratish, takroriy sinf, noto‘g‘ri format, faollashtirish/o‘chirish sinovlari.
74. [ ] Admin role bo‘yicha har bir menyu va API ruxsati alohida tekshirilsin.
75. [ ] Admin audit log har bir muhim o‘zgarishni yozishi tekshirilsin.
76. [ ] Admin chiqish va qaytish navigatsiyasi aniq ishlashi.
77. [ ] Kitob/test/media/zakovat/o‘yin/moderatsiya/statistika/admin CRUD backend bilan bog‘lansin.
78. [ ] Admin panelning barcha 16 Stitch ekrani alohida taqqoslansin.

## F. O‘quvchi funksiyalari

79. [ ] Bosh sahifa statistikasi real yulduz, daraja va reytingdan olinsin.
80. [ ] Kitoblar ro‘yxati, qidiruv, filter va kitob tafsilotlari.
81. [ ] PDF yuklash, ko‘rish, sahifa progressini saqlash.
82. [ ] Kitob testlari va natijalar.
83. [ ] Fanlar bo‘yicha testlar va savollar.
84. [ ] Test vaqt chegarasi, javob yuborish, qayta urinish va natija.
85. [ ] Topshiriqlar va topshirilgan ishlarni ko‘rish.
86. [ ] 8 ta o‘yinning har biri real o‘yin mexanikasi bilan ishlashi.
87. [ ] O‘yin sessiyalari, natijalar va reyting saqlanishi.
88. [ ] Zakovat jamoasi yaratish, qo‘shilish, taklif va sardor almashinuvi.
89. [ ] Zakovat musobaqasi, jonli savollar va natijalar.
90. [ ] Do‘st qo‘shish, so‘rov yuborish/qabul qilish/rad etish.
91. [ ] Kuzatuvchilar va kuzatilayotganlar.
92. [ ] Chatlar, xabarlar, a’zolik va xabar ruxsatlari.
93. [ ] Yangiliklar, rasmlar, like va bildirishnomalar.
94. [ ] Profil sozlamalari, maxfiylik, bloklash va shikoyat.
95. [ ] Yulduzlar, darajalar, yutuqlar va sertifikatlar.

## G. UI, accessibility va yakuniy sinov

96. [ ] 26 ta o‘quvchi Stitch ekrani bilan kodni bittalab solishtirish.
97. [ ] 16 ta admin Stitch ekrani bilan kodni bittalab solishtirish.
98. [ ] Krem fon, bug‘doy rangli border, to‘q yashil tugmalar va tipografiya barcha sahifalarda bir xil.
99. [ ] 320px, 360px, 390px, 430px, planshet va desktop o‘lchamlarida tekshirish.
100. [ ] Telegram WebView safe-area, BackButton, viewport resize va keyboard holatlari.
101. [ ] Har bir tugma, link, input, select, modal va formning ishlashi.
102. [ ] Loading, empty, error, success va offline holatlari.
103. [ ] Rasm yuklanmasa fallback, alt matn va optimallashtirish.
104. [ ] Klaviatura navigatsiyasi, focus holati va rang kontrasti.
105. [ ] O‘quvchi va admin hisoblari bilan end-to-end regression.
106. [ ] Production deploydan keyin API, bot va asosiy ekranlar qayta tekshirilsin.

## H. Hozirgi tasdiqlangan bloklar va farqlar

- [!] O‘quvchi App.tsx: kitoblar va testlar bo‘sh placeholder; 8 o‘yin “Tez orada”; Zakovat bo‘sh; profil menyusidagi amallar disabled; ijtimoiy bo‘lim navigatsiyada yo‘q.
- [!] AdminPanel.tsx: overview, students, classes, news bo‘limlari uchun API mavjud; zakovat, games, moderation, analytics, admins, media, settings hozir placeholder.
- [!] Supabase jadvallari borligi ularning API va UI orqali ishlashini anglatmaydi.
- [!] Production `/api/auth/news` 200 qaytaradi, ammo jadval bo‘sh; yangilik e’lon qilishning admin → student oqimi real Telegramda hali sinovdan o‘tmagan.
- [!] 2026-12-24 production runtime log so‘rovida oxirgi 50 daqiqada error/fatal/warning yozuvlari topilmadi. Bu test qilinmagan yo‘llarda xato yo‘qligini isbotlamaydi.
- [!] Oldingi QA qaydlarida /api/auth/classes 500 va Supabase kalit muammosi yozilgan; 2026-12-24 hozirgi production so‘rovida endpoint 200 qaytardi. Eski xabarlar tarix sifatida saqlanadi, hozirgi holat deb ko‘rsatilmaydi.
- [!] README, deployment va secrets hujjatlari 2026-12-24 da amaldagi Vercel/Supabase arxitekturasiga moslashtirildi.

**Tayyor deb belgilash qoidasi:** modulning Stitch ekrani, API, DB, role/security, loading/empty/error states va haqiqiy Telegram foydalanuvchi oqimi tekshirilmaguncha [x] qilinmaydi.
