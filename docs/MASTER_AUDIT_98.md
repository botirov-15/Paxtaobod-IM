# Paxtaobod Ixtisoslashgan Maktab — 98% tayyorlik nazorat jadvali

**Maqsad:** 98% — barcha asosiy funksiyalar ishlab, server va ma'lumotlar bazasi bilan integratsiya qilingan bo'lishi; qolgan 2% — buyurtmachi bilan real Telegram qurilmalarida yakuniy qo'lda qabul sinovi. Ushbu foiz hozircha bajarilgan deb belgilanmaydi.

**Tekshiruv sanasi:** 2026-12-24  
**Repo:** `botirov-15/Paxtaobod-IM`, branch `main`  
**Production:** https://paxtaobod-mini-app.vercel.app  
**Oxirgi tasdiqlangan production deploy:** `dpl_GfFwQYhUfTPCM53EcDLNuwHP3CXQ`, commit `437946c1889044f4d793d241122ca07d0b486980`, holat `READY`. Ushbu deploy backend o‘yin API’larini o‘z ichiga oladi, ammo undan keyingi o‘quvchi o‘yinlar interfeysi va word-search tuzatishlari production’ga hali chiqmagan.

Belgilar: [x] tasdiqlangan; [ ] bajarilmagan yoki hali isbotlanmagan; **QIZIL** — bloklovchi ish.

## 1. Hozirgi texnik holat

| Qism | Holat | Dalil / izoh |
|---|---|---|
| GitHub main branch | [x] | Kod commitlari mavjud |
| Vercel production build | [x] | Commit 437946 READY; so‘nggi o‘yin UI commitlari hali production’da emas, Vercel build-rate-limit to‘sig‘i bor |
| Mini App TypeScript + Vite build | [x] | Oxirgi Vercel buildda muvaffaqiyatli |
| Backend TypeScript build | [x] | Oxirgi Vercel buildda muvaffaqiyatli |
| Telegram bot TypeScript build | [x] | Oxirgi Vercel buildda muvaffaqiyatli |
| npm audit | [x] | Oxirgi build: 0 vulnerabilities |
| Runtime error logs | [ ] | So'nggi 30 daqiqada error log topilmadi; bu barcha endpointlar ishlashini isbotlamaydi |
| Server endpointlarining real Telegram initData bilan sinovi | [ ] | O‘yin start/finish endpointlari real Telegram’da E2E tekshirilishi kerak; CI build va DB RPC sinovlari o‘tdi |
| Supabase RLS va policy audit | [ ] | Barcha jadvallar bo'yicha to'liq tekshiruv tugamagan |
| Vercel env vars / backend secret audit | [ ] | Qiymatlarni oshkor qilmasdan presence va target tekshiruvi kerak |
| Bot webhook va Mini App launch | [ ] | Production Telegram orqali to'liq sinov kerak |

## 2. Supabase real ma'lumotlar holati

Tekshiruvda 44 ta public jadval aniqlandi. Muhim jadvallardagi taxminiy qatorlar:

| Jadval | Qator | Natija |
|---|---:|---|
| app_users | 2 | 1 profile_completed, 1 telegram_seen va faol admin |
| admin_accounts | 1 | Faol admin hisobi bor |
| admin_roles | 6 | 6 ta rol mavjud |
| classes | 7 | Sinflar mavjud |
| books | 0 | **QIZIL — PDF fayllar hali yuklanmagan; admin upload va student signed-PDF oqimi kodga qo‘shildi** |
| tests | 3 | [x] 3 ta namuna test, 15 ta original savol qo‘shildi |
| test_questions | 15 | [x] 3 fan × 5 savol |
| games | 8 | [x] 8 ta faol o‘yin uchun challenge konfiguratsiyasi va o‘quvchi UI/API qo‘shildi; har biri server sessiyasi bilan ishlaydi |
| game_sessions | 0 | [x] sessiya yaratish/yakunlash RPC qo‘shildi; 100/40/0% ball va yulduz sinovi o‘tkazildi, sinov yozuvlari tozalandi |
| news_posts | 1 | [x] platformadagi testlar haqida 1 ta yangilik e’lon qilindi |
| chat_rooms | 0 | **QIZIL — chat xonalari yo'q** |
| chat_messages | 0 | **QIZIL — chat xabarlari yo'q** |
| subjects | 3 | [x] Matematika, Geografiya, Tabiiy fanlar |
| zakovat_teams | 0 | **QIZIL — jamoalar yo'q** |
| zakovat_competitions | 0 | **QIZIL — musobaqalar yo'q** |
| star_transactions | 0 | [x] 100%→10, 40%→4, 0%→0 yulduz sinovdan o‘tdi; test tranzaksiyalari tozalandi |

Eslatma: app_users ichidagi ikkita yozuvning biri faol admin. Ikkinchi profile_completed yozuvni haqiqiy o'quvchi yoki test akkaunt deb taxmin qilmaslik kerak; egasi va maqsadi aniqlanmaguncha o'zgartirilmaydi. Ishlab turgan production bazaga soxta o'quvchi qo'shilmaydi.

## 3. O'quvchi Stitch ekranlari — 26 ta

| # | Stitch ekran | Holat |
|---:|---|---|
| 1 | talaba_bezaklar_va_kolleksiya | [ ] **QIZIL — UI va backend tekshirilmagan** |
| 2 | talaba_bosh_sahifa | [ ] **QIZIL — statistika hozircha statik “—”** |
| 3 | talaba_boshqa_o_quvchi_profili | [ ] |
| 4 | talaba_chatlar_markazi | [ ] **QIZIL — chat ulanmagan** |
| 5 | talaba_do_st_qo_shish | [ ] |
| 6 | talaba_do_stlar_faolligi | [ ] |
| 7 | talaba_do_stlar_va_chat | [ ] |
| 8 | talaba_ijtimoiy_sozlamalar | [ ] |
| 9 | talaba_kitob_testi | [ ] **QIZIL — kitob testi yo'q** |
| 10 | talaba_kitob_va_pdf_o_qish | [ ] **QIZIL — kitob/PDF yo'q** |
| 11 | talaba_kitoblar | [ ] **QIZIL — 0 ta kitob** |
| 12 | talaba_kuzatuvchilar | [ ] |
| 13 | talaba_o_yinlar | [x] | 8 ta faol o‘yin API’dan olinadi; boshlash, yakunlash va natija ekrani bor; Stitch piksel tekshiruvi hali kerak |
| 14 | talaba_profil | [ ] **QIZIL — yutuq va ballar statik/yo'q** |
| 15 | talaba_profilni_sozlash | [ ] |
| 16 | talaba_qaytish_va_hisob_holatlari | [ ] |
| 17 | talaba_reyting | [ ] **QIZIL — reyting hisoblash ulanmagan** |
| 18 | talaba_ro_yxatdan_o_tish | [ ] |
| 19 | talaba_shaxmat_o_yini | [x] | Shaxmat taktika doskasi, katak tanlash va serverda tekshirish ishlaydi; to‘liq ikki o‘yinchili shaxmat dvijogi emas |
| 20 | talaba_sudoku_o_yini | [x] | Interaktiv 9×9 Sudoku, serverda 51 bo‘sh katak bo‘yicha ball hisoblash; Stitch vizual tekshiruvi kerak |
| 21 | talaba_test_ishlash | [ ] **QIZIL — test ishlash oqimi yo'q** |
| 22 | talaba_testlar | [ ] **QIZIL — 0 ta test** |
| 23 | talaba_xush_kelibsiz | [x] | Kirish/welcome komponenti mavjud; Stitch bilan pikselma-piksel qiyoslash hali kerak |
| 24 | talaba_yangiliklar_va_bildirishnomalar | [ ] **QIZIL — yangiliklar 0 ta, bildirishnoma UI yo'q** |
| 25 | talaba_zakovat | [ ] **QIZIL — jamoa/musobaqa yo'q** |
| 26 | talaba_zakovat_jonli_va_chat | [ ] **QIZIL — jonli sessiya/chat yo'q** |

## 3A. O‘yinlar bo‘limi — 8 ta majburiy tekshiruv\n\n| O‘yin | Holat | Ishlaydigan mexanika |\n|---|---|---|\n| Shaxmat | [x] | Taktika doskasi, to‘g‘ri katakni server tekshiradi; to‘liq multiplayer shaxmat emas |\n| Shashka | [x] | Urib olish taktikasi doskasi, to‘g‘ri katakni server tekshiradi; to‘liq multiplayer shashka emas |\n| Sudoku | [x] | Interaktiv 9×9, 51 bo‘sh katak uchun server hisoblaydi |\n| Matematik tezkorlik | [x] | 8 savol, javoblar va ball serverda tekshiriladi |\n| So‘z qidirish | [x] | 10×10 harf maydoni, harflarni ketma-ket tanlash, 9 so‘z; server gridga mosligini tekshiradi |\n| Mantiqiy jumboqlar | [x] | 8 savol, serverda tekshirish |\n| Geografiya viktorinasi | [x] | 8 savol, serverda tekshirish |\n| Tabiiy fanlar viktorinasi | [x] | 8 savol, serverda tekshirish |\n\n**Ball sinovi:** 100% → 10 yulduz; 40% → 0 yulduz (60% minimum talabdan past); 0% → 0 yulduz. SQL tranzaksiya sinovlari tugagach, sessiyalar va yulduz yozuvlari tozalandi. [ ] Real Telegram o‘quvchi hisobida E2E sinov. [ ] Shaxmat/shashka uchun to‘liq ikki o‘yinchili qoidalar va yurishlar.\n\n## 4. Admin Stitch ekranlari — 16 ta

| # | Stitch ekran | Holat |
|---:|---|---|
| 1 | admin_adminlar_va_ruxsatlar | [ ] **QIZIL — admin access request qisman; rollarni to'liq boshqarish yo'q** |
| 2 | admin_bildirishnomalar_va_telegram_bot | [ ] **QIZIL — bot/bildirishnoma boshqaruvi yo'q** |
| 3 | admin_boshqaruv_paneli | [ ] [x] asosiy statistik endpoint bor; ko'rsatkichlar va UI to'liq audit talab qiladi |
| 4 | admin_fayllar_va_media_boshqaruvi | [ ] **QIZIL — media upload boshqaruvi yo'q** |
| 5 | admin_kirish_va_ruxsat_holatlari | [x] Telegram auth va role guard mavjud; real Telegram sinovi kerak |
| 6 | admin_kitoblar_testlar_va_yangiliklar | [ ] **QIZIL — hozir faqat yangilik CRUD qisman** |
| 7 | admin_maktab_platforma_va_tizim_sozlamalari | [ ] **QIZIL — sozlamalar API yo'q** |
| 8 | admin_moderatsiya_tarix_va_sozlamalar | [ ] **QIZIL — moderatsiya API yo'q** |
| 9 | admin_navigatsiya_va_tezkor_amallar | [ ] **QIZIL — Stitch bilan taqqoslash kerak** |
| 10 | admin_o_quvchilar_va_sinflar | [ ] [x] ro'yxat/sinf CRUD qisman; edit/delete/import va to'liq sinov kerak |
| 11 | admin_o_yinlar_boshqaruvi_8_ta_o_yin | [ ] **QIZIL — 8 ta DB katalog bor, admin boshqaruv UI/API yo'q** |
| 12 | admin_ro_yxatdan_o_tish_arizalari | [x] ariza ro'yxati/tasdiqlash/rad etish API mavjud; edge-case sinov kerak |
| 13 | admin_savollar_banki_testlar_va_topshiriqlar | [ ] **QIZIL — savollar/test CRUD yo'q** |
| 14 | admin_sinflar_va_fanlar | [ ] **QIZIL — fanlar 0 ta; faqat sinf CRUD bor** |
| 15 | admin_statistika_va_tahlil | [ ] **QIZIL — chuqur analytics yo'q** |
| 16 | admin_zakovat_yulduzlar_va_sertifikatlar | [ ] **QIZIL — Zakovat/ball/sertifikat boshqaruvi yo'q** |

## 5. Admin panelda tasdiqlangan va topilgan muammolar

- [x] Telegram initData serverda HMAC imzo va auth_date bilan tekshiriladi.
- [x] Admin API serverda rolni qayta tekshiradi.
- [x] O'quvchi arizalarini ko'rish, tasdiqlash va rad etish API mavjud.
- [x] Admin ruxsatini so'rash va Super Admin ko'rib chiqish oqimi kodga qo'shilgan.
- [ ] **QIZIL:** admin access request tasdiqlash + admin_accounts upsert + request update atomik tranzaksiya emas; race/failure holati qayta ko'rib chiqilsin.
- [ ] **QIZIL:** admin access request UI faqat pending arizalarni ko'rsatadi; tarix, bekor qilish, rolni o'zgartirish va adminni revoke qilish yo'q.
- [ ] **QIZIL:** dashboarddagi “Ma'lumotlar bazasi bilan ulanish tekshirildi” matni faqat UI matni; haqiqiy health-check endpoint bilan almashtirish kerak.
- [ ] **QIZIL:** Chiqish havolasi faqat `/` ga olib boradi; admin sessiyasi/Telegram identifikatsiyasi va aniq sign-out oqimi tekshirilishi kerak.
- [ ] **QIZIL:** admin content bo'limida kitob va test CRUD yo'q.
- [ ] **QIZIL:** games, Zakovat, moderation, analytics, media, settings bo'limlari EmptyState placeholder.
- [ ] **QIZIL:** admin UI 16 Stitch ekranining hammasiga mosligi tekshirilmagan.

## 6. Server/API audit — bajariladigan ishlar

| Ish | Holat |
|---|---|
| Telegram auth signature, stale auth_date, invalid payload testlari | [ ] |
| Role matrix: 6 rol × 12 admin bo'lim | [ ] |
| RLS: har bir jadval uchun SELECT/INSERT/UPDATE/DELETE policy | [ ] |
| Books list/create/update/publish/archive + Storage PDF upload | [x] | Private bucket, PDF validation/upload, admin publish/archive, student signed URL; hali 0 PDF fayl |
| Tests create/questions/publish/start/submit/result | [ ] |
| Score calculation server-side, tamper-resistant va idempotent | [x] | SQL RPC transaction, unique idempotency, duration va option validation qo‘shildi |
| Games catalog/admin toggle/session/score/reward | [x] | 8 o‘yin, o‘quvchi katalogi, start/finish, server-side score va idempotent yulduz berish; admin toggle mavjud |
| News create/edit/publish/archive + image upload | [ ] |
| Chat room/member/message read/write, block/report/moderation | [ ] |
| Admin contact/support inbox va javoblar | [ ] |
| Notifications + Telegram bot delivery | [ ] |
| Zakovat team/competition/question/live score | [ ] |
| Star ledger, leaderboard, achievements, certificates | [ ] |
| Student CRUD/import/export va audit trail | [ ] |
| Error handling, validation, rate limiting, pagination | [ ] |
| Runtime health endpoint, database connectivity, webhook status | [ ] |

## 7. 8 ta o'yin katalogi — DBda bor, o'ynash funksiyasi isbotlanmagan

| O'yin | DB katalog | O'ynash mexanikasi |
|---|---|---|
| Shaxmat (chess) | [x] | [ ] **QIZIL** |
| Shashka (checkers) | [x] | [ ] **QIZIL** |
| Sudoku | [x] | [ ] **QIZIL** |
| So'z qidirish (word_search) | [x] | [ ] **QIZIL** |
| Matematik tezkorlik (math_challenge) | [x] | [ ] **QIZIL** |
| Mantiqiy jumboqlar (logic_puzzle) | [x] | [ ] **QIZIL** |
| Geografiya viktorinasi (geography_quiz) | [x] | [ ] **QIZIL** |
| Fan viktorinasi (science_quiz) | [x] | [ ] **QIZIL** |

## 8. Test ma'lumotlari va ballarni tekshirish

- [ ] **QIZIL:** kamida 3 ta haqiqiy PDF/elektron kitobni maktab ruxsati bilan yuklash. Admin panelda 3 MB gacha PDF yuklash, private storage va student signed-link oqimi qo‘shildi; real PDF fayllar hali yo‘q.
- [x] 3 ta namuna test qo‘shildi: Matematika, Geografiya, Tabiiy fanlar; har birida 5 ta original savol (jami 15). 10+ savol/test mezoni hali bajarilmagan.
- [x] Hisoblash tranzaksiyasi ichida sinov: 100% → 10 yulduz; 0% → 0 yulduz; 40% → 4 yulduz. Sinov transaction rollback qilindi, test user/progress yozuvlari saqlanmadi.
- [x] Foiz, correct_count, total_questions va reward_stars 100/0/40% bilan tekshirildi. [ ] Qayta urinish va vaqt tugashi real API orqali qo‘lda tekshirilishi kerak.
- [ ] **QIZIL:** javoblarni brauzer tomonidan soxtalashtirib yuborish mumkin emasligini tekshirish.
- [ ] **QIZIL:** yulduzlar bir urinish uchun faqat bir marta berilishini tekshirish.
- [ ] **QIZIL:** reyting va profil statistikasi transaction ledgerdan hisoblanishini tekshirish.
- [ ] **QIZIL:** test uchun alohida staging/test foydalanuvchilar; productionda soxta o'quvchi yozuvlari bo'lmasin.

## 9. Chat va administrator bilan aloqa

- [ ] **QIZIL:** o'quvchi chatlar markazi.
- [ ] **QIZIL:** shaxsiy chat va Zakovat jamoa chati.
- [ ] **QIZIL:** xabar yuborish/qabul qilish, pagination, realtime yoki polling.
- [ ] **QIZIL:** xabarni o'zgartirish/o'chirish, reply, unread, mute.
- [ ] **QIZIL:** shikoyat, bloklash va moderator tekshiruvi.
- [ ] **QIZIL:** administratorga murojaat yuborish.
- [ ] **QIZIL:** admin murojaat inboxi, javob berish, holat va tarix.
- [ ] **QIZIL:** Telegram bot orqali muhim bildirishnomalar.

## 10. Yakuniy qabul sinovi — oxirgi 2%

Faqat yuqoridagi bloklovchi ishlar bajarilib, preview va productionda tasdiqlangandan so'ng:

- [ ] Android Telegram Mini App
- [ ] iOS Telegram Mini App
- [ ] Desktop Telegram / web
- [ ] Admin Super Admin login, boshqa rollar, ruxsatsiz akkaunt
- [ ] Yangi o'quvchi arizasi, approve/reject/reapply
- [ ] Kitob yuklash, o'qish, progress saqlanishi
- [ ] Test ishlash, ball, reyting va yulduzlar
- [ ] 8 o'yinning har birini yakunlash va natija
- [ ] Yangilik e'lon qilish va o'quvchi ekranida ko'rish
- [ ] Chat va admin bilan aloqa
- [ ] Offline/network error, loading/empty/error state
- [ ] Stitch 42 ekran bilan vizual qiyoslash
- [ ] Production smoke test va runtime monitoring

## 11. Qabul mezoni

Loyiha 98% deb belgilanmaydi, toki:
1. Barcha 42 Stitch ekraniga mos keladigan ishlaydigan ekran/flow mavjud bo'lmasa;
2. yuqoridagi qizil server, kontent, chat, o'yin va ball vazifalari tugamasa;
3. testlar stagingda o'tmasa;
4. production deploy READY va smoke test o'tmagan bo'lsa.

**Yangilangan xulosa (2026-12-24):** testlar uchun server-side start/submit va ball hisoblash qo‘shildi; 3 ta namuna test (15 savol), 3 fan va 1 ta haqiqiy platforma yangiligi bazaga kiritildi. 100%, 0%, 40% natijalar va 10/0/4 yulduz hisoblari tranzaksiya ichida sinovdan o‘tkazildi va rollback qilindi. Mini App, backend va bot buildlari CI’da muvaffaqiyatli. Oxirgi Vercel production deploy hozircha avvalgi commitda READY. Yangi commitlar uchun Vercel deployment API kunlik 100 deploy limitiga (402 payment_required, 24 soat kutish) urildi; production yangilanishi va smoke test hozircha bloklangan. Kitoblar, barcha o‘yin mexanikasi, chat, Zakovat, admin CRUD va Stitch ekranlarining ko‘pi hali tugallanmagan. Shu sabab loyiha hali 98% tayyor emas.
