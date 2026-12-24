# Paxtaobod ixtisoslashgan maktab — MASTER AUDIT

**Maqsad:** Telegram ichida to‘liq ta’lim + ijtimoiy platforma. Bot faqat kirish va bildirishnoma kanali; asosiy mahsulot Mini App.

**Bosh qoida:** har bir Stitch ekrani uchun UI + API + DB + role/security + loading/empty/error + haqiqiy Telegram oqimi tayyor bo‘lmaguncha ekran yakunlangan hisoblanmaydi. Demo ma’lumot bilan haqiqiy funksiya ko‘rsatib bo‘lmaydi.

## 1. O‘quvchi uchun yakuniy mahsulot
- Telegram orqali xavfsiz kirish va birinchi profil yaratish.
- Bosh sahifa, shaxsiy profil va profilni sozlash.
- Kitoblar, PDF mutolaa, kitob testi.
- Fanlar, testlar, topshiriqlar va natijalar.
- 8 intellektual o‘yin, o‘yin sessiyalari va reyting.
- Zakovat jamoalari, sardorlik, musobaqa, jonli savol-javob.
- Do‘stlar, kuzatuvchilar, faollik, chat va ijtimoiy sozlamalar.
- Yangiliklar, bildirishnomalar, yulduzlar, darajalar va sertifikatlar.

## 2. Administrator uchun yakuniy mahsulot
- Dashboard va real statistika.
- O‘quvchilar, sinflar va fanlar.
- Ro‘yxatdan o‘tish arizalari va tasdiqlash/rad etish.
- Kitob, PDF, test, savollar banki va topshiriqlar CRUD.
- 8 o‘yin, Zakovat, yulduz, daraja va sertifikat boshqaruvi.
- Media/Storage.
- Moderatsiya, shikoyatlar, audit tarixi.
- Administratorlar, rollar va ruxsatlar.
- Telegram bot va bildirishnoma boshqaruvi.
- Platforma, maktab va tizim sozlamalari.

## 3. Stitch ekranlarining to‘liq inventari

### O‘quvchi — 26 ekran
1. `talaba_bezaklar_va_kolleksiya/code.html`
2. `talaba_bosh_sahifa/code.html`
3. `talaba_boshqa_o_quvchi_profili/code.html`
4. `talaba_chatlar_markazi/code.html`
5. `talaba_do_st_qo_shish/code.html`
6. `talaba_do_stlar_faolligi/code.html`
7. `talaba_do_stlar_va_chat/code.html`
8. `talaba_ijtimoiy_sozlamalar/code.html`
9. `talaba_kitob_testi/code.html`
10. `talaba_kitob_va_pdf_o_qish/code.html`
11. `talaba_kitoblar/code.html`
12. `talaba_kuzatuvchilar/code.html`
13. `talaba_o_yinlar/code.html`
14. `talaba_profil/code.html`
15. `talaba_profilni_sozlash/code.html`
16. `talaba_qaytish_va_hisob_holatlari/code.html`
17. `talaba_reyting/code.html`
18. `talaba_ro_yxatdan_o_tish/code.html`
19. `talaba_shaxmat_o_yini/code.html`
20. `talaba_sudoku_o_yini/code.html`
21. `talaba_test_ishlash/code.html`
22. `talaba_testlar/code.html`
23. `talaba_xush_kelibsiz/code.html`
24. `talaba_yangiliklar_va_bildirishnomalar/code.html`
25. `talaba_zakovat/code.html`
26. `talaba_zakovat_jonli_va_chat/code.html`

### Administrator — 16 ekran
1. `admin_adminlar_va_ruxsatlar/code.html`
2. `admin_bildirishnomalar_va_telegram_bot/code.html`
3. `admin_boshqaruv_paneli/code.html`
4. `admin_fayllar_va_media_boshqaruvi/code.html`
5. `admin_kirish_va_ruxsat_holatlari/code.html`
6. `admin_kitoblar_testlar_va_yangiliklar/code.html`
7. `admin_maktab_platforma_va_tizim_sozlamalari/code.html`
8. `admin_moderatsiya_tarix_va_sozlamalar/code.html`
9. `admin_navigatsiya_va_tezkor_amallar/code.html`
10. `admin_o_quvchilar_va_sinflar/code.html`
11. `admin_o_yinlar_boshqaruvi_8_ta_o_yin/code.html`
12. `admin_ro_yxatdan_o_tish_arizalari/code.html`
13. `admin_savollar_banki_testlar_va_topshiriqlar/code.html`
14. `admin_sinflar_va_fanlar/code.html`
15. `admin_statistika_va_tahlil/code.html`
16. `admin_zakovat_yulduzlar_va_sertifikatlar/code.html`

## 4. Hozirgi kod bo‘yicha tasdiqlangan holat va bo‘shliqlar

### Student App
- Xush kelibsiz sahifasi Stitch dizayniga mos.
- Ro‘yxatdan o‘tish endi 4 bosqich: shaxsiy ma’lumotlar → maktab/sinf → tasdiqlash → holat.
- Ariza yuborilgach `registration_pending`; admin tasdiqlasa `profile_completed`; rad etsa `registration_rejected`.
- Rad etish sababi saqlanadi va o‘quvchiga ko‘rsatiladi; rad etilgan arizani qayta yuborish mumkin.
- Hali haqiqiy Telegram akkauntlarida end-to-end tasdiqlanmagan; profil rasmi yuklash yo‘q.
- Navigatsiyada faqat home/books/tests/games/profile; ijtimoiy bo‘lim yo‘q.
- Kitoblar va testlar placeholder; real student API yo‘q.
- O‘yinlar 8 ta nom bilan ko‘rsatilgan, hammasi “Tez orada”; o‘yin mexanikasi yo‘q.
- Zakovat bo‘sh; jamoa/musobaqa API yo‘q.
- Profil yutuqlar, yulduzlar tarixi va murojaat menyulari disabled.
- Bosh sahifa statistikasi “—”; real statistika bilan bog‘lanmagan.

### Admin App
- API bilan ishlaydigan bo‘limlar: overview, students, classes, news, registration review.
- Registration queue faqat super_admin/student_manager server-side ruxsati bilan ishlaydi.
- Tasdiqlash/rad etish admin audit logga yoziladi.
- Placeholder: zakovat, games, moderation, analytics, admins, media, settings.
- Kitob/test/assignment CRUD hali yo‘q.
- Stitch’dagi 16 ekran 11 ta umumiy bo‘limga birlashtirilgan; ayrim ekranlarning mustaqil flow’i yo‘q.

### Backend / database
- Telegram initData HMAC tekshiruvi mavjud.
- Admin API serverda role tekshiradi.
- 45 jadvalda RLS yoqilgan, 0 client policy; browser to‘g‘ridan-to‘g‘ri DBga kira olmaydi.
- Registration status constraint pending/rejected holatlarini qabul qiladi; rejection reason ustuni qo‘shilgan.
- Production smoke test: `/api/auth/classes` 200, `/api/auth/news` 200, webhook GET 200.
- DB snapshot: 7 faol sinf, 8 o‘yin, 0 kitob, 0 test, 0 Zakovat musobaqasi, 0 yangilik; app_users 2, 1 faol admin.
- Haqiqiy Telegram login, webhook POST, admin CRUD va qolgan modul flow’lari hali end-to-end tasdiqlanmagan.

## 5. Ish tartibi va bajarilish sharti

1. Kirish, role va ro‘yxatdan o‘tish oqimini yakunlash. **Kodga kiritildi; haqiqiy Telegram E2E sinovi qolgan.**
2. Admin sinf/o‘quvchi boshqaruvini yakunlash.
3. Kitob + PDF + mutolaa progressi + kitob testi.
4. Testlar + savollar banki + topshiriqlar + natijalar + yulduzlar.
5. O‘yinlar va 8 ta o‘yin sessiyasi.
6. Zakovat jamoalari va musobaqalar.
7. Ijtimoiy tarmoq: do‘st, follow, chat, faollik, moderation.
8. Yangiliklar, bildirishnomalar va Telegram delivery.
9. Admin rollar, media, audit, analytics va settings.
10. 42 ekran bo‘yicha Stitch pixel/flow audit.
11. Mobile/desktop/accessibility/regression/security.
12. Production deploy, runtime logs va haqiqiy Telegram test.

Har bir bosqichda: **Stitch → DB → backend → role/security → frontend → empty/loading/error → test → deploy → production smoke test**.

## 6. Qabul qilish mezoni
- Tugma ishlamasa, ekran tayyor emas.
- Ma’lumot bazada saqlanmasa, funksiya tayyor emas.
- Admin CRUD bo‘lmasa, kontent moduli tayyor emas.
- O‘quvchi tomoni bilan bog‘lanmagan bo‘lsa, admin moduli tayyor emas.
- Role tekshiruvi faqat frontendda bo‘lsa, xavfsiz emas.
- Faqat HTTP 200 yoki Vercel READY bo‘lsa, mahsulot tayyor emas.
- Soxta data ishlatilsa, haqiqiy integratsiya tasdiqlangan hisoblanmaydi.
- Haqiqiy Telegram WebView oqimi tekshirilmaguncha final QA yopilmaydi.

**Joriy audit hujjati:** `docs/qa-checklist-60.md` — bandma-band tekshiruv holatlari.
