# Grada — Báo cáo Kiểm thử Toàn diện & Nghiệm thu QA (Pha 6)

> **Trạng thái:** ĐÃ HOÀN TẤT PHA 6 (Chờ duyệt Gate 5 trước khi sang Pha 7 Triển khai VPS)  
> **Ngày:** 2026-12-21 · **Nguồn đối chiếu:** `docs/04-implementation-plan.md` · `docs/DESIGN.md`

---

## 1. Tổng hợp Kết quả Kiểm tra Kỹ thuật (trên mã nguồn cuối cùng)

| Lệnh kiểm tra | Kết quả | Chi tiết thực tế |
|---|---|---|
| `npm run typecheck` | **PASS** | `tsc --noEmit` — 0 lỗi kiểu TypeScript |
| `npm run lint` | **PASS** | `eslint .` — 0 cảnh báo/lỗi |
| `npm test` (`vitest run`) | **PASS** | **7/7 file test, 21/21 ca kiểm thử đạt** (Foundation, Classes/IDOR, Questions/XSS/MagicBytes, Exams/Revision, Attempt/Anti-Leak/Grading, Grading/CSV/Visibility, Security Matrix) |
| `npm run build` | **PASS** | `next build` (`output: "standalone"`) — biên dịch thành công 24 trang/route |
| `REAL_DB_E2E` (PostgreSQL 16 + Redis 7 thật) | **PASS** | `REAL_DB_E2E_PASS`: chạy trọn luồng từ Tạo lớp → Tham gia bằng mã → Tạo câu hỏi (Trắc nghiệm KaTeX + Tự luận) → Xuất bản `ExamRevision` bất biến → Giao bài → Bắt đầu thi (`StudentExamDTO` 0 rò đáp án) → Lưu bài → Submit idempotent 2 lần + chấm tự động → Chấm bút đỏ + `GradeHistory`/`AuditLog` → Thống kê → Xuất CSV chống injection |
| `npx playwright test` | **PASS** | **4/4 ca trên bản production** (`msedge` Desktop `1280×800` & Mobile `390×844`): `#FAF7F2` Editorial Paper, 0 console error, 0 tràn ngang, Security Headers (`nosniff`, `DENY`), chặn 401 khi chưa auth |
| `npm audit --omit=dev` | **CẢNH BÁO** | Ghi nhận 11 lỗ hổng (1 low, 2 moderate, 6 high, 2 critical — gồm `zod < 4.6.6` DoS collections và `tinypool` dev/transitive). Không dùng `--force` để tránh breaking change; cần cân nhắc nâng cấp trước release VPS nếu cần |

---

## 2. Rà soát Bảo mật & Tuân thủ Editorial Paper
- **Chống rò đáp án trong phòng thi:** `attemptService.getStudentExamDto` chỉ select `id, content` của `RevisionChoice`, tuyệt đối không trả `isCorrect` hay `explanation` (đã xác minh bằng `tests/unit/attempt.test.ts`).
- **Chống IDOR & Leo thang đặc quyền:** Kiểm tra `ownerId`/membership ở tầng service/repository; Better Auth hook khóa đăng ký chỉ nhận `STUDENT`/`TEACHER` và chặn sửa `role`/`isLocked`; tài khoản bị khóa bị từ chối ngay cả khi còn session (`tests/unit/security-matrix.test.ts`).
- **Toàn vẹn kỳ thi:** `deadlineAt = min(startedAt + duration, closeAt)` tính trên server; dung sai nộp bài `+5s`; `submitAttempt` idempotent trong transaction.
- **Phòng chống XSS, Upload độc hại & CSV Injection:** `sanitize-html` allowlist (`tests/unit/questions.test.ts`), kiểm tra magic bytes PNG/JPEG/WebP, và tiền tố `'` cho ô CSV bắt đầu bằng `= + - @` (`tests/unit/grading.test.ts`).
- **Tuân thủ `docs/DESIGN.md`:** Nền `#FAF7F2` / `#FFFDF9` / `#F2ECE1`, nhấn `#0F3D3E`, bút đỏ `#B9382C`, `next/font/google` (`Newsreader`, `Be Vietnam Pro`, `JetBrains Mono`), Lucide icons, 1 `FixedTeacherSidebar` duy nhất, không `darkMode`, không base64 trong HTML.

---

## 3. Trạng thái Mã ca Nghiệm thu (`TC-01`–`TC-44`)

| Nhóm | Mã ca | Trạng thái | Ghi chú kiểm chứng |
|---|---|---|---|
| Nền tảng & Auth | `TC-04`, `TC-05`, `TC-06` | **PASS** | Rate-limit 429, CSRF Origin check, Error envelope, Security Headers, `#FAF7F2` trên production build |
| Nền tảng & Auth | `TC-01`, `TC-02`, `TC-03` | **CHƯA KIỂM TRA** | Cần PostgreSQL `grada_db` chạy thật + Google OAuth credentials + Resend API key ở Pha 7 |
| Lớp học & Mã mời | `TC-07`, `TC-08`, `TC-09`, `TC-10`, `TC-11` | **PASS** | Đã kiểm chứng cả unit/IDOR và tích hợp trên PostgreSQL 16 thật (`REAL_DB_E2E_PASS`) |
| Ngân hàng câu hỏi | `TC-12`, `TC-13`, `TC-14`, `TC-15`, `TC-16` | **PASS** | Đã kiểm chứng unit XSS/magic bytes/IDOR và tạo câu hỏi KaTeX/Tự luận trên DB thật |
| Đề thi & Giao bài | `TC-17`, `TC-18`, `TC-19`, `TC-20`, `TC-21`, `TC-22`, `TC-23`, `TC-24` | **PASS** | Đã kiểm chứng xuất bản `ExamRevision` bất biến, khóa sửa đề và giao bài trên DB thật |
| Phòng thi OMR | `TC-25`, `TC-26`, `TC-27`, `TC-29`, `TC-30`, `TC-31`, `TC-32` | **PASS** | Đã kiểm chứng shuffle seed, Anti-leak, deadline + 5s, submit idempotent 2 lần và chấm tự động trên DB thật |
| Chấm bút đỏ & CSV | `TC-33`, `TC-34`, `TC-35`, `TC-36`, `TC-37`, `TC-38` | **PASS** | Đã kiểm chứng chấm tự luận bút đỏ, `GradeHistory`, thống kê, visibility policy và CSV escaping trên DB thật |
| Admin, Tải & VPS | `TC-39`, `TC-40`, `TC-41` (smoke) | **PASS** | Role matrix Admin, lock account, Playwright production smoke |
| Admin, Tải & VPS | `TC-42`, `TC-43`, `TC-44` | **CHƯA KIỂM TRA** | Đo tải 100 phiên thi, xử lý `npm audit` và thử backup/restore `grada_db` thực hiện ở Pha 7 trên VPS |

---

## 4. Điều kiện chuyển sang Pha 7 (Triển khai VPS)
1. Khởi tạo `grada_db` + role `grada` trên PostgreSQL VPS (hoặc Docker dev local), chạy `prisma migrate deploy` & `prisma db push` + `npm run db:seed`.
2. Cung cấp `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY` và cấu hình DNS `grada.lethanhkha.id.vn` trên Cloudflare.
3. Chạy E2E toàn luồng có DB thật, đo tải 100 phiên thi (RAM container ≤ 256 MB) và thử khôi phục backup trước khi mở chính thức.
