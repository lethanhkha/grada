# Quy tắc Dự án Grada — Tối ưu Token & Phân vai Architect ↔ Worker

## 1. Phân vai bắt buộc
- **Antigravity (Architect — chỉ suy nghĩ, thiết kế, review, chốt):**
  - Chịu trách nhiệm: phân tích yêu cầu, kiến trúc/bảo mật, chốt `docs/`, soạn **Handoff Brief** ngắn gọn giao cho OpenCode, review diff/IDOR/bảo mật, xác nhận Gate và thực hiện `git commit`.
  - **Cấm** tự viết boilerplate, CRUD lặp lại, component UI dài, file migration hay bộ test dài mà OpenCode làm được.
- **OpenCode (Worker — Copilot Pro / Google AI Studio / OpenRouter):**
  - Chịu trách nhiệm: thực thi code từng lát cắt theo `docs/04-implementation-plan.md`, bám sát `docs/02-system-architecture.md` và `docs/DESIGN.md`.
  - Tự chạy `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` trước khi bàn giao và báo cáo ngắn theo mẫu 5 mục trong `T:\Projects\00-quy-trinh-vibe-code.md`.

## 2. Quy tắc siết Token cho Antigravity
1. Đọc file theo dải dòng (`StartLine`/`EndLine`) hoặc tìm bằng `Select-String`; không đọc lại toàn bộ `docs/` khi đã có trong ngữ cảnh.
2. Không dán nguyên file hoặc diff dài vào câu trả lời; chỉ nêu đường dẫn `file://` và tóm tắt thay đổi.
3. Khi giao việc cho OpenCode: xuất **Handoff Prompt ngắn, tự đủ ngữ cảnh** (file cần đọc, phạm vi lát cắt, danh sách `TC-xx`, lệnh verify). Nếu chạy `opencode-cli.exe run` quá 60s không có output, dừng ngay và đưa Handoff Prompt để chủ dự án chạy trực tiếp trên OpenCode Desktop — không tự quay lại code thay hàng trăm dòng trừ khi được yêu cầu rõ.

## 3. Bất biến bắt buộc cho cả 2 Agent
- **Stack & Hạ tầng:** Next.js App Router + TypeScript (`standalone`), Better Auth (Email/MK + Google OAuth + Resend), PostgreSQL 16 + Prisma, Zod, Redis (`grada:`), Tailwind + shadcn/ui, Vitest + Playwright; VPS 1 vCPU / 1 GB RAM (container ≤ 256 MB).
- **Bảo mật:** Không bao giờ trả đáp án đúng/giải thích xuống client trong phòng thi; phân quyền bắt buộc ở service/repository (`ownerId`/membership); deadline & điểm số do server tính; không commit `.env*`; tuyệt đối không gửi secret/credentials vào model miễn phí.
- **UI Editorial Paper & Warm Night Paper (`docs/DESIGN.md`):** Nền Light `#FAF7F2`/`#FFFDF9`/`#F2ECE1`, Dark `#161513`/`#1E1C1A`/`#262320` qua semantic CSS tokens (`paper-*`, `ink-*`, `accent-*`, `status-*`, `on-accent`), mặc định theo thiết bị (`system`); font `Newsreader` (heading/wordmark) + `Be Vietnam Pro` (UI/đề thi) + `JetBrains Mono` (chỉ số liệu `tabular-nums`); bo góc `4px`; Lucide icons; 1 Sidebar Giảng viên cố định 5 mục; cấm ảnh base64 trong HTML, cấm nạp trùng font.
- **Git:** Chỉ commit sau khi chủ dự án duyệt mốc; commit message theo Conventional Commits tiếng Việt, không ghi chữ "Gate" hay "đã duyệt".
