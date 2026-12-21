# Grada — Nền tảng luyện tập & thi trực tuyến

Nền tảng luyện tập và tổ chức kiểm tra trực tuyến theo phong cách **Giấy thi học thuật (Editorial Paper)**, hỗ trợ trọn luồng cho **Giảng viên**, **Học sinh** và **Quản trị viên**.

## Tính năng chính
- **Xác thực (Better Auth):** Đăng ký/đăng nhập Email & Mật khẩu (tối thiểu 10 ký tự), Google OAuth, xác minh email & đặt lại mật khẩu qua Resend.
- **Giảng viên:** Quản lý lớp học (mã mời/link `/join/[code]`, duyệt/xóa sinh viên), ngân hàng câu hỏi 4 loại (*1 đáp án, nhiều đáp án, đúng/sai, tự luận*) kèm KaTeX và tải ảnh kiểm tra magic bytes, soạn đề & xuất bản `ExamRevision` bất biến, giao bài, **chấm tự luận bút đỏ** kèm lịch sử điểm, thống kê phân bố điểm và xuất CSV chống formula injection.
- **Học sinh:** Tham gia lớp bằng mã hoặc link, xem lịch thi, làm bài trong **Phòng thi OMR** tối giản (đồng hồ server, autosave 30s + khi đổi câu + lưu tạm `localStorage` khi mất mạng), tự động chấm trắc nghiệm, xem kết quả theo chính sách hiển thị.
- **Quản trị viên (`/admin`):** Khóa/mở khóa tài khoản (thu hồi session ngay) và xem `AuditLog`.

## Công nghệ sử dụng
- **Framework:** Next.js 15 (App Router, `output: "standalone"`) + TypeScript
- **Cơ sở dữ liệu & Cache:** PostgreSQL 16 + Prisma ORM, Redis 7 (`grada:` rate-limit)
- **Xác thực & Email:** Better Auth + Resend + Google OAuth
- **UI:** Tailwind CSS v4, `Newsreader` + `Be Vietnam Pro` + `JetBrains Mono` (`tabular-nums`), Lucide Icons, KaTeX, Recharts
- **Kiểm thử:** Vitest (unit/security), Playwright (E2E/Visual QA)

## Chạy cục bộ (Local Development)

```powershell
# 1. Cài đặt phụ thuộc
npm install

# 2. Tạo file .env từ mẫu (hoặc chỉnh DATABASE_URL, BETTER_AUTH_SECRET)
Copy-Item .env.example .env

# 3. Bật PostgreSQL & Redis bằng Docker Compose
docker compose -f docker-compose.dev.yml up -d

# 4. Đồng bộ schema & seed tài khoản Admin
npx prisma db push
npm run db:seed

# 5. Chạy server dev tại http://localhost:3000
npm run dev
```

Tài khoản Admin mặc định trong `.env.example`: `admin@grada.local` / `ChangeMeAdmin123!`.

## Các lệnh kiểm tra chất lượng

```powershell
npm run typecheck   # Kiểm tra kiểu TypeScript
npm run lint        # ESLint
npm test            # Vitest (unit & security matrix)
npm run build       # Build production (standalone)
npx playwright test # E2E & Visual QA (Desktop & Mobile)
```

## Triển khai Production (VPS)

1. Tạo database `grada_db` và role `grada` quyền tối thiểu trong `infra-postgres`.
2. Sao chép `.env.production.example` thành `/opt/apps/grada-web/.env` (`chmod 600`) và điền giá trị thật (`DATABASE_URL`, `REDIS_URL`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`).
3. Thêm service `grada-web` vào `/opt/apps/docker-compose.yml` (mạng `web_net`, mount volume `/app/storage/uploads`, giới hạn RAM `256m`) và cấu hình reverse proxy HTTPS `grada.lethanhkha.id.vn` trong Caddy.
4. Build Docker image bằng `Dockerfile` có sẵn (multi-stage, non-root `nextjs`), chạy `prisma migrate deploy` (sau khi backup) và `npm run db:seed` lần đầu.

## Tài liệu dự án
- [PRD Sản phẩm](docs/01-product-prd.md)
- [Kiến trúc Hệ thống](docs/02-system-architecture.md)
- [Hệ thống Thiết kế Editorial Paper](docs/DESIGN.md)
- [Luồng UX & Wireframes](docs/03-ux-flows-wireframes.md)
- [Kế hoạch Triển khai](docs/04-implementation-plan.md)
- [Báo cáo QA & Nghiệm thu](docs/05-qa-release-checklist.md)
