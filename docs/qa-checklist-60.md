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
13. [x] Vercel env ro‘yxatida server-only Supabase secret mavjud; production API query muvaffaqiyatli.
14. [x] 2026-12-24 snapshot: 7 faol sinf, 8 o‘yin, 0 kitob, 0 test, 0 Zakovat musobaqasi, 0 yangilik.
15. [x] 2026-12-24 snapshot: app_users=2; ulardan 1 ta faol admin hisobi.
16. [x] Soxta kitob/test/yangilik/o‘quvchi seed qilinmagan.
17. [ ] Har bir jadvalning nullable, default, unique, check va FK cheklovlari funksiyalar bo‘yicha tekshirilsin.
18. [ ] Storage bucketlarning real upload/download ruxsatlari va MIME/size limitlari sinovdan o‘tkazilsin.
19. [ ] Har bir modul uchun transaction va parallel so‘rovlar xatolari tekshirilsin.
20. [ ] Backup/restore amaliy sinovi bajarilsin.
21. [x] `registration_status` ga pending va rejected holatlari qo‘shildi.
22. [x] `registration_rejection_reason` ustuni qo‘shildi.
23. [x] Ikkala registration migration Supabase’da qo‘llandi.

## B. Vercel, build va backend

24. [x] Vercel project `paxtaobod-mini-app` GitHub main branchga ulangan.
25. [x] 2026-12-24 production deployment READY: commit `6ae0f5316e8ca2b95cf7c9d1a500d220cd15d904`.
26. [x] Production bosh sahifa HTTP 200 va yangi JS/CSS bundle qaytardi.
27. [x] Production `/api/auth/classes` HTTP 200 va 7 sinf qaytardi.
28. [x] Production `/api/auth/news` HTTP 200 va hozircha bo‘sh ro‘yxat qaytardi.
29. [x] Production `/api/telegram/webhook` GET HTTP 200 qaytardi.
30. [x] Vercel env ro‘yxatida Supabase, Telegram, frontend origin va initial admin o‘zgaruvchilari mavjudligi tekshirildi; maxfiy qiymatlar ochilmadi.
31. [x] GitHub Actions mini-app, backend va bot buildlari muvaffaqiyatli.
32. [x] Dependency security audit muvaffaqiyatli.
33. [ ] Root package-lock.json yaratilishi va dependencylar to‘liq lock qilinishi.
34. [ ] Runtime loglarda yangi deployment uchun error/fatal yozuvlari doimiy kuzatilsin.
35. [x] 2026-12-24 production deployment uchun oxirgi 10 daqiqada error/fatal/warning runtime loglari topilmadi.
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

56. [x] Stitch’dagi 4 bosqichli ro‘yxatdan o‘tish UI kodga kiritildi: shaxsiy ma’lumotlar, maktab/sinf, tasdiqlash, holat.
57. [x] Maktab nomi o‘zgarmas; sinf faol sinflar API ro‘yxatidan olinadi.
58. [x] Backend ism/familiya uzunligi va nickname formatini tekshiradi.
59. [x] Backend faqat faol sinfni qabul qiladi.
60. [x] Takroriy nickname uchun unique conflict xabari mavjud.
61. [x] Ariza yuborilgach status `registration_pending` bo‘ladi; o‘quvchi bo‘limlari tasdiqqacha ochilmaydi.
62. [x] Admin tasdiqlasa `profile_completed`, rad etsa `registration_rejected` holatiga o‘tadi.
63. [x] Rad etish sababi saqlanadi va o‘quvchiga ko‘rsatiladi; qayta topshirishda sabab tozalanadi.
64. [x] Admin arizalar navbati faqat Super Admin/Student Manager uchun serverda himoyalangan.
65. [x] Tasdiqlash/rad etish amallari admin audit logga yoziladi.
66. [ ] Haqiqiy Telegram akkauntlar bilan 4 bosqichli ariza, admin tasdig‘i, rad etish va qayta topshirish E2E sinovi.
67. [ ] Stitch’dagi profil rasmi yuklash funksiyasi va Storage flow’i.
68. [ ] Profilni keyinchalik tahrirlash uchun ruxsat/so‘rov jarayoni.

## E. Administrator paneli

69. [x] Admin API kirishida Telegram initData va server-side role tekshiruvi mavjud.
70. [x] Admin API o‘quvchi va sinf amallari uchun role chekloviga ega.
71. [x] Admin API yangiliklar amallari uchun role chekloviga ega.
72. [x] O‘quvchilar ro‘yxatidan faol admin hisoblari chiqariladi.
73. [x] Ro‘yxatdan o‘tish arizalari uchun admin queue UI va API mavjud.
74. [x] O‘quvchilar jadvalida tasdiqlangan, kutilayotgan va rad etilgan holatlar farqlanadi.
75. [ ] Dashboard statistikasi real ma’lumot bilan to‘liq tekshirilsin.
76. [ ] O‘quvchilar qidiruvi, sinf filtri va 100+ yozuv pagination tekshirilsin.
77. [ ] Sinf yaratish, takroriy sinf, noto‘g‘ri format, faollashtirish/o‘chirish sinovlari.
78. [ ] Admin role bo‘yicha har bir menyu va API ruxsati alohida tekshirilsin.
79. [x] Registration approval/rejection amallari admin audit logga yoziladi.
80. [ ] Admin arizalarining tasdiqlangan/rad etilgan tarixi va filter tablari.
81. [ ] Kitob/test/media/zakovat/o‘yin/moderatsiya/statistika/admin CRUD backend bilan bog‘lansin.
82. [ ] Admin panelning barcha 16 Stitch ekrani alohida taqqoslansin.

## F. O‘quvchi funksiyalari

83. [ ] Bosh sahifa statistikasi real yulduz, daraja va reytingdan olinsin.
84. [ ] Kitoblar ro‘yxati, qidiruv, filter va kitob tafsilotlari.
85. [ ] PDF yuklash, ko‘rish, sahifa progressini saqlash.
86. [ ] Kitob testlari va natijalar.
87. [ ] Fanlar bo‘yicha testlar va savollar.
88. [ ] Test vaqt chegarasi, javob yuborish, qayta urinish va natija.
89. [ ] Topshiriqlar va topshirilgan ishlarni ko‘rish.
90. [ ] 8 ta o‘yinning har biri real o‘yin mexanikasi bilan ishlashi.
91. [ ] O‘yin sessiyalari, natijalar va reyting saqlanishi.
92. [ ] Zakovat jamoasi yaratish, qo‘shilish, taklif va sardor almashinuvi.
93. [ ] Zakovat musobaqasi, jonli savollar va natijalar.
94. [ ] Do‘st qo‘shish, so‘rov yuborish/qabul qilish/rad etish.
95. [ ] Kuzatuvchilar va kuzatilayotganlar.
96. [ ] Chatlar, xabarlar, a’zolik va xabar ruxsatlari.
97. [ ] Yangiliklar, rasmlar, like va bildirishnomalar.
98. [ ] Profil sozlamalari, maxfiylik, bloklash va shikoyat.
99. [ ] Yulduzlar, darajalar, yutuqlar va sertifikatlar.

## G. UI, accessibility va yakuniy sinov

100. [ ] 26 ta o‘quvchi Stitch ekrani bilan kodni bittalab solishtirish.
101. [ ] 16 ta admin Stitch ekrani bilan kodni bittalab solishtirish.
102. [ ] Krem fon, bug‘doy rangli border, to‘q yashil tugmalar va tipografiya barcha sahifalarda bir xil.
103. [ ] 320px, 360px, 390px, 430px, planshet va desktop o‘lchamlarida tekshirish.
104. [ ] Telegram WebView safe-area, BackButton, viewport resize va keyboard holatlari.
105. [ ] Har bir tugma, link, input, select, modal va formning ishlashi.
106. [ ] Loading, empty, error, success va offline holatlari.
107. [ ] Rasm yuklanmasa fallback, alt matn va optimallashtirish.
108. [ ] Klaviatura navigatsiyasi, focus holati va rang kontrasti.
109. [ ] O‘quvchi va admin hisoblari bilan end-to-end regression.
110. [ ] Production deploydan keyin API, bot va asosiy ekranlar qayta tekshirilsin.

## H. Hozirgi tasdiqlangan bo‘shliqlar

- [!] O‘quvchi App.tsx: kitoblar va testlar bo‘sh placeholder; 8 o‘yin “Tez orada”; Zakovat bo‘sh; profil menyusidagi amallar disabled; ijtimoiy bo‘lim navigatsiyada yo‘q.
- [!] AdminPanel.tsx: overview, students, classes, news va registration review bo‘limlari uchun API mavjud; zakovat, games, moderation, analytics, admins, media, settings hozir placeholder.
- [!] Supabase jadvallari borligi ularning API va UI orqali ishlashini anglatmaydi.
- [!] Production `/api/auth/news` 200 qaytaradi, ammo jadval bo‘sh; yangilik e’lon qilishning admin → student oqimi real Telegramda hali sinovdan o‘tmagan.
- [!] Haqiqiy Telegram POST va ro‘yxatdan o‘tish jarayonlari end-to-end sinovdan o‘tmagan.
- [x] 2026-12-24 commit `6ae0f53`: GitHub Actions build va dependency audit muvaffaqiyatli; Vercel production deployment READY.
- [x] Production smoke test: bosh sahifa 200, classes 200, news 200, webhook GET 200.
- [x] Yangi deployment uchun oxirgi 10 daqiqada Vercel runtime error/fatal/warning yozuvlari topilmadi.
- [!] Vercel buildda npm’ning `cache-dir` unknown env config va esbuild install-script approval warninglari bor; build muvaffaqiyatli, npm audit 0 vulnerability.
- [!] Root package-lock.json yo‘q; reproducible dependency lock hali bajarilmagan.

**Tayyor deb belgilash qoidasi:** modulning Stitch ekrani, API, DB, role/security, loading/empty/error states va haqiqiy Telegram foydalanuvchi oqimi tekshirilmaguncha yakunlangan hisoblanmaydi.
