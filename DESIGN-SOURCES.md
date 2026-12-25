# V3 design sources

This iteration was developed locally and published with the owner's authorization. The existing GitHub Pages configuration is retained.

- Opening reference: [Honkai Impact 3rd — Graduation Trip, official PV](https://www.bilibili.com/video/BV1Kj411g7Lu/). The opening uses a custom fan-site emblem and a new train environment, not the production studios' logos.
- `images/finality/graduation.webp`: official PV cover, retrieved from the public Bilibili video metadata. Source: https://i1.hdslb.com/bfs/archive/05133458ba400998f8b87532c46f781059c5c8d7.jpg
- `images/finality/kiana.webp`: Herrscher of Finality character render retrieved from [Marisa Impact's character page](https://marisaimpact.com/valk/hofi). Source: https://marisaimpact.com/images/valkfull/kiana_hofi.webp . Character artwork belongs to miHoYo / HoYoverse.
- `images/finality/portrait.webp` and `wallpaper.webp`: retained reference wallpapers from [the Herrscher of Finality wallpaper post](https://www.taptap.cn/moment/365449874247780737). Not required by the current page.
- `images/finality/train.webp`: newly generated environment illustration made using the built-in image generation tool. The generation prompt is saved in `images/finality/train.prompt.txt`.
- Original chibi image, runner atlas, music playlist, fan copy, greeting logic, and local game records are retained.

## Preservation

`v2_final/` contains all 21 source files from the previous website, copied byte-for-byte before this redesign. It includes the earlier `v1/` archive and runs independently via `v2_final/index.html`. The Git database and ignored temporary QA files are not part of the website archive.

## Local preview

Open `index.html` directly, or run `npm run dev` and visit the printed local URL. The opening runs on the first visit in a browser tab; use the header's replay button to see it again. Reduced motion skips the opening by default. The footer motion switch controls decorative effects.

New primary files: `css/finality.css`, `js/experience.js`. Existing `css/style.css` is retained as an original source but the new page uses `finality.css`.

README.zh-CN.md and README.md provide Chinese and English documentation, including the GPT6.1Astra creative assistance credit.
# V4 cinema sources

- `images/cinema/hero-backdrop.webp` (+ `-960.webp`): generated lunar sky backdrop (Nano Banana), saved locally; prompt recorded in `images/cinema/prompts.txt`.
- `images/cinema/01-reburn.webp` .. `08-dacapo.webp`: official *Honkai Impact 3rd* animated short covers retrieved from the official Bilibili account 「崩坏3第一偶像爱酱」 (`mid=27534330`, series `1244138`) and converted to WebP without upscaling. All animated short covers, character art, and related assets belong to **miHoYo / HoYoverse ©**:
  - `01-reburn.webp`: `BV1Tx411V7be` — *Reburn*
  - `02-befall.webp`: `BV1aW411P7UJ` — 女王降临 (*Will of the Herrscher* / *Befall*)
  - `03-nightglow.webp`: `BV1Ut411v74a` — 最后一课 (*Final Lesson* / *Nightglow*)
  - `04-starfall.webp`: `BV1U7411N7vr` — 天穹流星 (*Meteoric Salvation* / *Starfall*)
  - `05-lament.webp`: `BV1UT4y1J7xN` — 罪人挽歌 (*Lament of the Fallen* / *崩壊世界の歌姫*)
  - `06-rubia.webp`: `BV1jN411o7zS` — 渡尘 (*Shattered Samsara* / *Rubia*)
  - `07-moonhalo.webp`: `BV1b44y1q7Cb` — 薪炎永燃 (*Everlasting Flames* / *Moon Halo*)
  - `08-dacapo.webp`: `BV1Kj411g7Lu` — 毕业旅行 (*Graduation Trip* / *Da Capo*)
- `v3_finality/` preserves the complete V3 site (index, styles, scripts, images, tests, docs) on disk, though archive links were removed from the main page footer as requested. Its footer V2 link was changed to `../v2_final/index.html` so it works from the subfolder.
- New primary files: `css/cinema.css` and `js/cinema.js` (including ODYSSEY screening deck, clickable official short links, Konami-ABAB game gate, per-cut light leaks, 2.5D pointer drift, scroll-spy header, music mood tint, and credits pause toggle). `js/site.js` displays the centered Kiana blessing popup (`images/kiana.webp` + `琪亚娜祝你天天开心哦～`). `js/experience.js` gained the studio-card phase, a `kiana:motion` event, and the `kiana-v4-arrived` session key. `scripts/serve.cjs` added `.png` and `.txt` MIME types.
