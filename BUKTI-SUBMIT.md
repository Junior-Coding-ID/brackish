# BUKTI-SUBMIT — BRACKISH (best-fishing-game-20261213-1200)

Build session dimulai setelah entries buka 19:00 WIB 13 Des 2026
(19:01 WIB). Kode ditulis fresh di sesi ini; satu-satunya file salinan
adalah `vendor/makefun-game.ts` dari kit, unchanged
(sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129,
identik dengan kit starter).

## Checklist spec (fishing-spec-gemini-revisi.md)

- [x] Layout 1600×900: playfield 0–1280, ledger x1288–1600, HUD (22,18)
      420×74, waterline y300, Surface 300–495, Salt Line 495–565,
      Deep Mud 565–900, label strata pil gelap kanan x1264.
- [x] Matahari x940, sunY=215+185t, r84, clip langit; dermaga dek
      (0,262) 270×18, tiang 45/145/240; angler kaki (190,262),
      headlamp (202,120) + cone setelah gelap, tangan (224,192);
      rod tip idle (445,130) / fight (462,212) / landing (448,175),
      joran melengkung quadratic.
- [x] Hero tarpon 230px rot +20°, mulut persis di hook (840,528) SS1.
- [x] Tension kapsul (340,804) 600×74, zona hijau, marker %, verdict.
- [x] Badge HOOK NOW 138×36 di dekat hook (digeser ke atas agar tidak
      menimpa ikan), catch card (410,465) 460×156, modal (295,115)
      840×670 WHAT THE DAY WAS WORTH.
- [x] Palet spec: langit 4 keyframe, matahari #FFE194/#F5A64B,
      Surface #184C52→#11383E, Salt Line #E8AE46 a0.26 + arus #FFD98A,
      Deep #0A2228→#061519, siluet #121B1D rim #F5B76B, tarpon
      #C9D8D6→#638C8B punggung #21454A aksen #F4C86A, ledger #E8D6B0
      tinta #2B2118, horizon 2px #F5C97B.
- [x] Senar dual-stroke: shadow 4.2 rgba(8,18,22,.55) + core 2.2
      #FFF8E1, emas #FFE07D saat Braided. Terlihat di thumbnail 320px
      (dicek visual).
- [x] Mekanik: aim mouse 460–1120; tahan-lepas LMB/Space charge cast;
      jig sinking −125/+115 px/s; W/S kedalaman; bite timer 1.8–4.2s
      (pertama 1.2s), window 0.75s (Glow 1.05s); fight tension awal 40,
      zona 35–72 (Braided 26–78), tahan +34%/s (Braided +26), surge
      tiap 2.2–3.8s, tahan surge +58%/s, snap 100% selama 0.25s,
      slip 0% selama 1.2s; LANDING 2s; run 180s 17:00–19:00 + grace
      LAST FISH; Tab/B LOG/SHOP; 1/2 BUY; R restart; preventDefault
      Tab/Space/panah; PRNG mulberry32 ?seed=N; satu canvas DPR.
- [x] Ekonomi: DAY VALUE bruto target 350 tak berkurang,
      CASH = DAY VALUE − SPENT. 6 spesies Mullet 20 / Drum 32 /
      Catfish 40 / Flounder 52 / Amber Jack 68 / Tarpon 96.
      Shop Braided 60, Glow Jig 90. Contoh 8 catch = 408,
      spent 150, cash 258 (dites headless).
- [x] Struktur: main.ts root (copy game/+screenshots/ ke
      MAKEFUN_OUTPUT_DIR||/output + dossier.json via buildDossier caps
      kit), vendor unchanged, game/index.html + style.css +
      src/config|sim|render|main.js script klasik file://,
      screenshots 4× 1600×900, README 3 badge live persis, LICENSE MIT,
      tests/ sim headless.

## Screenshot (real render engine sendiri, ?scene=1..4, chromium headless)

| File | Isi | Ukuran |
|---|---|---|
| screenshots/01-brackish.jpg | SS1 FIGHT 17:56 tarpon mulut di hook Salt Line, senar emas, tension 54% hijau, LOG 160/350 CATCH 04 | 142540 B |
| screenshots/02-brackish.jpg | SS2 LANDING 18:02 tarpon di waterline + splash, catch card +96, LOG #05 256/350 CATCH 05 | 134287 B |
| screenshots/03-brackish.jpg | SS3 BITE 18:32 badge HOOK NOW, SHOP Braided OWNED Glow BUY 90, 308/350 CATCH 06 | 132858 B |
| screenshots/04-brackish.jpg | SS4 19:00 malam bintang, modal WHAT THE DAY WAS WORTH 408 QUOTA MET CATCHES 8 cash 258 | 142005 B |

Semua 1600×900, < 256 KiB (JPEG q82). Diperiksa visual satu per satu +
thumbnail 320px SS1: senar dual-stroke terlihat, mulut tarpon di hook,
teks besar terbaca, ledger monoton naik 160→256→308→408.

## Hasil tes persis

- `node tests/sim.test.js` → 11 checks passed, exit 0
  (ekonomi 408/150/258, progresi 160→256→308→408, shop guard, clock,
  strata/zona, full loop cast→bite→fight→landing, snap/slip resolve,
  bite expiry, modal 19:00 + LAST FISH grace, preset contract,
  determinisme seed).
- `MAKEFUN_OUTPUT_DIR=out-test node main.ts` → exit 0,
  "BRACKISH entry written to out-test (dossier.json 797092 bytes)",
  out-test berisi game/ + screenshots/ (4) + dossier.json;
  dossier text 59421 bytes < cap 163840, 4 images.
- `node --check` semua game/src/*.js + tests → ok.
- Network: grep https?://|fetch|WebSocket di game/ → none.
  Jalan file:// (screenshot diambil dari file://).
- Screenshot render dari file://game/index.html?scene=N via
  chromium_headless_shell, window 1600×900, scale factor 1.

## Duel/glance self-check vs spec

- Screenshot pertama (cover): tarpon besar diagonal di Salt Line,
  senar emas diagonal panjang dari joran melengkung ke mulut ikan,
  matahari tenggelam, ledger 160/350 — cerita terbaca dalam 1 detik
  bahkan di 320px. Kelemahan yang sudah diperbaiki sebelum final:
  Salt Line terlalu solid (ditambah base water + edge line), rod fight
  lurus (bend diperbaiki), badge menimpa ikan (digeser), modal kosong
  bawah (ditambah best catch/gear/verdict), jam log seragam
  (diberi jam per catch), awan terlalu gelap, mangrove terlalu
  beraturan.
- Brief wajib: water ✓, line ✓ (dual-stroke), fish on end ✓
  (mulut di hook SS1/SS3, landing SS2), catch counted ✓
  (card +96, LOG, CATCH counter), log/shop ✓ (SS1/SS2 LOG, SS3 SHOP),
  day worth ✓ (SS4 modal 408).
- Source outline: config/sim/render/main terpisah, komentar menjelaskan
  kontrak angka; sim murni tanpa DOM sehingga bisa dites headless.

## Belum dilakukan (tugas parent)

- Belum submit, belum upload GitHub. out-test/ adalah artefak tes lokal
  (tidak di-commit).
