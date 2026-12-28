# Grada — Báo cáo Kiểm thử Toàn diện & Nghiệm thu QA (Pha 6)

> **Trạng thái:** ĐÃ TRIỂN KHAI PRODUCTION (`https://grada.lethanhkha.id.vn`) · **Đang hoàn thiện Production Hardening (`TC-41`–`TC-44`)**  
> **Cập nhật:** 2026-12-27 · **Nguồn đối chiếu:** `docs/04-implementation-plan.md` · `docs/06-operations-maintenance.md` · `docs/DESIGN.md`

---

## 1. Tổng hợp Kết quả Kiểm tra Kỹ thuật (trên mã nguồn hiện tại)

| Lệnh / Hạng mục kiểm tra | Kết quả | Chi tiết thực tế |
|---|---|---|
| `npm run typecheck` | **PASS** | `tsc --noEmit` — 0 lỗi kiểu TypeScript |
| `npm run lint` | **PASS** | `eslint .` — 0 lỗi (3 cảnh báo `@next/next/no-img-element` có sẵn) |
| `npm test` (`vitest run`) | **PASS** | **11/11 file test, 47/47 ca kiểm thử đạt** (Foundation, Classes/IDOR, Questions/XSS/MagicBytes, Exams/Revision, Attempt/Anti-Leak/Grading, Grading/CSV/Visibility, Security Matrix, Security P0, Exam Parser, Exam Room & Result, Guest & Unlimited) |
| `npm run build` | **PASS** | `next build` (`output: "standalone"`) — biên dịch thành công |
| `npm audit --omit=dev` (`TC-43`) | **CẢNH BÁO (MAJOR-GATED)** | **11 lỗ hổng** (1 low, 2 moderate, 6 high, 2 critical). Toàn bộ gói chính đã ở bản mới nhất trong nhánh major hiện tại; không dùng `npm audit fix --force`. Đã thêm `.github/dependabot.yml` và step `Security Audit` trong CI (xem mục 2) |
| `REAL_DB_E2E` (PostgreSQL 16 + Redis 7 thật) | **PASS** | `REAL_DB_E2E_PASS` (2026-12-21): trọn luồng lớp → câu hỏi KaTeX → `ExamRevision` → giao bài → phòng thi Anti-leak → submit idempotent → chấm bút đỏ → thống kê → CSV |
| `e2e/grada-smoke.spec.ts` & `e2e/grada-full-flow.spec.ts` (`TC-28`, `TC-41`) | **PASS (14/14)** | Chạy thật trên Docker PostgreSQL 16 + Redis 7 + production build (`localhost:3000`): **12/12 smoke** (`/`, `/login`, `/privacy`, `/terms`, 401 API, Light/Dark `#FAF7F2` ↔ `#161513` trên Desktop & Mobile) và **2/2 full-flow** (mobile `18.8s`, desktop `16.5s` sau khi chạy tách để không chạm Better Auth rate-limit cùng IP) — phủ VN-PDPL, tạo lớp, đề, `isPreview`, Anti-leak `TC-26`, Offline/sync `TC-28`, link thi khách, chấm bút đỏ, thống kê & CSV |
| `scripts/load-test-exam.mjs` (`TC-42`) | **0 LỖI / CẢNH BÁO p95 & RAM** | **100/100 phiên nộp thành công, 0 lỗi (3.60s wall time)** khi bật `TRUST_PROXY=true`. Độ trễ burst 100 req đồng thời cùng lúc: `start` p95 `1784.0ms`, `getExam` p95 `702.6ms`, `autosave` p95 `699.1ms`, `submit` p95 `602.7ms` (vượt ngưỡng `<500ms` ở đỉnh burst local). RAM tiến trình `next start`: `163.2 MB` → `309.5 MB` (cần đo lại trên container standalone VPS có `NODE_OPTIONS=--max-old-space-size=192`) |
| `scripts/verify-backup-restore.sh` (`TC-44`) | **PASS (LOCAL DRILL)** | Dump `grada_db` (`56 KB`) → restore vào DB tạm `grada_db_restore_test` → đếm đủ 7 bảng (`Assignment: 7`, `Attempt: 123`, `AuditLog: 2`, `Class: 6`, `Exam: 6`, `ExamRevision: 6`, `User: 124`) → tự động `DROP DATABASE` sạch sẽ |

---

## 2. Phân tích `npm audit --omit=dev` & Biện pháp Giảm thiểu (`TC-43`)

Toàn bộ các phụ thuộc đều đang ở phiên bản mới nhất của nhánh major hiện tại. Dry-run `npm audit fix` không `--force` lại đề xuất hạ cấp `prisma` `6.19.3 → 6.12.0` (không an toàn) nên đã không áp dụng:

| Mức | Package / Advisory | Bản vá yêu cầu | Giảm thiểu / Lý do giữ nguyên hiện tại |
|---|---|---|---|
| Critical | `vitest` / `tinypool` / `@vitest/mocker` (`GHSA-82fw-gwwq-j7x9`, `GHSA-qxg6-89mg-rqv8`, `GHSA-5gmw-xhrv-c9v3`, `GHSA-85c8-ppgw-ccpr`) | `vitest@5.1.2` | Dev/test tooling, không nằm trong runtime production (`standalone`). Nâng 3 → 5 cần task migration riêng |
| High | `zod@3.25.76` (`GHSA-mrhx-c7xc-m3w5`) | `zod@4.6.7` | Đã rà soát toàn bộ `z.array()` trong `src/` — cả 6 vị trí API input đều có `.max(...)` chặn mảng quá lớn. Nâng `zod@4` cần task riêng |
| High | `prisma@6.19.3` → `@prisma/config`, `deepmerge-ts` (`GHSA-ggr8-5vv4-36mx`), `effect` (`GHSA-7589-6fvf-x4pw`) | `prisma` v7/v8 | CLI/config dev-time, không phải runtime request path |
| High / Moderate | `next@15.5.31` → nested `postcss` (`GHSA-qx2v-qp2m-jg93`, `GHSA-6g55-p6wh-862q`, `GHSA-fxqj-rqcc-2cmp`, `GHSA-r28c-9q8g-f849`) | `next@16.5.3` | Major Next 15 → 16 ngoài phạm vi hiện tại |
| Low | `katex@0.16.47` (`GHSA-238p-pmpm-9mq7`) | `katex@0.19.4` | Major 0.x → 0.19; HTML đầu ra đã được sanitize |

---

## 3. Nghiệm thu Các Tính năng Hậu-MVP Đã Triển khai

| Hạng mục | Trạng thái | Ghi chú kiểm chứng |
|---|---|---|
| Bộ nhận diện **Editorial Seal G** & Trang chủ Landing Page (`/`) | **ĐÃ TRIỂN KHAI** | Đã cập nhật `docs/DESIGN.md`, tài sản thương hiệu `public/brand/*`, smoke test `/` |
| Giao diện **Light/Dark** (`Editorial Paper` ↔ `Warm Night Paper`) | **ĐÃ TRIỂN KHAI** | Mặc định theo thiết bị (`system`), semantic tokens, smoke test toggle `#FAF7F2` ↔ `#161513` |
| **Studio soạn đề 3 chế độ** (`.docx` + ảnh nhúng, đồng bộ 2 chiều) | **ĐÃ TRIỂN KHAI** | `tests/exam-parser.test.ts` (10/10 PASS) |
| **Link thi khách** (`/exam/[shareCode]`) & Không giới hạn lượt làm | **ĐÃ TRIỂN KHAI** | `tests/unit/guest-and-unlimited.test.ts` (2/2 PASS) |
| **Chế độ Thi thử (`isPreview`)** cho giảng viên | **ĐÃ TRIỂN KHAI** | Không ảnh hưởng thống kê lớp; có assertion trong `e2e/grada-full-flow.spec.ts` |
| **Gia cố bảo mật P0** (secret fail-closed, CSRF, rate-limit, CSP) | **PASS** | `tests/unit/security-p0.test.ts` (5/5 PASS) |
| **Tuân thủ VN-PDPL** (`/privacy`, `/terms`, `UserConsent`, tự xóa tài khoản) | **ĐÃ TRIỂN KHAI** | Trang pháp lý + lưu vết đồng ý; smoke test `/privacy`, `/terms` |
| **CI/CD GHCR + `docker-rollout` zero-downtime** | **ĐÃ TRIỂN KHAI** | Đã đồng bộ vào `docs/06-operations-maintenance.md`, thêm `.github/dependabot.yml` |

---

## 4. Trạng thái Mã ca Nghiệm thu (`TC-01`–`TC-44`)

| Nhóm | Mã ca | Trạng thái | Ghi chú kiểm chứng |
|---|---|---|---|
| Nền tảng & Auth | `TC-04`, `TC-05`, `TC-06` | **PASS** | Rate-limit 429, CSRF Origin check, Error envelope, Security Headers, `#FAF7F2` trên production build |
| Nền tảng & Auth | `TC-01`, `TC-02`, `TC-03` | **CHƯA XÁC NHẬN PRODUCTION** | Cần kiểm chứng trực tiếp trên `https://grada.lethanhkha.id.vn` với Google OAuth + Resend API thật |
| Lớp học & Mã mời | `TC-07`, `TC-08`, `TC-09`, `TC-10`, `TC-11` | **PASS** | Đã kiểm chứng unit/IDOR và tích hợp trên PostgreSQL 16 thật (`REAL_DB_E2E_PASS`) |
| Ngân hàng câu hỏi | `TC-12`, `TC-13`, `TC-14`, `TC-15`, `TC-16` | **PASS** | Đã kiểm chứng unit XSS/magic bytes/IDOR và tạo câu hỏi KaTeX/Tự luận trên DB thật |
| Đề thi & Giao bài | `TC-17`, `TC-18`, `TC-19`, `TC-20`, `TC-21`, `TC-22`, `TC-23`, `TC-24` | **PASS** | Đã kiểm chứng xuất bản `ExamRevision` bất biến, khóa sửa đề và giao bài trên DB thật |
| Phòng thi OMR | `TC-25`, `TC-26`, `TC-27`, `TC-29`, `TC-30`, `TC-31`, `TC-32` | **PASS** | Đã kiểm chứng shuffle seed, Anti-leak, deadline + 5s, submit idempotent 2 lần và chấm tự động |
| Phòng thi OMR (Offline) | `TC-28` | **PASS** | Đã kiểm chứng `setOffline(true/false)` + `localStorage` + tự đồng bộ trong `e2e/grada-full-flow.spec.ts` (Desktop & Mobile) |
| Chấm bút đỏ & CSV | `TC-33`, `TC-34`, `TC-35`, `TC-36`, `TC-37`, `TC-38` | **PASS** | Đã kiểm chứng chấm tự luận bút đỏ, `GradeHistory`, thống kê, visibility policy và CSV escaping |
| Admin & Bảo mật | `TC-39`, `TC-40` | **PASS** | Role matrix Admin, lock account, `security-matrix.test.ts`, `security-p0.test.ts` |
| E2E toàn luồng | `TC-41` | **PASS** | 12/12 smoke + 2/2 full-flow (Desktop `16.5s`, Mobile `18.8s`) trên production build + PostgreSQL 16 + Redis 7 thật |
| Tải 100 phiên thi | `TC-42` | **CẢNH BÁO (0 LỖI, p95 > 500ms)** | `100/100` nộp thành công, `0` lỗi (`3.60s`), nhưng burst đồng thời `start` p95 `1784ms`, `getExam` p95 `702.6ms`, `autosave` p95 `699.1ms`, `submit` p95 `602.7ms`; RAM `next start` đỉnh `309.5 MB` (chưa đo trên container standalone VPS `256 MB`) |
| `npm audit --omit=dev` | `TC-43` | **CẢNH BÁO (MAJOR-GATED)** | 11 advisory bị chặn bởi major version; đã thêm Dependabot + CI audit step |
| Backup & Restore | `TC-44` | **PASS (LOCAL DRILL)** | Diễn tập thật với `scripts/verify-backup-restore.sh` trên `grada-dev-postgres`, khôi phục đủ 7 bảng cốt lõi và tự xóa DB tạm |

---

## 5. Việc cần chạy khi bật Docker local / trên VPS để đóng nốt 100%
1. **Local (sau khi bật Docker Desktop):**
   ```powershell
   docker compose -f docker-compose.dev.yml up -d
   npx prisma db push
   npm run build
   # terminal riêng: npm start
   npm run test:e2e
   node scripts/load-test-exam.mjs --url http://127.0.0.1:3000 --share-code <CODE> --concurrency 100
   ```
2. **Trên VPS production:**
   ```bash
   bash scripts/verify-backup-restore.sh --backup-uploads
   docker stats --no-stream app-grada-web
   ```
