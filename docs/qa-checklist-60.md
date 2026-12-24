# Paxtaobod Mini App — yakuniy QA nazorat ro‘yxati

**Holat belgisi:** [x] aynan shu band tekshirildi va tasdiqlandi · [ ] bajarilmagan yoki end-to-end tekshirilmagan · [!] muammo / bloklovchi tafovut.

> Eslatma: kod mavjudligi funksiyaning ishlashini isbotlamaydi. Production HTTP 200 javobi ham Telegram ichidagi to‘liq foydalanuvchi oqimini tasdiqlamaydi. Har bir band alohida tekshiriladi.

## A. Supabase va ma’lumotlar bazasi

1. [x] Faol Supabase project ref: `vlbgaajomjvzudlpvkqk`.
2. [x] 56 ta public jadval mavjud.
3. [x] 108 ta foreign key bog‘lanishi mavjud.
4. [x] 17 ta database trigger mavjud.
5. [x] 12 ta Storage bucket mavjud.
6. [x] 7 ta sinf seed qilingan.
7. [x] 6 ta admin role seed qilingan.
8. [x] 5 ta daraja seed qilingan.
9. [x] 8 ta o‘yin seed qilingan.
10. [x] 64 ta yetishmayotgan FK indeksi qo‘shilgani avvalgi auditda qayd etilgan.
11. [x] 56 jadvalning barchasida RLS yoqilgan.
12. [x] Hozirgi 45 jadvalda client policy soni 0; brauzer to‘g‘ridan-to‘g‘ri DBga kira olmaydi.
13. [x] Vercel env ro‘yxatida server-only Supabase secret mavjud; production API query muvaffaqiyatli.
14. [x] 2026-12-25 snapshot: 7 faol sinf, 6 faol admin roli, 8 o‘yin, 10 test, 57 test savoli, 0 kitob, 0 Zakovat musobaqasi, 1 published yangilik.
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
75. [x] Dashboard statistika endpointi real online, bugungi faollik va 500 yulduz natijalarini DBdan oladi; Telegram E2E tekshiruvi alohida qoladi.
76. [x] O‘quvchilar qidiruvi, sinf filtri va 100 tadan sahifalash backend/UIga ulangan; haqiqiy ko‘p yozuvli dataset bilan E2E sinovi qolgan.
77. [ ] Sinf yaratish, takroriy sinf, noto‘g‘ri format, faollashtirish/o‘chirish sinovlari.
78. [ ] Admin role bo‘yicha har bir menyu va API ruxsati alohida tekshirilsin.
79. [x] Registration approval/rejection amallari admin audit logga yoziladi.
80. [ ] Admin arizalarining tasdiqlangan/rad etilgan tarixi va filter tablari.
81. [x] Admin API: kitob, test, media inventari, Zakovat, o‘yin, moderatsiya, statistika, administratorlar va tizim sozlamalari server role tekshiruvi bilan ulangan; to‘liq E2E hali bajarilmagan.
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

## H. 2026-12-25 holatidagi tasdiqlangan bo‘shliqlar

- [x] Admin statistika bo‘limi real DB ko‘rsatkichlari bilan ulangan.
- [x] Admin media bo‘limi kontent Storage omborlarini ko‘rsatadi; o‘quvchi shaxsiy chatlari va avatar omborlari chiqarilmaydi.
- [x] Tizim sozlamalari: yangi ro‘yxatdan o‘tishni boshqarish, Zakovat qatnashuvini to‘xtatish/yoqish va yangilikning standart ochilish vaqtini sozlash.
- [x] Administratorlar ro‘yxati, vakolatni bekor qilish va oxirgi Super Adminni saqlab qolish himoyasi.
- [x] O‘quvchini bloklash/qayta ochish; admin hisoblarini o‘quvchi sifatida bloklashga yo‘l qo‘yilmaydi.
- [x] Test yaratishda sinf va fan majburiy; server faol sinf/fanni tekshiradi; sinfsiz testni publish qilish bloklangan.
- [x] Test urinishining muddati tugaganda abandoned holati transaction ichida saqlanadi.
- [x] Zakovatda boshlanish vaqti, barcha raundlar tugashi va barcha jamoalar yakuniy jadvalga kiritilishi tekshiriladi.
- [x] Zakovatda bitta faol jamoa va jamoada ko‘pi bilan 6 faol a’zo DB darajasida cheklanadi.
- [x] Admin login urinishlari cheklanadi; har bir sessiya so‘rovida admin roli qayta tekshiriladi.
- [x] Admin arizasini tasdiqlash/rad etish, rol berish va audit yozuvi bitta DB RPC tranzaksiyasida bajariladi.
- [x] O‘quvchini bloklash/qayta ochish va administrator vakolatini bekor qilish DB RPC orqali audit bilan atomik bajariladi; parallel Super Admin bekor qilishda rol qatori lock qilinadi.
- [x] Test yaratish, Zakovat jamoalarini biriktirish va o‘quvchi arizasini ko‘rib chiqish DB RPC orqali atomik bajariladi.
- [x] Zakovat musobaqasini boshlash va savollarni ketma-ket ochish DB darajasida tekshiriladi; savolni o‘chirish va tartibni qayta raqamlash atomik.
- [x] Test countdown server vaqtiga sinxronlanadi; vaqt tugagan urinish abandoned holatida saqlanadi.
- [x] Telegram webhook secret Vercel production envga qo‘shilgan; handler secret headerni tekshiradi va GET orqali webhookni secret_token bilan qayta sozlaydi. Yangi build deploy bo‘lmaguncha productionda faollashmagan.
- [!] Supabase snapshot: 56 jadval, 108 FK, 17 trigger, 12 Storage bucket, 7 faol sinf, 6 admin roli, 8 o‘yin, 10 test/57 savol, 0 kitob, 1 published yangilik, 0 Zakovat musobaqasi.
- [!] Testlarning 7 tasi published va sinfga biriktirilgan; 3 tasi fanli draft bo‘lib, hali sinf biriktirilmagan.
- [!] Haqiqiy kitoblar hali yuklanmagan; kitoblar bo‘limi bo‘sh qoladi.
- [!] Zakovat musobaqasi hali yaratilmagan; jamoa va jonli raundlar haqiqiy o‘quvchilar bilan E2E sinovdan o‘tmagan.
- [!] Haqiqiy Telegram webhook POST, yangi o‘quvchi arizasi, admin tasdig‘i/rad etishi va bloklash oqimi sinovdan o‘tmagan.
- [!] Oxirgi production deployment 5e0a124 commitida READY; main branchdagi 90e1aa6 funksional kod snapshotidan keyingi o‘zgarishlar productionga chiqarilmagan.
- [!] 2026-12-25 deploy so‘rovi Vercel tomonidan 402 bilan rad etildi: bepul tarifdagi api-deployments-free-per-day limiti (100+) tugagan; qayta urinish taxminan 24 soatdan keyin. Limitni chetlab o‘tish amalga oshirilmadi.
- [!] O‘quvchi/admin barcha Stitch ekranlarini vizual taqqoslash, turli ekran o‘lchamlari va Telegram WebView keyboard/safe-area sinovi qolgan.
- [!] Admin media kutubxonasi hozircha ko‘rish/inventar rejimida; fayl o‘chirish funksiyasi qo‘shilmagan.
- [x] O‘quvchilar ro‘yxatida sinf filtri va 100 tadan oldingi/keyingi sahifalash qo‘shildi; ko‘p yozuvli real dataset bilan E2E sinovi qolgan.


- [x] Telegram webhook uchun production TELEGRAM_WEBHOOK_SECRET Vercel’da sensitive sifatida sozlangan; handler headerni constant-time tekshiradi.
- [x] Webhook GET handleri botni init qilib, setWebhook(secret_token) bilan Telegram konfiguratsiyasini yangilaydi; haqiqiy update POST E2E hali alohida tekshiriladi.
- [x] Test urinishining server vaqti va davomiyligi frontendga qaytariladi; countdown server soatiga moslanadi va vaqt tugaganda javoblar avtomatik yuboriladi.
- [x] Test yaratish va savollarni saqlash bitta DB tranzaksiyasiga o‘tkazildi.
- [x] Zakovat jamoalarini biriktirish, musobaqani boshlash, savollar ketma-ketligi/taymeri va savol o‘chirilgandan keyingi tartibni tiklash DB tranzaksiyalarida himoyalangan.
- [x] Ro‘yxatdan o‘tish arizasini ko‘rib chiqish, admin rol berish va audit yozuvi atomik bajariladi.
- [x] 56 ta public jadvalning barchasida RLS yoqilgan; Supabase security/performance/health tekshiruvida ogohlantirish yo‘q.
- [x] Vercel api/ TypeScript entrypointlari endi GitHub CI ichida alohida typecheck qilinadi.
- [!] Telegram webhook POST, test timer, Zakovat raundlari va admin oqimlari haqiqiy Telegram akkaunt bilan E2E sinovdan o‘tishi kerak.

**Tayyor deb belgilash qoidasi:** modulning Stitch ekrani, API, DB, role/security, loading/empty/error states va haqiqiy Telegram foydalanuvchi oqimi tekshirilmaguncha yakunlangan hisoblanmaydi.
