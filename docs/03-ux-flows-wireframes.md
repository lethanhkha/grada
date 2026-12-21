# Grada — Kiến trúc thông tin, Luồng người dùng & Wireframes

> **Trạng thái:** ĐÃ CHỐT · **Ngày:** 2026-12-21  
> **Tham chiếu:** `docs/01-product-prd.md` · `docs/02-system-architecture.md` · `docs/DESIGN.md`  
> **Stitch Project ID:** `12252322791524437074` (`Grada Editorial Paper`)

---

## 1. Kiến trúc thông tin (Information Architecture)

### 1.1 Phân hệ Chung (Public / Auth)
- `/login` — Đăng nhập (Email + Mật khẩu hoặc Google OAuth).
- `/register` — Đăng ký (Chọn vai trò `Học sinh` hoặc `Giảng viên`; Email + Mật khẩu hoặc Google).
- `/forgot-password` & `/reset-password` — Đặt lại mật khẩu qua email (Resend).
- `/verify-email` — Xác minh email sau khi đăng ký.
- `/join/[code]` — Link mời vào lớp (nếu chưa đăng nhập, chuyển hướng sang `/login` rồi quay lại tự động).

### 1.2 Cổng Giảng viên (`/teacher/*` — dùng chung 1 component Sidebar cố định)
- `/teacher` — **Tổng quan**: 4 chỉ số học vụ, bảng lớp học, bài giao gần đây.
- `/teacher/classes` & `/teacher/classes/[id]` — Quản lý lớp, mã mời/link, duyệt hoặc xóa sinh viên.
- `/teacher/questions` — Ngân hàng câu hỏi (tạo/sửa, tìm kiếm, lọc theo chủ đề/độ khó/loại, tải ảnh).
- `/teacher/exams` & `/teacher/exams/[id]` — Soạn đề thi, chỉnh điểm từng câu, bật trộn câu/đáp án, xuất bản `ExamRevision` hoặc nhân bản đề.
- `/teacher/assignments/[id]` — Giao bài, theo dõi bài nộp, **Chấm tự luận bút đỏ**, **Thống kê & Xuất CSV**.

### 1.3 Cổng Học sinh (`/student/*`)
- `/student` — **Lớp học & Bài tập**: Thanh nhập mã lớp, bìa hồ sơ lớp đã tham gia, bảng bài thi được giao (Đang mở / Sắp mở / Đã nộp).
- `/student/exam/[attemptId]` — **Phòng thi trực tuyến**: Giao diện giấy thi tối giản + phiếu tô OMR (không sidebar).
- `/student/results/[attemptId]` — **Kết quả & Đáp án**: Điểm số, bài làm, lời phê bút đỏ và đáp án/giải thích (tùy chính sách hiển thị).

### 1.4 Cổng Quản trị (`/admin/*`)
- `/admin` — Danh sách tài khoản (khóa/mở khóa tài khoản vi phạm) và Nhật ký kiểm toán (`AuditLog`).

---

## 2. Luồng người dùng chính (Mermaid)

### 2.1 Luồng Xác thực & Tham gia lớp
```mermaid
flowchart TD
  A[Truy cập Grada hoặc Link mời lớp] --> B{Đã đăng nhập?}
  B -->|Chưa| C[Màn Đăng nhập / Đăng ký]
  C -->|Email + Mật khẩu| D[Better Auth xác thực]
  C -->|Google OAuth| E[Google xác thực email đã verify]
  C -->|Quên mật khẩu| F[Gửi link 1 lần qua Resend -> Đặt lại MK]
  D --> G{Đã xác minh email?}
  G -->|Chưa| H[Nhắc xác minh qua Resend]
  G -->|Rồi| I[Điều hướng theo vai trò]
  E --> I
  B -->|Rồi| I
  I -->|Giảng viên| J[Dashboard Giảng viên]
  I -->|Học sinh| K{Có mã/link lớp?}
  K -->|Có| L[Kiểm tra mã + rate limit -> Tham gia lớp]
  K -->|Không| M[Trang Học sinh]
  L --> M
```

### 2.2 Luồng Giảng viên: Tạo đề → Giao bài → Chấm bút đỏ & Thống kê
```mermaid
flowchart LR
  T1[Tạo lớp & lấy mã/link] --> T2[Soạn Ngân hàng câu hỏi]
  T2 --> T3[Ghép đề + chỉnh điểm + bật trộn đề]
  T3 --> T4[Xuất bản ExamRevision bất biến]
  T4 --> T5[Giao bài: chọn lớp, thời lượng, hạn, chính sách xem đáp án]
  T5 --> T6[Theo dõi bài nộp]
  T6 -->|Có câu tự luận| T7[Chấm tự luận bút đỏ + lời phê]
  T6 -->|Chỉ trắc nghiệm| T8[Hệ thống đã chấm tự động]
  T7 --> T8
  T8 --> T9[Xem phân bố điểm, tỉ lệ đúng từng câu & Xuất CSV]
```

### 2.3 Luồng Học sinh: Phòng thi trực tuyến (Autosave & Phiếu OMR)
```mermaid
flowchart TD
  S1[Bấm Bắt đầu làm bài] --> S2[Server tạo Attempt + tính deadlineAt + seed trộn đề]
  S2 --> S3[Vào Phòng thi giấy kem: nhận đề không chứa đáp án]
  S3 --> S4[Làm bài & tô ô OMR / gõ tự luận]
  S4 -->|Đổi câu hoặc mỗi 30s| S5{Có mạng?}
  S5 -->|Có| S6[PUT autosave lên server -> Hiện Đã lưu lúc HH:MM]
  S5 -->|Mất mạng| S7[Lưu tạm localStorage -> Hiện cảnh báo vàng]
  S7 -->|Có mạng lại| S6
  S4 -->|Bấm Nộp bài hoặc hết giờ| S8[POST submit idempotent]
  S8 --> S9[Server kiểm tra deadline + 5s dung sai, chấm trắc nghiệm]
  S9 --> S10[Màn Kết quả theo chính sách hiển thị]
```

---

## 3. Wireframes mức text & Ánh xạ 6 màn hình Stitch (`12252322791524437074`)

### Màn 1: Đăng nhập & Đăng ký (Stitch ID: `2c6bfc4c6f474bebb1e190efbbb0f016`)
```text
+----------------------------------+----------------------------------+
|  ■ Grada                         |  [Tab: Đăng nhập | Đăng ký]      |
|  ──────────────────────────────  |  [ Nút: Tiếp tục với Google ]    |
|  Không gian thi cử chỉn chu      |  ──────── Hoặc dùng email ────── |
|  như trang giấy thật             |  Email:    [___________________] |
|  • Soạn & trộn đề nhanh chóng    |  Mật khẩu: [___________________] |
|  • Phòng thi OMR tập trung       |  (Nếu Đăng ký: [Học sinh|Giảng viên])
|  • Chấm tự luận bút đỏ           |  [Quên mật khẩu?]  [ Đăng nhập ] |
+----------------------------------+----------------------------------+
```
- **Tương tác & A11y:** Điều hướng Tab đầy đủ, Enter để submit, lỗi đăng nhập trả thông báo chung (*"Email hoặc mật khẩu không đúng"*).

### Màn 2: Dashboard Giảng viên (Stitch ID: `90bca6fb68df4439bb29cc4a16a13ca4`)
```text
+-------------+-------------------------------------------------------+
| ■ Grada     | Tổng quan học vụ                        [+ Tạo lớp học]|
| Giảng viên  | 4 Lớp mở | 7 Cần chấm | 16 Đề thi | 94 Sinh viên       |
| ─────────── | ───────────────────────────────────────────────────── |
| * Tổng quan | Danh sách Lớp học                                     |
|   Lớp học   | Vật lý đại cương 1 - K64   | 32 SV | GRD-4082 [] | Xem|
|   Ngân hàng | Kinh tế vi mô - K64        | 28 SV | GRD-6194 [] | Xem|
|   Đề thi    | Lập trình hướng đối tượng  | 22 SV | GRD-9315 [] | Xem|
|   Chấm bài 7|                                                       |
| ─────────── | Bài giao gần đây                                      |
| TS. Đ.Q.Tuấn| Kiểm tra giữa kỳ — Vật lý ĐC 1 | Hạn: 20/05 | 28/32   |
+-------------+-------------------------------------------------------+
```

### Màn 3: Ngân hàng câu hỏi & Soạn đề (Stitch ID: `c87fee51c76a469f93aaf955cbce970f`)
- **Bố cục 3 cột:** Sidebar cố định (y hệt Màn 2) | Ngân hàng câu hỏi (tìm kiếm, lọc Chủ đề/Độ khó/Loại, checkbox chọn câu) | Tờ đề thi đang soạn (tiêu đề Newsreader, chỉnh điểm từng câu, công tắc *Trộn câu hỏi* & *Trộn đáp án*, tổng điểm, *Lưu nháp* / *Xuất bản đề*).
- **Quy tắc nghiệp vụ:** Đề đã giao có bài nộp sẽ khóa sửa nội dung trực tiếp, hiển thị nút *Tạo bản sao để chỉnh sửa*.

### Màn 4: Trang Học sinh (Stitch ID: `84805d3ff48c46419776e5a08fc4a8ef`)
- **Bố cục:** Header gọn (`■ Grada`, `Lớp học của tôi`, `Lịch sử làm bài`, `Võ Thanh Hằng`) → Thanh nhập mã lớp (`GRD-4082` + *Tham gia lớp*) → 3 thẻ bìa hồ sơ lớp học (viền đỉnh 2px `#0F3D3E`) → Bảng Bài thi được giao rõ thời lượng, hạn chót, lượt làm, trạng thái, nút *Bắt đầu làm bài* / *Xem kết quả*.

### Màn 5: Phòng thi trực tuyến (Stitch ID: `1b471275094741b5ba74c12b78046a79`)
```text
+---------------------------------------------------------------------+
| ■ Grada · Kiểm tra giữa kỳ — Vật lý ĐC 1  Đã lưu 10:15 [42:18] [Nộp]|
+-----------------------------------------+---------------------------+
| Câu 12 / 40                 (0.25 điểm) | Phiếu tô trắc nghiệm (OMR)|
| ─────────────────────────────────────── | Đã tô 18/40 |═══|───────| |
| Một con lắc đơn có chiều dài l = 1 m... | [Tô][Xem][Đánh dấu][Trống]|
|  ( ) A. 1,0 s                           | [ 1][ 2][ 3][ 4][ 5]      |
|  (*) B. 2,0 s        [viền #0F3D3E]     | [ 6][ 7][ 8][ 9][10] ...  |
|  ( ) C. 3,14 s                          | [11][12][13]...    [40]   |
|  ( ) D. 4,0 s                           |                           |
| [Đánh dấu xem lại]   [< Câu trước][Sau>]|                           |
+-----------------------------------------+---------------------------+
```
- **Phím tắt:** `←` / `→` chuyển câu (khi không focus ô gõ tự luận); phím `1–4` chọn nhanh A–D; mở modal xác nhận trước khi nộp bài.

### Màn 6: Chấm tự luận bút đỏ & Thống kê (Stitch ID: `54cb6102d05f4191b408cb681d64e0e3`)
- **Bố cục:** Sidebar cố định (y hệt Màn 2, mục `Chấm bài` active) → Tab *Chấm bài tự luận* / *Thống kê & Xuất điểm* + nút *Xuất CSV* → 4 chỉ số thống kê + biểu đồ cột màu `#0F3D3E` → Giao diện chấm 2 cột: trái là tờ giấy thi `#FFFDF9` có kẻ lề dọc đỏ nhạt chứa bài làm của `Võ Thanh Hằng`; phải là khung chấm bút đỏ `#B9382C` (`1.75 / 2.00`, ô lời phê nền `#FDF0EE`, nút *Lưu điểm & Bài tiếp theo*).

---

## 4. Ma trận 4 trạng thái UI bắt buộc

| Màn hình | Loading | Empty | Error | Populated |
|---|---|---|---|---|
| **Dashboard Giảng viên** | Skeleton nền `#F2ECE1` | *"Chưa có lớp học nào"* + nút `+ Tạo lớp học` | *"Không tải được dữ liệu lớp"* + nút `Thử lại` | 4 chỉ số + bảng lớp + bài giao |
| **Ngân hàng câu hỏi** | Skeleton thẻ câu hỏi + bộ lọc | *"Chưa có câu hỏi phù hợp"* + `+ Thêm câu hỏi` | Lỗi tải hoặc lỗi upload ảnh quá dung lượng/sai định dạng | Câu hỏi KaTeX + tờ soạn đề |
| **Trang Học sinh** | Skeleton bìa lớp + bảng | *"Chưa tham gia lớp nào"* — gợi ý nhập mã lớp | Mã lớp sai/hết hạn hoặc lỗi mạng | 3 bìa hồ sơ lớp + bảng bài thi |
| **Phòng thi OMR** | Skeleton tờ đề + lưới OMR | Không xảy ra (đề xuất bản ≥ 1 câu) | Mất mạng → cảnh báo vàng + lưu localStorage; quá hạn → khóa | Giấy thi, đồng hồ, phiếu OMR 1–40 |
| **Chấm bút đỏ & Thống kê** | Skeleton biểu đồ + tờ giấy | *"Chưa có bài nộp"* hoặc *"Đã chấm hết tự luận"* | Lỗi lưu điểm (giữ nguyên điểm/lời phê đang gõ + thử lại) | Thống kê + tờ bài làm + khung bút đỏ |

---

## 5. Responsive & Accessibility (WCAG AA)
- **Độ tương phản:** `#1A1918` và `#57534E` trên `#FFFDF9`/`#FAF7F2` đạt chuẩn WCAG AA (> 4.5:1); chữ trắng trên `#0F3D3E` và `#B9382C` đạt > 7:1.
- **Điều hướng bàn phím:** Mọi nút, tab, radio card, ô phiếu OMR đều có `focus-visible` ring `2px #0F3D3E`.
- **Mobile (`< 768px`):** Không tràn ngang; trong phòng thi giữ header sticky với đồng hồ + nút mở drawer Phiếu OMR.
