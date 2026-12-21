# Grada — Nền tảng luyện tập & thi trực tuyến (PRD + Design)

> Trạng thái: **ĐÃ CHỐT (PRD hoàn chỉnh)** · Ngày: 2026-12-21 · Loại: dự án học tập
> Phạm vi giai đoạn này: chỉ hoàn thiện tài liệu PRD; chưa lập kế hoạch triển khai, chưa viết code.
> Quy ước: mục **[Quyết định của Asuna]** là lựa chọn của tác giả tài liệu, người dùng đã chốt bản này và có thể chỉnh sau.

## 1. Mục đích & bối cảnh
Xây website luyện và thi trực tuyến **tương đương chức năng của Azota.vn** (không sao chép logo, tên, giao diện pixel-by-pixel, nội dung). Đây là dự án học tập, tải mục tiêu ~**100 người dùng**, chạy trên VPS sẵn có. **Bảo mật đầy đủ là yêu cầu cốt lõi**, không phải việc làm sau.

## 2. Mục tiêu / Không mục tiêu / Phản mục tiêu
**Mục tiêu (MVP)**
- Giảng viên: tạo đề (trắc nghiệm, tự luận, trộn đề, ngân hàng câu hỏi), giao bài, quản lý lớp, chấm bài, xem thống kê.
- Học sinh: vào lớp bằng mã hoặc link, làm bài trên web, xem điểm và đáp án.
- Phòng thi: đồng hồ đếm giờ, tự động chấm trắc nghiệm.
- Bảo mật theo mục 8, kiểm chứng bằng test.

**Không mục tiêu**: giám sát thi (camera, chuyển tab), app mobile, thanh toán/gói dịch vụ, livestream/lớp học video, nhập đề từ Word/PDF, chấm tự luận bằng AI, đa ngôn ngữ, tải >100 người dùng.

**Phản mục tiêu (coi là thất bại dù chạy được)**: đáp án đúng lộ xuống trình duyệt khi đang thi; học sinh xem/sửa được dữ liệu người khác; điểm do client quyết định; mất bài đang làm khi mất mạng ngắn.

## 3. Người dùng & vai trò
| Vai trò | Cách có tài khoản | Quyền chính |
|---|---|---|
| Học sinh | Tự đăng ký (email + mật khẩu hoặc Google), chọn vai trò khi đăng ký | Vào lớp, làm bài được giao, xem kết quả |
| Giảng viên | **Tự đăng ký** (email + mật khẩu hoặc Google), chọn vai trò giảng viên khi đăng ký (người dùng quyết định) | Toàn quyền trên lớp/đề/bài giao của chính mình |
| Quản trị viên | Tạo bằng lệnh seed lúc cài | Khóa/xóa tài khoản lạm dụng, xem nhật ký kiểm toán |

## 4. Luồng chính
1. **Giảng viên**: đăng nhập → tạo lớp (sinh mã lớp + link mời, có thể đổi/hủy) → soạn câu hỏi vào ngân hàng → tạo đề từ ngân hàng hoặc soạn mới → giao bài cho lớp (thời gian mở/đóng, thời lượng, số lần làm, trộn đề, chính sách xem đáp án) → theo dõi bài nộp → chấm tự luận → xem thống kê.
2. **Học sinh**: đăng ký/đăng nhập → nhập mã hoặc mở link lớp (bắt buộc đăng nhập) → thấy bài được giao → bắt đầu làm (đồng hồ đếm ngược) → tự lưu → nộp (hoặc hết giờ tự nộp) → xem điểm; đáp án theo chính sách đã đặt.
3. **Chấm bài**: trắc nghiệm chấm tự động ngay khi nộp; tự luận chờ giảng viên chấm; tổng điểm cập nhật khi chấm xong.

## 5. Yêu cầu chức năng
**5.1 Lớp học**: CRUD lớp; mã lớp ngẫu nhiên đủ dài, hủy/đổi được, có thể đặt hạn; duyệt thành viên (tùy chọn bật); xóa học sinh khỏi lớp.
**5.2 Ngân hàng câu hỏi**: loại *một đáp án đúng*, *nhiều đáp án đúng*, *đúng/sai*, *tự luận*; nội dung có định dạng cơ bản, công thức (KaTeX) và ảnh; gắn thẻ/chủ đề/độ khó; tìm kiếm, lọc; chỉ chủ sở hữu thấy.
**5.3 Đề thi**: ghép câu hỏi từ ngân hàng hoặc soạn mới; điểm từng câu; xáo thứ tự câu và đáp án (xáo **theo từng lượt làm**, lưu seed để tái hiện đúng khi xem lại/khôi phục); sao chép đề; đề đã có bài nộp thì **khóa sửa nội dung** (chỉ sửa bản sao) để điểm không đổi ngầm.
**5.4 Giao bài**: chọn lớp, mở/đóng, thời lượng, số lần làm tối đa, chính sách hiển thị (xem ngay sau nộp / sau khi đóng bài / không hiện), hạn nộp muộn (mặc định không cho).
**5.5 Làm bài (phòng thi)**
- Hạn chót của lượt làm = `min(startedAt + duration, closeAt)` do **server** tính; đồng hồ trên client chỉ để hiển thị, đồng bộ lại với server định kỳ.
- Tự lưu câu trả lời (khi đổi câu + mỗi ~30 giây); mất mạng thì giữ bản cục bộ và gửi lại khi có mạng; mở lại bài thì khôi phục đúng lượt đang làm.
- Nộp bài idempotent (bấm nhiều lần chỉ tính một lần); quá hạn chót cộng dung sai nhỏ (**5 giây** **[Quyết định của Asuna]**) thì từ chối phần trả lời đến muộn.
- Trong lúc làm, API **không bao giờ** trả về đáp án đúng/giải thích.
**5.6 Chấm điểm**: tự động cho trắc nghiệm (nhiều đáp án: mặc định đúng tuyệt đối mới được điểm **[Quyết định của Asuna]**); tự luận giảng viên chấm kèm nhận xét; chấm lại/điều chỉnh điểm có ghi lịch sử.
**5.7 Kết quả**: học sinh xem điểm, bài làm, đáp án đúng, giải thích theo chính sách; giảng viên xem toàn bộ.
**5.8 Thống kê**: điểm trung bình/cao/thấp, phân bố điểm, tỉ lệ đúng từng câu, danh sách chưa nộp, xuất CSV điểm (chống CSV injection: tiền tố ký tự `'` cho ô bắt đầu bằng `= + - @`).

## 6. Yêu cầu phi chức năng
- **Tải**: ~100 tài khoản, tối đa ~100 người thi đồng thời; tự lưu ≈ 3–4 request/giây ở đỉnh; mục tiêu p95 < 500 ms cho thao tác làm bài.
- **Tài nguyên (ràng buộc cứng)**: VPS 1 vCPU, 1 GB RAM (trống ~370 MB), ổ trống ~5 GB; container app giới hạn ~256 MB.
- **Sẵn sàng**: không yêu cầu HA; có sao lưu hằng ngày và đã thử khôi phục.
- **Trình duyệt**: bản mới của Chrome/Edge/Firefox/Safari; giao diện dùng được trên điện thoại (responsive), không làm app riêng.
- **Truy cập**: bàn phím, độ tương phản đạt WCAG AA ở màn làm bài.

## 7. Cách xây dựng (Approaches)
| | A. Next.js + Supabase | **B. Next.js + Postgres/Redis trên VPS** (đã chọn) | C. Laravel/Django |
|---|---|---|---|
| Đánh đổi | Nhanh nhưng người dùng đã **loại** Supabase | Tận dụng hạ tầng sẵn có, dùng thư viện cho phần nhạy cảm | Đơn giản nhưng không khớp chuẩn triển khai hiện có (Oruva chạy Next.js) |

Lý do chọn B: người dùng có VPS và đã có mẫu triển khai (Docker Compose + Caddy + Postgres/Redis dùng chung); Next.js ở dự án Oruva chỉ dùng ~39 MB RAM.

**Ngăn xếp [Quyết định của Asuna]** (ưu tiên thư viện, hạn chế tự viết):
| Phần | Chọn | Ghi chú |
|---|---|---|
| Framework | Next.js (App Router) + TypeScript, build `standalone` | Một ứng dụng cho cả giao diện và API |
| Xác thực/phiên | **Better Auth**: email+mật khẩu, **đăng nhập Google (OAuth)**, xác minh email, **quên/đặt lại mật khẩu**; cookie phiên HttpOnly, băm mật khẩu, chống brute-force có sẵn | Phương án thay thế: Auth.js. Không tự viết băm mật khẩu/phiên/token |
| CSDL | PostgreSQL 16 dùng chung, **database riêng `grada_db` + role riêng quyền tối thiểu** | Truy cập qua **Prisma** (truy vấn tham số hóa, migration) |
| Kiểm tra dữ liệu | **Zod** ở mọi đầu vào server | |
| Gửi email | **Resend** (như Oruva: khóa API và địa chỉ gửi qua biến môi trường), làm hàm gửi mail cho Better Auth; cần xác minh domain gửi trên Resend | |
| Giới hạn tốc độ | Redis dùng chung (key tiền tố `grada:`) qua thư viện rate-limit | Đăng nhập, đăng ký, vào lớp, nộp bài |
| Soạn nội dung | Tiptap (trình soạn), KaTeX (công thức), **sanitize-html/DOMPurify** khi lưu và khi hiển thị | |
| UI | Tailwind CSS + shadcn/ui, biểu đồ Recharts | |
| Kiểm thử | Vitest (đơn vị), Playwright (E2E luồng thi + kiểm thử phân quyền) | |
| Hạ tầng | Docker Compose service `grada-web` trong `/opt/apps`, Caddy cấp HTTPS, tên miền con **`grada.lethanhkha.id.vn`** | Cần tạo DNS ở Cloudflare |
| Triển khai | Mở rộng `deploy_to_vps.ps1` thêm service `grada-web` | |

**Rủi ro triển khai**: build Next.js trên VPS 1 GB dễ tràn RAM. Phương án: build tuần tự từng service (theo ghi chú vận hành), tăng swap tạm, hoặc build image ở máy Windows rồi tải lên. Builder chọn phương án đầu tiên chạy ổn.

## 8. Bảo mật (yêu cầu bắt buộc)
**8.1 Xác thực & phiên**: dùng Better Auth; mật khẩu tối thiểu 10 ký tự, kiểm tra mật khẩu yếu/phổ biến; cookie `HttpOnly; Secure; SameSite=Lax`; hết hạn phiên + đăng xuất mọi thiết bị; khóa tạm khi thử sai nhiều lần; thông báo lỗi không tiết lộ email có tồn tại hay không; đổi mật khẩu thu hồi phiên cũ. Đặt lại mật khẩu và xác minh email qua **Resend** ngay trong MVP: liên kết dùng một lần, hết hạn ngắn (~1 giờ), lưu dạng băm, dùng xong thu hồi phiên cũ; giới hạn số lần yêu cầu theo IP/email. **Đăng nhập Google**: chỉ chấp nhận email Google đã xác minh; trùng email với tài khoản mật khẩu thì chỉ liên kết khi email đã xác minh (chống chiếm tài khoản); client secret trong `.env`; redirect URI đúng domain Grada. Vai trò do server gán và không cho client đổi sau khi tạo.
**8.2 Phân quyền (chống IDOR)**: kiểm tra quyền **ở tầng truy cập dữ liệu** (mỗi truy vấn đều ràng buộc `userId`/thành viên lớp), không chỉ ẩn nút trên giao diện. Ma trận quyền được viết thành test tự động: học sinh A không đọc/sửa được lớp, bài nộp, câu hỏi của B; học sinh không gọi được API của giảng viên.
**8.3 Toàn vẹn kỳ thi**: đáp án đúng chỉ tồn tại ở server; DTO tách riêng "đề cho thí sinh" và "đề đầy đủ"; điểm chỉ do server tính; đồng hồ/hạn chót do server quyết; mỗi lượt làm có id không đoán được; ràng buộc duy nhất ngăn vượt số lần làm; nộp bài trong giao dịch CSDL.
**8.4 Bảo vệ ứng dụng web**: CSRF (kiểm tra `Origin` + SameSite, thư viện auth hỗ trợ); header bảo mật (CSP chặt, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`); làm sạch HTML của nội dung người dùng (chống XSS); truy vấn tham số hóa qua Prisma (chống SQL injection); giới hạn kích thước body.
**8.5 Tệp tải lên (ảnh câu hỏi)**: chỉ cho PNG/JPEG/WebP, kiểm tra magic bytes, giới hạn dung lượng, đổi tên ngẫu nhiên, lưu ngoài thư mục web, phục vụ với `Content-Disposition`/`nosniff`, không chạy được.
**8.6 Chống lạm dụng**: rate limit theo IP và theo tài khoản; mã lớp đủ entropy và giới hạn thử; giới hạn số lớp/đề/câu hỏi theo giảng viên.
**8.7 Hạ tầng**: chỉ mở cổng 22/80/443 (UFW sẵn); app chỉ đi qua Caddy (HTTPS, TLS tự động); Postgres/Redis chỉ trong mạng Docker `web_net`; role DB riêng không phải superuser; container chạy user không phải root, filesystem chỉ đọc nếu được; bí mật nằm trong `.env` (`chmod 600`) trên VPS, **không** commit; kiểm tra phụ thuộc (`npm audit`, Dependabot).
**8.8 Dữ liệu & riêng tư**: chỉ thu thập email, tên hiển thị; nhật ký kiểm toán cho hành động nhạy cảm (đăng nhập, đổi quyền, sửa điểm, xóa); log không ghi mật khẩu/token; sao lưu `grada_db` hằng ngày vào quy trình backup hiện có và **thử khôi phục** trước khi ra mắt; chính sách xóa tài khoản theo yêu cầu.
**8.9 Kiểm chứng**: danh sách kiểm tra OWASP Top 10 + ASVS mức 1; test phân quyền, test rò đáp án (quét mọi response trong phiên thi), test hạn chót/nộp trùng; quét phụ thuộc trước mỗi lần triển khai.

## 9. Mô hình dữ liệu (mức khái niệm)
`User`(vai trò) · `Class` · `ClassMember` · `Question`(loại, nội dung, thẻ, chủ sở hữu) · `Choice`(đúng/sai) · `Exam` · `ExamQuestion`(thứ tự, điểm) · `Assignment`(lớp, đề, mở/đóng, thời lượng, số lần, chính sách) · `Attempt`(thí sinh, bắt đầu, hạn chót, trạng thái, seed trộn) · `Answer`(lượt, câu, nội dung) · `Grade`(câu, điểm, người chấm, nhận xét) · `AuditLog`. Phần xác thực do Better Auth quản lý bảng riêng.
## 10. Phạm vi & ngoài phạm vi
Phạm vi: toàn bộ mục 5–8. Chưa chia giai đoạn triển khai; kế hoạch thực hiện sẽ lập riêng khi người dùng yêu cầu. Ngoài MVP: nhập đề từ Word, ngân hàng đề dùng chung, thông báo.


## 11. Tiêu chí hoàn thành MVP
- Hai tài khoản giảng viên/học sinh chạy trọn luồng mục 4 trên domain thật qua HTTPS.
- Test phân quyền và test không rò đáp án đều qua; không có lỗ hổng mức cao khi `npm audit`.
- Thử tải 100 phiên thi đồng thời: p95 < 500 ms, RAM container < 256 MB, không mất bài.
- Backup `grada_db` khôi phục thành công.

## 12. Để lại cho người xây
Chọn bố cục giao diện chi tiết, tên bảng/cột cụ thể, cách đồng bộ đồng hồ, thư viện rate-limit cụ thể, phương án build trên VPS, định dạng xuất CSV, nội dung trang chủ.

## 13. Câu hỏi còn mở (cần người dùng)
Đã chốt: (1) tên miền `grada.lethanhkha.id.vn`; (2) giảng viên tự đăng ký; (3) đăng nhập Google + đặt lại mật khẩu qua Resend trong MVP.
Khi triển khai cần bạn cung cấp: Google OAuth client (ID/secret, redirect URI) và khóa Resend + domain gửi mail đã xác minh cho Grada.
