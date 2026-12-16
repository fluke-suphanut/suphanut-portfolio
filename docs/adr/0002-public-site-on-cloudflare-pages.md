---
Status: accepted
Date: 2026-12-16
Decided by: เว็บสาธารณะอยู่บน Cloudflare Pages ตั้งแต่ 2026-11-26 และเจ้าของงานอนุมัติการ deploy ขึ้น suphanut.pages.dev ต่อจากนั้น (เช่น decision `f-merge-deploy` 2026-12-11) แต่ตอนย้ายไม่มีใครจดเหตุผลไว้ technical-writer จึงเขียน ADR นี้ย้อนหลังจากระบบที่ใช้จริง ตามที่เจ้าของงานอนุมัติให้แก้ ADR ให้ตรงของจริง (decision `adr-0001-accept`, 2026-11-27)
Supersedes: ข้อ 2 ของ [ADR 0001](0001-static-export-on-cloudflare-workers-assets.md) เฉพาะที่เสิร์ฟเว็บสาธารณะ
---

# เว็บสาธารณะอยู่บน Cloudflare Pages (project `suphanut`) และหน้า `/` คือแบบ F

ADR 0001 ข้อ 2 เลือก Cloudflare Workers Static Assets แต่เว็บที่ใช้จริงอยู่บน **Cloudflare Pages** project `suphanut` ที่ https://suphanut.pages.dev ADR นี้บันทึกสิ่งที่ใช้อยู่ เพื่อให้คนที่อ่าน repo ไม่ต้องเดาจาก script

## ที่มา

- 2026-11-26: deploy ครั้งแรกขึ้นเป็น Worker ที่ `suphanut-portfolio.<account>.workers.dev` ตาม ADR 0001 แล้วในวันเดียวกันก็ย้ายไป Pages ที่ https://suphanut.pages.dev (บันทึก QA ของทีมวันนั้น ซึ่งไม่อยู่ใน repo)
- ไม่มีบันทึกว่าทำไมถึงย้าย
- 2026-12-11: เจ้าของงานเลือกให้แบบ F เป็นหน้า `/` แทนแบบ D (decision `f2-public-root`)
- 2026-12-16: ที่อยู่ workers.dev เดิมตอบ 404 ✅ ส่วน https://suphanut.pages.dev/ ตอบ 200 ✅ (`curl` 2026-12-16) ยังไม่ได้ตรวจว่า Worker เดิมยังอยู่ในบัญชี Cloudflare หรือไม่

## ตัดสิน

1. **ที่เสิร์ฟเว็บสาธารณะ:** Cloudflare Pages project `suphanut`, branch `main` (production) ที่ https://suphanut.pages.dev
2. **วิธี deploy:** build บนเครื่องด้วย `npm run build:public` แล้ว upload `out-public/` ด้วย `wrangler pages deploy` ต้องรันจากนอกโฟลเดอร์ repo เพราะ `wrangler.jsonc` เป็น config ของ Workers ไม่ใช่ Pages (README หัวข้อ Deployment และ `scripts/release-cv.mjs`) secret ใช้ `CLOUDFLARE_API_TOKEN` จาก environment เท่านั้น
3. **Wrangler config:** `wrangler.jsonc` และ `wrangler.public.jsonc` ใช้สำหรับ preview บนเครื่องเท่านั้น (`npm run preview` ที่ :8787, `npm run preview:public` ที่ :8788) ไม่ใช้ `wrangler deploy` (Workers) กับเว็บจริง
4. **Route ของเว็บสาธารณะ:** `/` คือแบบ F; `/a`, `/b`, `/c` ได้ 404; `/d` และ `/f` → `/` แบบ 301 ผ่านไฟล์ `_redirects` ที่ `build:public` เขียน ✅ (`curl` 2026-12-16: `/` 200, `/a` 404, `/d` 301, `/f` 301)
5. **ยังไม่มีโค้ดฝั่ง server:** ไม่ใช้ Pages Functions (repo ไม่มีโฟลเดอร์ `functions/` ✅ `ls`) ข้อตัดสินเรื่อง static export ใน ADR 0001 ยังใช้ทั้งหมด

## ที่ได้จาก Pages ตอนนี้

| | Workers Static Assets (ADR 0001) | Cloudflare Pages (ใช้อยู่) |
|---|---|---|
| ที่อยู่เว็บ | `suphanut-portfolio.<account>.workers.dev` | `suphanut.pages.dev` |
| ที่อยู่ของแต่ละ deployment | — | `<8 ตัวแรกของ deployment ID>.suphanut.pages.dev` ✅ (`curl` 2026-12-16: `cad090bd` และ `8b9953a2` ตอบ 200) |
| rollback ใน dashboard ทีละ deployment | ✓ | ✓ |
| `_redirects` | ✓ | ✓ |
| ไม่มีโค้ดฝั่ง server | ✓ | ✓ |

ทั้งสองแบบเสิร์ฟไฟล์ static ได้เหมือนกัน ความต่างที่เห็นชัดคือที่อยู่เว็บที่สั้นกว่า และที่อยู่ของแต่ละ deployment ที่ใช้ดูก่อน rollback ได้ ตารางนี้เป็นสิ่งที่เห็นได้ตอนนี้ ไม่ใช่เหตุผลที่บันทึกไว้ตอนย้าย

## Consequences

- **Rollback:** ย้อนเว็บไป production deployment ก่อนหน้าได้จาก dashboard หรือ API ของ Pages ขั้นตอนอยู่ใน README หัวข้อ "Roll back to an earlier deployment" (ยังไม่เคยรันจริง) Cloudflare ลบ deployment ที่เก่ากว่า 30 วัน ยกเว้น 100 ตัวล่าสุดและตัวที่อยู่บน production ตอนนั้น จึงย้อนไปได้เฉพาะ deployment ที่ยังไม่ถูกลบ ([Cloudflare Pages rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/))
- **คำสั่ง deploy ผิดตัวเสี่ยงขึ้นผิดที่:** ถ้ารัน wrangler ในโฟลเดอร์ repo จะอ่าน `wrangler.jsonc` ซึ่งเป็น config ของ Workers ต้องรันจากนอก repo ตาม README
- **comment ใน `wrangler.public.jsonc` ยังบอกที่อยู่ workers.dev:** เป็นไฟล์ config จึงไม่ได้แก้ในรอบเอกสารนี้ ควรแก้ในรอบโค้ดถัดไป
- **ถ้าต้องการโค้ดฝั่ง server ภายหลัง** (Pages Functions หรือย้ายไป `@opennextjs/cloudflare`) ต้องเขียน ADR ใหม่ เพราะขัดกับข้อตัดสินใน ADR 0001 ที่ว่าไม่มี DB credential บน Cloudflare
