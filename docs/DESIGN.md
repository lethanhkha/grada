# Design System: Grada Editorial Paper (Giấy thi học thuật)

> **Trạng thái:** ĐÃ CHỐT · **Ngày:** 2026-12-21  
> **Stitch Project ID:** `12252322791524437074` (`projects/12252322791524437074`)  
> **Design System Asset ID:** `assets/7200225426748013718`  
> **Nguồn chân lý:** Tài liệu này khóa cứng toàn bộ quy chuẩn thị giác, bảng màu 60–30–10, hệ font, component dùng chung và các lỗi kỹ thuật cần tránh trước khi code ở Pha 5.

### Bộ 6 màn hình mới trên Google Stitch (`DESKTOP`)
| # | Tên màn hình trên Stitch | Screen ID | Vai trò chính |
|---|---|---|---|
| 1 | `Grada - Đăng nhập & Đăng ký (Editorial Paper)` | `2c6bfc4c6f474bebb1e190efbbb0f016` | Trang bìa đề thi + Form đăng nhập/đăng ký, Google OAuth |
| 2 | `Grada - Dashboard Giảng viên (Editorial Paper)` | `90bca6fb68df4439bb29cc4a16a13ca4` | Tổng quan học vụ, chỉ số lớn, quản lý lớp & bài giao |
| 3 | `Grada - Ngân hàng câu hỏi & Soạn đề (Editorial Paper)` | `c87fee51c76a469f93aaf955cbce970f` | Lọc câu hỏi, công thức toán, ghép đề & cấu hình trộn |
| 4 | `Grada - Trang Học sinh (Lớp học & Bài tập)` | `84805d3ff48c46419776e5a08fc4a8ef` | Nhập mã tham gia lớp, bìa hồ sơ lớp & bảng bài thi |
| 5 | `Grada - Phòng thi trực tuyến (Editorial Paper)` | `1b471275094741b5ba74c12b78046a79` | Giấy thi tập trung, đồng hồ monospace & phiếu tô OMR 1–40 |
| 6 | `Grada - Chấm bài tự luận & Thống kê kết quả (Editorial Paper)` | `54cb6102d05f4191b408cb681d64e0e3` | Thống kê điểm + giao diện chấm tự luận bút đỏ trên giấy thi |

---

## 1. Visual Theme & Atmosphere — Giấy thi học thuật (Editorial Paper)
Grada được thiết kế như **một tập giấy thi và sổ chấm bài học thuật chỉn chu**, thay thế hoàn toàn kiểu "Cobalt + Slate" đại trà. Nền kem ấm kết hợp chữ mực than, tiêu đề có chân trang trọng và các đường kẻ mảnh 1px giúp học sinh làm bài 45–90 phút không bị chói mắt, đồng thời tạo cảm giác tin cậy, trí thức và có cá tính thương hiệu riêng biệt.

---

## 2. Color Palette & Roles (Quy tắc 60–30–10)
**Cấm tuyệt đối** màu xanh dương Tailwind mặc định (`#1D4ED8`), dải màu lạnh `slate-*`, hoặc gradient tím-xanh.

### 60% — Nền giấy kem ấm (Warm Paper Surfaces)
- **Warm Cream Canvas (`#FAF7F2`)**: Nền tổng thể toàn ứng dụng (`bg-paper-canvas`).
- **Exam Sheet Ivory (`#FFFDF9`)**: Nền tờ giấy bài làm, thẻ nội dung chính, bảng dữ liệu (`bg-paper-sheet`).
- **Warm Stone (`#F2ECE1`)**: Nền sidebar giảng viên, ô chưa tô trên phiếu OMR, tiêu đề bảng (`bg-paper-stone`).

### 30% — Mực than & Đường kẻ mảnh (Charcoal Ink & Hairlines)
- **Charcoal Ink (`#1A1918`)**: Chữ tiêu đề, nội dung câu hỏi, số liệu chính (`text-ink-primary`).
- **Graphite Ink (`#57534E`)**: Nhãn phụ, tên môn học, mô tả (`text-ink-secondary`).
- **Faded Graphite (`#8C857B`)**: Placeholder, text vô hiệu hóa (`text-ink-muted`).
- **Paper Rule (`#E4DDD0`)**: Đường kẻ mảnh `1px` kiểu giấy kẻ ngang phân tách bảng, thẻ, sidebar (`border-paper-rule`).
- **Pressed Edge (`#CFC6B6`)**: Viền hover hoặc viền nhấn nhẹ (`border-paper-strong`).

### 10% — Màu nhấn & Mực chấm thi (Accents & Semantic Ink)
- **Classic Ink Teal (`#0F3D3E`)**: Màu nhấn chính duy nhất cho nút hành động chính, mục sidebar active, phương án đang chọn (`#E6F0EF` tint), biểu đồ cột. Hover: `#0A2B2C`.
- **Red-Pen Grading Ink (`#B9382C`) / Tint (`#FDF0EE`)**: Dấu ấn đặc trưng của Grada — dùng cho **chấm tự luận bút đỏ**, nhận xét của giảng viên trên tờ bài làm, đường kẻ lề đỏ nhạt của giấy thi, badge số bài cần chấm, và cảnh báo đồng hồ dưới 5 phút.
- **Forest Save (`#2D6A4F`) / Tint (`#E8F3EC`)**: Trạng thái *Đã lưu*, *Đang mở*, *Đạt*.
- **Amber Bookmark (`#B45309`) / Tint (`#FEF3C7`)**: Trạng thái *Đánh dấu xem lại* trên phiếu OMR và *Sắp đóng hạn*.

---

## 3. Typography Rules (Chấm dứt body monospace & trộn 3 họ font)
- **Heading & Brand Wordmark (`Newsreader`)**: Font có chân học thuật, dùng cho wordmark `Grada`, tiêu đề trang (`26px–28px`, weight `600–700`, tracking `-0.02em`), tiêu đề đề thi (`20px`) và số KPI lớn.
- **Toàn bộ UI & Văn bản đề thi (`Be Vietnam Pro`)**: Hiển thị dấu tiếng Việt sắc nét và cân đối. Dùng cho mọi nút, nhãn, bảng, mô tả và nội dung câu hỏi (`16px`, line-height `1.65`, độ rộng tối đa `72ch` để đọc đề không mỏi mắt).
- **Số liệu (`JetBrains Mono` + `tabular-nums`)**: **CHỈ** dùng cho đồng hồ đếm ngược (`42:18`), mã lớp (`GRD-4082`), điểm số (`8.75`), sĩ số (`28/32`) và số thứ tự ô OMR (`1–40`). **Tuyệt đối không dùng monospace cho đoạn văn bản.**
- **Công thức toán học**: Render bằng KaTeX đồng bộ cỡ chữ `16px` với `Be Vietnam Pro`.

---

## 4. Brand Identity & Fixed Navigation (Khóa nhất quán 100%)
- **Logo `Editorial Seal G` (`GradaLogoMark`):** Con dấu vuông bo `4px` màu mực xanh ngọc (`#0F3D3E`, Dark `#2A8A88`), bên trong là monogram chữ `G` hình học học thuật màu `#FFFDF9` kèm chấm mực bút đỏ (`#B9382C`) tại đầu nét ngang — tượng trưng cho *Grada* và dấu ấn *chấm bài bút đỏ*. Dùng đồng nhất cho `GradaWordmark`, `public/favicon.svg` và `public/apple-touch-icon.png`.
- **Wordmark Grada:** `<GradaLogoMark size="md" />` kết hợp chữ `Grada` bằng font `Newsreader` đậm màu `#1A1918` và phụ đề tùy chọn (`Giảng viên`, `Học sinh`). Tuyệt đối KHÔNG dùng icon mũ cử nhân `school`.
- **Tài sản hình ảnh thương hiệu (`public/brand/`):** Minh họa phong cách Editorial Risograph / Academic Ink (bảng màu `#FAF7F2`, `#0F3D3E`, `#1A1918`, `#B9382C`), lưu file tĩnh `.webp` (hoặc `.png` cho OG):
  - `hero-editorial-desk.webp` (Hero Landing Page `/`)
  - `auth-cover-editorial.webp` (Bìa tập đề trang Đăng nhập / Đăng ký)
  - `empty-classes.webp` (`EmptyState` danh sách lớp học)
  - `empty-exams.webp` (`EmptyState` đề thi / bài tập)
  - `og-image.png` (`1200×630` OpenGraph / Twitter card)
- **Trang chủ công khai (Landing Page — Persuade Mode):** Khách chưa đăng nhập vào `/` xem Landing Page giới thiệu sản phẩm (Hero bất đối xứng, khối tương tác thử OMR & chấm bút đỏ, quy trình 3 chặng, vai trò Giảng viên/Học sinh); người đã đăng nhập vẫn tự động chuyển hướng vào dashboard theo vai trò.
- **Bộ icon duy nhất:** Chỉ dùng **Lucide Icons** (`strokeWidth={1.75}`), không dùng Material Symbols Outlined.
- **Sidebar Giảng viên (1 component dùng chung cho mọi trang `/teacher/*`):**
  - Rộng cố định `240px`, nền `#F2ECE1`, viền phải `1px #E4DDD0`.
  - Đầu sidebar: Wordmark `Grada` + phụ đề `Giảng viên`.
  - Đúng **5 mục theo thứ tự cố định** (không đổi tên, không đổi icon giữa các trang):
    1. `Tổng quan` (`LayoutDashboard`)
    2. `Lớp học` (`BookOpen`)
    3. `Ngân hàng câu hỏi` (`FolderKanban`)
    4. `Đề thi` (`FileText`)
    5. `Chấm bài` (`PenLine`) — luôn kèm badge số bài chờ chấm màu `#B9382C` chữ trắng (chỉ ẩn khi bằng `0`).
  - Chân sidebar: Avatar chữ viết tắt + tên giảng viên.

---

## 5. Geometry, Spacing & Signature Components
- **Bo góc sắc cạnh (`4px` / `ROUND_FOUR`)**: Dùng `rounded` (`4px`) cho thẻ, nút, input, ô OMR. Cấm lạm dụng `rounded-xl`.
- **Phân cấp không gian:** Dùng đường kẻ mảnh `1px #E4DDD0`, đường kẻ đỉnh nhấn `2px #0F3D3E` cho bìa hồ sơ lớp học, và khoảng trắng rộng rãi thay cho `shadow-sm` đại trà.
- **Phiếu tô trắc nghiệm (OMR Navigator) trong Phòng thi:**
  - Thanh tiến độ dạng **thước đo mảnh** có vạch chia (`Đã tô 18/40 câu`).
  - Lưới 5×8 ô số (`38px × 38px`, bo `4px`, `JetBrains Mono tabular-nums`):
    - *Chưa tô*: `#F2ECE1`, chữ `#57534E`.
    - *Đã tô*: `#0F3D3E`, chữ `#FFFDF9`.
    - *Xem lại*: `#FEF3C7`, viền `1px #B45309`, chữ `#B45309`.
    - *Đang xem*: viền `2px solid #1A1918` nổi bật.
- **Chấm tự luận "Bút đỏ trên giấy thi":**
  - Cột trái: Tờ giấy bài làm `#FFFDF9` có **đường kẻ lề dọc mảnh màu đỏ nhạt** bên trái mô phỏng giấy thi thật.
  - Cột phải: Khung chấm điểm nhấn bằng mực bút đỏ `#B9382C` (ô nhập điểm cỡ lớn màu đỏ `1.75 / 2.00`, ô lời phê nền `#FDF0EE`).

---

## 6. Quy tắc 4 Trạng thái UI & Danh sách CẤM kỹ thuật (Pha 5)
- Mọi màn hình phải cài đủ 4 trạng thái: `Loading` (skeleton nền `#F2ECE1`), `Empty` (trống có CTA), `Error` (rõ cách khắc phục + nút Thử lại), `Populated` (dữ liệu môn học thật).
- **Cấm về thẩm mỹ:** Gradient tím-xanh, glassmorphism, emoji làm icon, bo góc `rounded-xl`, dùng tên mẫu LLM lặp lại (Nguyễn Minh Anh, Trần Gia Bảo, Lê Hoàng Nam), Lorem ipsum.
- **Cấm về kỹ thuật (rút từ audit HTML Stitch):**
  1. Không nhúng ảnh base64 nặng trực tiếp vào HTML — mọi ảnh phải lưu thành file riêng (`.webp`/`.png`) và tải qua route kiểm tra quyền.
  2. Không nạp trùng thẻ `<link>` font; dùng `@fontsource` self-hosted cho `Newsreader`, `Be Vietnam Pro` và `JetBrains Mono`.
  3. Hỗ trợ 2 chế độ **Editorial Paper (Light)** và **Warm Night Paper (Dark)** (`#161513` / `#1E1C1A` / `#262320`, mặc định theo thiết bị `system`) thông qua class `html.dark` và CSS variables trong `globals.css`.
  4. Không hardcode màu ngoài biến CSS / Tailwind theme tokens.
