# Grada — Kế hoạch Triển khai theo Lát cắt dọc (Pha 4)

> **Trạng thái:** ĐÃ CHỐT · **Ngày:** 2026-12-21  
> **Tham chiếu:** `docs/01-product-prd.md` · `docs/02-system-architecture.md` · `docs/DESIGN.md` · `docs/03-ux-flows-wireframes.md` · `AGENTS.md`

---

## 1. Nguyên tắc thực thi & Phân công Architect ↔ Worker
- **Chu trình chuẩn cho Bước 0 và mỗi Lát cắt (Slice):**
  1. **Architect (Antigravity):** Đưa Handoff Brief ngắn (phạm vi, ràng buộc bảo mật, danh sách `TC-xx`).
  2. **Worker (OpenCode):** Cài đặt trọn lát cắt (DB/Prisma → Service/Repository → API `/api/v1` → UI theo `DESIGN.md` đủ 4 trạng thái → Vitest/Playwright) và chạy `typecheck`, `lint`, `test`, `build`.
  3. **Architect (Antigravity):** Review diff, kiểm tra IDOR/rò đáp án/token UI.
  4. **Chủ dự án:** Nghiệm thu theo mã ca `TC-xx` → Architect tạo 1 atomic commit.

---

## 2. Bước 0 — Dựng Nền tảng (Foundation)
**Phạm vi kỹ thuật:**
- Khởi tạo Next.js App Router + TypeScript (`output: "standalone"`), Tailwind CSS với CSS variables & tokens từ `docs/DESIGN.md` (`#FAF7F2`, `#FFFDF9`, `#F2ECE1`, `#1A1918`, `#0F3D3E`, `#B9382C`, bo góc `4px`).
- Nạp font qua `next/font/google` (`Newsreader`, `Be Vietnam Pro`, `JetBrains Mono`) và cài `lucide-react` (không nạp trùng thẻ font, không cấu hình `darkMode`).
- Bộ UI nền tảng: `Button`, `Input`, `Modal`, `Toast`, `FixedTeacherSidebar` (cố định 5 mục + wordmark `Grada` + badge đỏ `Chấm bài`), `StudentHeader`, và 4 trạng thái UI chuẩn (`LoadingSkeleton`, `EmptyState`, `ErrorState`).
- Hạ tầng cục bộ: `docker-compose.dev.yml` (PostgreSQL 16 + Redis 7), `.env.example` (chỉ placeholder), `prisma/schema.prisma` đầy đủ mô hình dữ liệu mục 4 của `02-system-architecture.md` + migration đầu tiên + script seed tài khoản `ADMIN`.
- Xác thực & Bảo mật lõi: Better Auth (Email/Mật khẩu tối thiểu 10 ký tự, Google OAuth chỉ nhận email đã verify, xác minh email & quên/đặt lại mật khẩu qua Resend), chỉ cho đăng ký `STUDENT`/`TEACHER` (server gán role, khóa đổi role sau tạo), helpers `requireUser`/`requireRole`, Redis rate-limit (`grada:`), Zod validation + error envelope chuẩn, Security Headers + CSP, helper `AuditLog`.

**Mã ca nghiệm thu Bước 0:**
- **TC-01:** Đăng ký Email/MK với vai trò Học sinh hoặc Giảng viên → nhận mail xác minh qua Resend (hoặc mock/log trong test), đăng nhập được vào đúng cổng.
- **TC-02:** Đăng nhập Google OAuth → tạo/liên kết đúng tài khoản email đã verify và vào đúng trang vai trò.
- **TC-03:** Quên mật khẩu → gửi link 1 lần qua Resend → đặt lại mật khẩu thành công, link cũ vô hiệu và session cũ bị thu hồi.
- **TC-04:** Gửi payload đăng ký/cập nhật giả mạo `role: "ADMIN"` hoặc đổi role sau tạo → server từ chối/bỏ qua (`400`/`403`).
- **TC-05:** Gửi quá ngưỡng đăng nhập/quên mật khẩu sai liên tiếp → Redis rate-limit trả `429 RATE_LIMITED`; thông báo lỗi đăng nhập không tiết lộ email tồn tại.
- **TC-06:** Kiểm tra `next/font`, bảng màu Editorial Paper, wordmark `Grada`, Security Headers (`X-Content-Type-Options`, `frame-ancestors 'none'`, `Cache-Control: no-store` trên API cá nhân).

---

## 3. Danh sách 7 Lát cắt dọc (Vertical Slices)

### Slice 1 — Lớp học & Tham gia bằng mã/link
- **Phạm vi:** CRUD lớp học (`/api/v1/classes`), sinh/đổi/hủy mã lớp entropy cao, link `/join/[code]`, tham gia lớp (`POST /api/v1/class-joins`) có rate-limit Redis, duyệt/xóa học sinh (`/api/v1/classes/:id/members`), giao diện Dashboard Giảng viên (Màn 2) và Trang Học sinh phần lớp học (Màn 4).
- **TC-07:** Giảng viên tạo lớp mới → sinh mã lớp dạng `GRD-XXXX` và link mời, hiển thị trên Dashboard.
- **TC-08:** Học sinh nhập mã hoặc mở `/join/[code]` (chưa login tự chuyển login rồi quay lại) → vào được lớp.
- **TC-09:** Nhập sai mã lớp quá ngưỡng → bị chặn bởi rate-limit (`429`); mã đã hủy/đổi không vào được nữa.
- **TC-10:** Giảng viên duyệt/xóa học sinh khỏi lớp; học sinh bị xóa mất quyền thấy dữ liệu lớp đó.
- **TC-11 (IDOR):** Giảng viên B và Học sinh A gọi API sửa/xóa hoặc xem danh sách thành viên lớp của Giảng viên A → trả `403`/`404`.

### Slice 2 — Ngân hàng câu hỏi & Upload ảnh an toàn
- **Phạm vi:** CRUD 4 loại câu hỏi (*1 đáp án, nhiều đáp án, đúng/sai, tự luận*), trình soạn Tiptap + sanitize HTML (allowlist) + KaTeX, tìm kiếm/lọc theo chủ đề/độ khó/loại, upload ảnh vào volume riêng kiểm tra **magic bytes** (PNG/JPEG/WebP, giới hạn dung lượng, đổi tên ngẫu nhiên) và endpoint phục vụ ảnh có kiểm tra quyền + `nosniff`, giao diện cột Ngân hàng câu hỏi (Màn 3).
- **TC-12:** Giảng viên tạo đủ 4 loại câu hỏi (có công thức KaTeX) và tìm/lọc chính xác.
- **TC-13:** Upload ảnh PNG/JPEG hợp lệ hiển thị đúng trong câu hỏi; upload file `.exe`/`.svg`/HTML giả đuôi `.png` bị từ chối ở server theo magic bytes.
- **TC-14:** Nội dung chứa `<script>` hoặc `onerror=...` bị sanitize sạch trước khi lưu và khi render.
- **TC-15 (IDOR):** Giảng viên B hoặc Học sinh gọi API đọc/sửa/xóa câu hỏi hoặc tải ảnh câu hỏi thuộc ngân hàng riêng của Giảng viên A → bị chặn (`403`/`404`).
- **TC-16:** Kiểm tra 4 trạng thái UI (`Loading`, `Empty`, `Error`, `Populated`) ở trang Ngân hàng câu hỏi.

### Slice 3 — Soạn đề thi & `ExamRevision` bất biến
- **Phạm vi:** CRUD `Exam`, ghép câu từ ngân hàng hoặc soạn nhanh, gán điểm từng câu, bật/tắt trộn câu hỏi & trộn đáp án, xuất bản `ExamRevision` snapshot bất biến, khóa sửa nội dung đề đã có bài giao/bài nộp + nút *Tạo bản sao*, giao diện cột Soạn đề (Màn 3).
- **TC-17:** Giảng viên ghép câu hỏi vào đề, chỉnh điểm từng câu, thấy tổng điểm cập nhật đúng và lưu nháp được.
- **TC-18:** Xuất bản đề tạo `ExamRevision` v1 bất biến; sửa câu hỏi gốc trong ngân hàng không làm thay đổi nội dung/đáp án của `ExamRevision` v1.
- **TC-19:** Đề đã xuất bản/đã giao bị khóa sửa trực tiếp; bấm *Tạo bản sao* tạo bản nháp mới sửa bình thường.
- **TC-20 (IDOR):** Giảng viên B không thể xem/sửa/xuất bản đề của Giảng viên A.

### Slice 4 — Giao bài (`Assignment`) & Lịch thi Học sinh
- **Phạm vi:** Giao `ExamRevision` cho lớp (`openAt`, `closeAt`, `duration`, `maxAttempts`, `resultVisibility`), kiểm tra giảng viên sở hữu cả lớp lẫn revision, danh sách bài thi của học sinh (`/api/v1/student/assignments`) hiển thị rõ trạng thái (*Đang mở / Sắp mở / Đã nộp*), lượt còn lại trên Trang Học sinh (Màn 4).
- **TC-21:** Giảng viên giao đề hợp lệ cho lớp mình; học sinh trong lớp thấy ngay bài thi với đúng thời lượng, hạn chót, số lượt.
- **TC-22:** Giao bài dùng lớp hoặc đề của giảng viên khác → server chặn (`403`/`404`).
- **TC-23:** Học sinh không thuộc lớp gọi `GET /api/v1/student/assignments` hoặc chi tiết bài giao → không thấy bài của lớp khác.
- **TC-24:** Payload danh sách bài giao trả về cho học sinh tuyệt đối không chứa danh sách câu hỏi/đáp án trước khi bắt đầu làm bài.

### Slice 5 — Phòng thi trực tuyến (OMR, Đồng hồ Server, Autosave & Chấm tự động)
- **Phạm vi:** `POST /api/v1/assignments/:id/attempts` (transaction kiểm tra `openAt`/`closeAt`, membership, `maxAttempts` + unique constraint, tính `deadlineAt = min(startedAt + duration, closeAt)` và `shuffleSeed`), `GET /api/v1/attempts/:id/exam` (DTO thí sinh **tuyệt đối bỏ đáp án đúng/giải thích**), màn Phòng thi giấy kem + Phiếu tô OMR 1–40 (Màn 5), autosave `PUT` khi đổi câu + mỗi 30s + `localStorage` fallback khi offline & tự đồng bộ khi có mạng lại, `POST submit` idempotent (dung sai 5s) + chấm tự động trắc nghiệm trong transaction.
- **TC-25:** Bắt đầu thi nhận đúng câu hỏi/đáp án đã xáo theo `shuffleSeed`; F5 tải lại trang khôi phục đúng lượt đang làm và thứ tự câu/đáp án y hệt.
- **TC-26 (Anti-Leak):** Quét toàn bộ response JSON/HTML khi đang thi — **0 trường** chứa đáp án đúng (`isCorrect`, `correctChoiceIds`, `explanation`).
- **TC-27:** Chỉnh đồng hồ máy tính hoặc gửi request vượt quá `maxAttempts` đồng thời → server vẫn chặn vượt lượt và giữ nguyên `deadlineAt` gốc.
- **TC-28:** Ngắt mạng khi đang chọn đáp án → hiện cảnh báo vàng + lưu `localStorage`; bật mạng lại → tự đồng bộ lên server không mất câu trả lời.
- **TC-29:** Nộp bài quá `deadlineAt + 5s` bị từ chối ghi thêm đáp án (`ATTEMPT_DEADLINE_PASSED`); hết giờ hệ thống tự chốt bài.
- **TC-30:** Bấm Nộp bài 2 lần liên tiếp (double-click/race) → idempotent, chỉ tính 1 lần nộp và trả cùng kết quả.
- **TC-31:** Tự động chấm đúng điểm cho cả 3 loại trắc nghiệm (1 đáp án, nhiều đáp án đúng tuyệt đối, đúng/sai).
- **TC-32 (IDOR):** Học sinh B gọi `GET exam`, `PUT answer` hoặc `POST submit` vào `attemptId` của Học sinh A → trả `403`/`404`.

### Slice 6 — Chấm tự luận bút đỏ, Kết quả & Thống kê/CSV
- **Phạm vi:** Danh sách bài nộp (`/api/v1/assignments/:id/submissions`), giao diện chấm tự luận bút đỏ (Màn 6) + ghi `GradeHistory` & `AuditLog`, màn kết quả học sinh tuân thủ `resultVisibility` (*ngay sau nộp / sau khi đóng bài / ẩn đáp án*), thống kê bài giao (TB, Cao nhất, Thấp nhất, phân bố điểm, tỉ lệ đúng từng câu, danh sách chưa nộp), xuất CSV thoát công thức (`'` trước `= + - @`).
- **TC-33:** Giảng viên chấm điểm + viết lời phê bút đỏ cho câu tự luận → tổng điểm học sinh cập nhật ngay và ghi `GradeHistory`/`AuditLog`.
- **TC-34:** Sửa điểm đã chấm → lưu lịch sử điểm cũ/mới trong `GradeHistory`.
- **TC-35:** Học sinh xem kết quả tuân thủ đúng `resultVisibility` (khi đặt "sau khi đóng bài", trước `closeAt` chỉ thấy trạng thái/điểm theo cấu hình, không thấy đáp án đúng).
- **TC-36:** Thống kê hiển thị chính xác điểm TB/Cao/Thấp, biểu đồ phân bố, tỉ lệ đúng từng câu và danh sách chưa nộp.
- **TC-37 (Security):** Tên học sinh hoặc câu trả lời bắt đầu bằng `=cmd|...`, `+SUM(...)`, `-1+1`, `@SUM(...)` khi xuất CSV đều được tiền tố `'` an toàn.
- **TC-38 (IDOR):** Giảng viên B gọi API chấm bài hoặc xuất CSV bài giao của Giảng viên A → bị chặn (`403`/`404`).

### Slice 7 — Cổng Admin, Kiểm thử Bảo mật/E2E & Sẵn sàng VPS
- **Phạm vi:** Trang `/admin` (khóa/mở khóa tài khoản lạm dụng, xem `AuditLog`), bộ test hồi quy bảo mật OWASP/IDOR đầy đủ, Playwright E2E toàn luồng trên `production build`, thử tải 100 phiên thi đồng thời (p95 < 500 ms, RAM container ≤ 256 MB), `Dockerfile` multi-stage non-root, cấu hình Caddy + `deploy_to_vps.ps1` cho `grada.lethanhkha.id.vn` và kiểm thử backup/restore `grada_db`.
- **TC-39:** Chỉ tài khoản `ADMIN` seed mới vào được `/admin`; khóa tài khoản vi phạm thu hồi session và chặn đăng nhập ngay.
- **TC-40:** Bộ test hồi quy bảo mật (IDOR matrix + rò đáp án + upload + CSV injection + rate-limit) đạt 100% PASS.
- **TC-41:** Playwright E2E chạy trọn luồng Giảng viên → Học sinh thi (kèm ngắt/nối mạng) → Chấm bút đỏ → Xem kết quả trên `production build` (Desktop & Mobile).
- **TC-42:** Thử tải 100 phiên thi đồng thời + autosave: p95 < 500 ms, không mất bài, RAM container ≤ 256 MB.
- **TC-43:** `npm audit --omit=dev` không còn lỗ hổng mức High/Critical.
- **TC-44:** Backup `grada_db` + thư mục upload và khôi phục thử thành công trên DB test.

---

## 4. Thứ tự ưu tiên & Điều kiện duyệt Gate 4
1. **Thứ tự thực thi bắt buộc:** `Bước 0 → Slice 1 → Slice 2 → Slice 3 → Slice 4 → Slice 5 → Slice 6 → Slice 7`.
2. **Điều kiện duyệt Gate 4:** Bạn xác nhận thứ tự ưu tiên trên (hoặc yêu cầu điều chỉnh phạm vi lát cắt). Sau khi duyệt, Asuna sẽ commit `docs/04-implementation-plan.md` và xuất **Handoff Brief cho Bước 0** để OpenCode bắt đầu dựng nền tảng.
