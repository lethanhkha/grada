# Grada — Kiến trúc hệ thống

> Trạng thái: **ĐÃ DUYỆT GATE 2**  
> Ngày: 2026-12-21  
> Nguồn yêu cầu: `docs/superpowers/specs/2026-12-21-grada-exam-platform-design.md`  
> Phạm vi: thiết kế kiến trúc trước khi làm UX chi tiết hoặc viết mã ứng dụng.

## 1. Mục tiêu và nguyên tắc

- Phục vụ MVP khoảng 100 tài khoản, tối đa khoảng 100 thí sinh đồng thời trên VPS 1 vCPU / 1 GB RAM; container ứng dụng giới hạn 256 MB.
- Giữ nguyên stack đã chốt trong PRD: Next.js App Router + TypeScript, Better Auth, PostgreSQL 16 + Prisma, Zod, Redis rate limit, Resend, Tailwind/shadcn/ui, Vitest và Playwright.
- Một ứng dụng Next.js phục vụ UI và API; không tách microservice ở quy mô này.
- Mọi quyết định nhạy cảm (quyền truy cập, hạn chót, đáp án, điểm) nằm ở server và tầng nghiệp vụ/truy cập dữ liệu.
- Mọi truy vấn dữ liệu nhiều người dùng đều phải giới hạn theo chủ sở hữu, thành viên lớp hoặc thí sinh hiện tại; không dựa vào việc ẩn nút trên UI.
- Bài thi đã được giao phải giữ nguyên nội dung và cách tính điểm cho các lượt làm đã bắt đầu.

## 2. Kiến trúc tổng thể

```mermaid
flowchart LR
  B[Trình duyệt] -->|HTTPS| C[Caddy]
  C -->|web_net| W[grada-web<br/>Next.js standalone]
  W -->|Prisma, role grada riêng| P[(PostgreSQL 16<br/>grada_db)]
  W -->|rate limit, prefix grada:| R[(Redis dùng chung)]
  W -->|HTTPS API| E[Resend]
  B -->|OAuth redirect| G[Google OAuth]
  G -->|callback qua HTTPS| C
  W -->|private volume| U[(Question image uploads)]
  P --> BK[Quy trình backup hiện có]
  U --> BK
```

### Các thành phần và ranh giới

- **Caddy:** điểm vào duy nhất từ Internet, cấp HTTPS và reverse proxy tới `grada-web`. Không công khai cổng PostgreSQL/Redis.
- **grada-web:** chạy Next.js standalone trong container không phải root. UI, API và nghiệp vụ cùng một ứng dụng; các route chỉ điều phối, không tự chứa quy tắc truy vấn/phân quyền phức tạp.
- **PostgreSQL:** database `grada_db` và role `grada` riêng, quyền tối thiểu cần cho ứng dụng, không phải superuser. Kết nối chỉ trong Docker `web_net`.
- **Redis:** chỉ dùng cho rate limit ở giai đoạn MVP; mọi key dùng tiền tố `grada:`. Không dùng Redis làm nguồn chân lý cho lượt thi/câu trả lời.
- **Question uploads:** lưu trên volume riêng ngoài thư mục public của ứng dụng. Chỉ phục vụ qua handler có kiểm tra quyền; không tạo URL công khai đoán được.
- **Dịch vụ ngoài:** Better Auth tích hợp Google OAuth; Resend gửi xác minh email và đặt lại mật khẩu. Secret chỉ nằm trong biến môi trường production.

## 3. Cấu trúc ứng dụng đề xuất

```text
src/
  app/                      # App Router: pages, layouts, route handlers
    (auth)/
    (teacher)/
    (student)/
    (admin)/
    api/v1/
  components/               # UI dùng lại; không chứa quyền nghiệp vụ
  features/                  # UI theo miền: classes, questions, exams, attempts...
  server/
    auth/                    # Better Auth config và session helpers
    access/                  # yêu cầu principal, ownership/membership policies
    services/                # nghiệp vụ và transaction theo use case
    repositories/            # truy vấn Prisma có điều kiện quyền truy cập
    schemas/                 # Zod schemas đầu vào/đầu ra
    mail/                    # adapter Resend
    rate-limit/              # adapter Redis
    storage/                 # lưu và đọc ảnh ngoài web root
    audit/                   # ghi nhật ký sự kiện nhạy cảm
  lib/                       # tiện ích không chứa secret
prisma/
  schema.prisma
  migrations/
tests/
  unit/
  integration/
e2e/
```

Quy tắc phụ thuộc: `route handler → service → repository/Prisma`. Service nhận principal đã xác thực; repository bắt buộc nhận điều kiện user/class/attempt phù hợp. Không trả Prisma model trực tiếp ra trình duyệt; luôn ánh xạ sang DTO theo vai trò và trạng thái nghiệp vụ.

## 4. Mô hình dữ liệu đề xuất

Tên dưới đây là tên khái niệm; tên bảng/cột cụ thể sẽ được chốt khi tạo schema. Bảng phiên/xác thực do Better Auth quản lý, có thể liên kết với `User` ứng dụng qua adapter Prisma.

| Nhóm | Thực thể và ràng buộc chính |
|---|---|
| Danh tính | `User` (role `STUDENT`, `TEACHER`, `ADMIN`; role do server gán), bảng `Account`, `Session`, `Verification` của Better Auth. Email duy nhất. Admin tạo qua seed riêng. |
| Lớp | `Class` (owner/teacher, tên, join code đã băm hoặc tra cứu an toàn, hạn dùng/trạng thái); `ClassMember` (classId, userId, trạng thái, thời điểm tham gia); unique `(classId,userId)`. Mã lớp có entropy cao, có thể đổi/hủy; thử mã bị rate limit. |
| Ngân hàng câu hỏi | `Question` (ownerId, type, nội dung đã sanitize, metadata/tag/difficulty, trạng thái); `Choice` (questionId, nội dung, thứ tự, cờ đúng chỉ đọc ở server); index theo owner/type/tag. Mọi truy vấn giới hạn ownerId. |
| Đề và phiên bản | `Exam` (ownerId, tên, bản nháp); `ExamRevision` (examId, revisionNumber, nội dung đã chốt, trạng thái bất biến); `RevisionQuestion` và `RevisionChoice` giữ snapshot nội dung, thứ tự, điểm và đáp án đúng. Unique `(examId, revisionNumber)` và thứ tự câu duy nhất trong revision. |
| Giao bài | `Assignment` (classId, revisionId, openAt, closeAt, duration, maxAttempts, late policy, result visibility). Giảng viên phải sở hữu lớp và đề/revision trước khi tạo. |
| Lượt làm | `Attempt` (assignmentId, studentId, attemptNumber, startedAt, deadlineAt, status, shuffleSeed, submittedAt). Unique `(assignmentId, studentId, attemptNumber)`; ID ngẫu nhiên không tuần tự; ràng buộc trạng thái và số lượt được kiểm tra trong transaction. |
| Trả lời | `Answer` (attemptId, revisionQuestionId, answer payload đã validate, savedAt); unique `(attemptId, revisionQuestionId)` để upsert autosave. Không lưu đáp án đúng trong dữ liệu gửi từ client. |
| Điểm | `Grade` (attemptId, revisionQuestionId, score, graderId, feedback, updatedAt); `GradeHistory`/sự kiện điểm bất biến để lưu mọi lần chấm/sửa điểm. Điểm trắc nghiệm do server tính. |
| Kiểm toán | `AuditLog` cho hành động nhạy cảm (đổi quyền, sửa điểm, xóa tài khoản, thao tác quản trị). Không chứa mật khẩu, token, nội dung session hoặc secret. |
| Tệp | Metadata ảnh có thể lưu trong DB; bytes ở volume riêng. Tên tệp ngẫu nhiên, loại và kích thước đã kiểm tra. Không lưu đường dẫn filesystem do người dùng cung cấp. |

### Bất biến dữ liệu cần bảo đảm

1. Assignment trỏ tới một `ExamRevision` bất biến. Sửa đề tạo revision mới; lượt đang làm và kết quả cũ luôn tham chiếu revision ban đầu.
2. Với `Attempt`, server tính và lưu `deadlineAt = min(startedAt + duration, assignment.closeAt)`; client chỉ hiển thị giờ còn lại.
3. Bắt đầu lượt làm phải kiểm tra thời gian mở/đóng, membership, số lần làm và tạo attempt trong một transaction. Unique constraint là lớp bảo vệ cuối cho race vượt lượt.
4. Ghi answer chỉ thành công khi attempt thuộc đúng student, đang `IN_PROGRESS` và chưa quá `deadlineAt + 5 giây` dung sai đã chốt trong PRD.
5. Submit là idempotent: submit lặp lại trả về kết quả của cùng attempt, không chấm/ghi nhận lần hai. Chuyển trạng thái và tính điểm trắc nghiệm thực hiện trong transaction.
6. API lấy đề trong phòng thi chỉ trả DTO thí sinh: nội dung, lựa chọn đã xáo và điểm tối đa cần thiết; tuyệt đối bỏ đáp án đúng, giải thích và metadata chấm.
7. DTO giảng viên, học sinh và quản trị viên tách biệt. Route kết quả kiểm tra chính sách hiển thị trước khi trả đáp án/giải thích.

## 5. Hợp đồng API đề xuất

Chọn REST Route Handlers cùng-origin dưới `/api/v1` làm hợp đồng rõ ràng, dễ kiểm thử phân quyền và E2E. Better Auth giữ các endpoint xác thực của nó. Không dùng API endpoint để trả trực tiếp model DB. Mọi input đi qua Zod; response cá nhân hóa đặt `Cache-Control: no-store`.

| Nhóm | Endpoint/use case chính | Quyền và lưu ý |
|---|---|---|
| Auth | Better Auth: đăng ký/đăng nhập, xác minh email, quên/đặt lại mật khẩu, Google OAuth, đăng xuất | Giới hạn tốc độ theo IP/tài khoản; phản hồi không tiết lộ email tồn tại; role do server gán. |
| Classes | `POST/GET /api/v1/classes`, `GET/PATCH/DELETE /api/v1/classes/:id`; `POST /api/v1/class-joins` | Giáo viên chỉ thao tác lớp mình sở hữu; học sinh tham gia bằng code sau khi đăng nhập; mọi lookup code được rate limit. |
| Memberships | `GET /api/v1/classes/:id/members`; duyệt/xóa thành viên | Chỉ giáo viên sở hữu lớp hoặc admin được phép. |
| Questions | CRUD `/api/v1/questions`, tìm kiếm/lọc; upload ảnh qua endpoint riêng | Mỗi truy vấn đều ràng buộc `ownerId`; validate loại câu hỏi, đáp án và tệp. |
| Exams | CRUD `/api/v1/exams`; tạo/publish revision | Chủ đề mới được chỉnh; revision đã được giao là bất biến. |
| Assignments | Tạo và quản lý `/api/v1/assignments`; xem submissions | Chỉ giáo viên sở hữu lớp và revision; validate lịch, thời lượng, số lượt và chính sách kết quả. |
| Student assignments | `GET /api/v1/student/assignments` | Chỉ lớp mà học sinh là thành viên còn hiệu lực; không trả key đáp án. |
| Attempts | `POST /api/v1/assignments/:id/attempts`; `GET /api/v1/attempts/:id/exam` | Tạo attempt transactionally; GET chỉ cho đúng thí sinh hoặc giáo viên có quyền, dùng DTO thí sinh. |
| Answers | `PUT /api/v1/attempts/:id/answers/:revisionQuestionId` | Upsert idempotent; kiểm tra principal, trạng thái và deadline trên server; payload theo schema loại câu hỏi. |
| Submit/results | `POST /api/v1/attempts/:id/submit`; `GET /api/v1/attempts/:id/result` | Submit idempotent; kết quả tuân thủ visibility policy. Không tin điểm client. |
| Grading | `GET /api/v1/assignments/:id/submissions`; `PUT /api/v1/attempts/:id/grades/:questionId` | Chỉ giáo viên sở hữu assignment; mọi thay đổi điểm ghi lịch sử và audit. |
| Analytics/export | `GET /api/v1/assignments/:id/statistics`; `GET /api/v1/assignments/:id/export.csv` | Kiểm tra ownership; CSV escape ô bắt đầu `=`, `+`, `-`, `@` bằng tiền tố `'`. |
| Admin | Endpoint khóa/xóa tài khoản và xem audit | Chỉ `ADMIN`, seed ban đầu qua lệnh triển khai; không có đăng ký admin công khai. |

### Mã lỗi chuẩn

Response lỗi dùng dạng ổn định, không chứa stack trace hoặc dữ liệu nhạy cảm:

```json
{
  "error": {
    "code": "ATTEMPT_DEADLINE_PASSED",
    "message": "Không thể lưu câu trả lời sau hạn chót.",
    "requestId": "..."
  }
}
```

Mã dự kiến: `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `VALIDATION_ERROR`, `RATE_LIMITED`, `CONFLICT`, `ASSIGNMENT_NOT_OPEN`, `ATTEMPT_LIMIT_REACHED`, `ATTEMPT_DEADLINE_PASSED`, `ATTEMPT_ALREADY_SUBMITTED`, `INTERNAL_ERROR`. Không phân biệt `NOT_FOUND` cho tài nguyên mà người gọi không có quyền truy cập để hạn chế dò ID.

## 6. Xác thực, phân quyền và bảo mật

- Better Auth xử lý session, password hashing, xác minh email, reset password và Google OAuth. Cookie `HttpOnly; Secure; SameSite=Lax`; session hết hạn/thu hồi theo cấu hình. Google chỉ được chấp nhận khi provider xác nhận email đã verify.
- Role signup chỉ cho `STUDENT` hoặc `TEACHER`; client không thể đổi role sau khi tạo. `ADMIN` chỉ được seed. Không dùng role client gửi lên để cấp quyền.
- Tạo helper `requireUser`, `requireRole` và policy theo tài nguyên. Quyền phải kiểm tra ở service/repository trên từng thao tác đọc/ghi, bao gồm quan hệ membership. Không lấy object theo ID rồi mới bỏ qua ownership ở UI.
- CSRF: cùng-origin, kiểm tra `Origin` ở mutation requests và cấu hình SameSite; xác nhận hành vi Better Auth ở integration test.
- Zod cho mọi dữ liệu đầu vào; Prisma truy vấn tham số hóa. Giới hạn body và giới hạn độ dài các trường văn bản.
- Tiptap HTML được sanitize theo allowlist lúc lưu và render. CSP và security headers (HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`) cấu hình tại app/Caddy phù hợp với Next.js; kiểm thử trên production build.
- Upload: chỉ PNG/JPEG/WebP, kiểm tra magic bytes chứ không chỉ MIME/đuôi, dung lượng hữu hạn, tên ngẫu nhiên, lưu ngoài web root, không thực thi, trả `nosniff` và kiểm tra quyền tải ảnh.
- Rate limit qua Redis cho đăng nhập/đăng ký, reset password, join class, upload và submit; giới hạn theo IP và theo tài khoản khi đã xác thực. Có hạn mức nghiệp vụ để chống lạm dụng tạo lớp/đề/câu hỏi.
- Audit log không ghi token/password/secret. Không commit `.env`; `.env.example` chỉ có tên biến và giá trị mẫu không nhạy cảm.
- Trước release: quét dependency, kiểm tra OWASP Top 10/ASVS L1 theo phạm vi PRD, tự động test IDOR/role matrix, quét mọi response của phiên thi để phát hiện đáp án đúng.

### Các kiểm soát đặc biệt của phòng thi

- Đồng hồ hiển thị client lấy thời gian/hạn chót từ server và đồng bộ định kỳ; client không thể gia hạn bằng chỉnh đồng hồ máy.
- Lưu câu trả lời khi đổi câu và định kỳ khoảng 30 giây. Khi offline, giữ bản nháp cục bộ và gửi lại khi kết nối phục hồi; server vẫn quyết định câu trả lời nào còn trong hạn.
- Khôi phục bằng cách tải lại cùng attempt đang `IN_PROGRESS`; không tạo lượt mới nếu còn lượt đang làm.
- Khi hết giờ, server tự chuyển trạng thái/chấm trắc nghiệm hoặc lần đọc tiếp theo hoàn tất trạng thái quá hạn một cách idempotent. Không phụ thuộc vào timer tab đang mở.
- Trộn đề/đáp án theo từng attempt từ seed server lưu; thứ tự của cùng attempt có thể tái hiện. Seed không làm lộ đáp án.

## 7. Transaction, đồng thời và hiệu năng

- Dùng transaction PostgreSQL cho tạo attempt, submit/chấm trắc nghiệm, và ghi lịch sử điểm. Áp dụng unique constraints và kiểm tra trạng thái trong transaction để xử lý race; không chỉ dựa vào kiểm tra trước transaction.
- Autosave dùng upsert theo unique `(attemptId, revisionQuestionId)`, chỉ cập nhật payload đã validate. Ghi nhận thời gian server; không cho client ghi `deadlineAt`, `score`, `status` hay `correct`.
- Chỉ trả dữ liệu câu hỏi cần cho trang hiện tại hoặc DTO được phân trang hợp lý; không tải toàn bộ thống kê nặng trong luồng autosave.
- Đặt connection pool Prisma phù hợp với giới hạn PostgreSQL và chỉ một service app; theo dõi connection, latency, CPU, RSS container và thời gian query. Nếu hạ tầng hiện tại có PgBouncer, xác minh chế độ pooling tương thích Prisma trước khi dùng.
- Không cache trang/response chứa dữ liệu cá nhân hoặc đề thi có đáp án; dùng `no-store` cho attempt, đáp án, điểm và dữ liệu lớp riêng tư.
- Tiêu chí nghiệm thu giữ nguyên theo PRD: 100 phiên đồng thời, p95 thao tác làm bài < 500 ms, container < 256 MB, không mất câu trả lời khi mất mạng ngắn. Các tiêu chí này cần đo trên môi trường production-like; chưa coi là đạt chỉ từ cấu hình thiết kế.

## 8. Kiểm thử theo tầng

- **Unit (Vitest):** tính deadline, chấm từng loại câu hỏi, visibility policy, shuffle tái hiện, sanitize/schema.
- **Integration:** repository/service với PostgreSQL test; ownership/membership, unique constraints, race số lượt, submit lặp, autosave hết hạn, transaction cập nhật điểm.
- **Security regression:** ma trận role và IDOR với hai học sinh/hai giáo viên; xác nhận không có đáp án đúng/giải thích trong mọi response trước submit; rate limit, CSRF, upload validation và CSV injection.
- **E2E (Playwright):** luồng teacher tạo lớp → đề → giao bài; student tham gia → làm bài → ngắt/kết nối lại → submit; teacher chấm tự luận → student xem kết quả; dùng production build ở Pha 6.
- **Load/operations:** 100 phiên đồng thời và autosave, p95, RSS container; backup rồi khôi phục `grada_db` và file upload trước khi ra mắt. Kết quả ghi ở `docs/05-qa-release-checklist.md`.

## 9. Triển khai và môi trường

- Compose thêm service `grada-web` trong `/opt/apps`; gắn vào `web_net`, không publish cổng app ra Internet nếu Caddy reverse proxy được qua network nội bộ.
- Caddy phục vụ `grada.lethanhkha.id.vn` qua HTTPS; cấu hình OAuth redirect URI khớp domain chính thức.
- Database riêng `grada_db`, role ứng dụng riêng least-privilege. Redis dùng chung với namespace `grada:`. Không mở cổng Postgres/Redis ra host/public network.
- Container chạy non-root, pin phiên bản image, giới hạn RAM/CPU và quyền ghi; chỉ volume upload và `/tmp` cần ghi. Secrets nạp từ `.env` trên VPS với quyền file chặt, không đóng gói vào image.
- Migration production chạy có kiểm soát bằng `prisma migrate deploy`, sau khi backup và có kế hoạch rollback tương ứng. Không chạy `migrate dev` trên production.
- Backup hằng ngày phải bao gồm `grada_db` và volume upload nếu ảnh cần giữ; thử khôi phục trên môi trường riêng trước Gate triển khai.
- **Khuyến nghị build:** build tuần tự từng service theo quy trình VPS sẵn có, tránh nhiều build đồng thời; nếu Next.js vượt RAM, chuyển sang build image trên máy Windows rồi tải lên VPS. Cần xác nhận cách phát hành thực tế từ script `deploy_to_vps.ps1` trước khi khóa quy trình.

### Biến môi trường dự kiến

`DATABASE_URL`, `REDIS_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM`, `APP_BASE_URL`, `UPLOAD_DIR` và cấu hình rate limit cần thiết. Chỉ ghi tên và placeholder an toàn trong `.env.example`; không ghi giá trị thật vào tài liệu/Git.

## 10. Các quyết định đề xuất cần duyệt tại Gate 2

1. **API:** dùng REST Route Handlers `/api/v1` làm hợp đồng UI/API chính; Better Auth giữ endpoint auth. Đây là phương án đề xuất để phân quyền và kiểm thử nhất quán.
2. **Đề bất biến:** dùng `ExamRevision` snapshot và để Assignment/Attempt tham chiếu revision; sửa đề tạo revision mới, không làm thay đổi bài cũ.
3. **Ảnh:** lưu trong volume private trên VPS và phục vụ qua route có kiểm tra quyền; đưa volume vào backup.
4. **Tài khoản bị yêu cầu xóa:** đề xuất khóa đăng nhập và ẩn danh hóa dữ liệu định danh, giữ lịch sử điểm/audit cần thiết; cần chốt chính sách lưu dữ liệu và các ngoại lệ trước khi làm chức năng xóa.
5. **Build/deploy:** ưu tiên build tuần tự trên VPS; nếu không đáp ứng giới hạn RAM, build image ở Windows và chuyển lên VPS. Cần đối chiếu script deploy hiện có trước khi chốt.
6. **Kết nối DB:** xác nhận cấu hình PostgreSQL/Redis, network Compose, backup và có/không PgBouncer của VPS hiện tại để khóa pool settings.

## 11. Điều kiện chuyển sang Pha 3

- Bạn duyệt các quyết định ở mục 10 hoặc ghi lựa chọn thay thế.
- Xác nhận kiến trúc dữ liệu revision, quy tắc lưu/ẩn danh hóa khi xóa tài khoản và vị trí lưu ảnh.
- Có thông tin hạ tầng cần thiết ở mức cấu hình, không cần gửi secret: tên network/volume, cách backup, khả năng truy cập Compose/deploy script và lựa chọn build.

Sau Gate 2, chuyển sang Pha 3 để chốt luồng màn hình, wireframe và `docs/DESIGN.md`. Chưa bắt đầu viết mã ứng dụng trước khi duyệt Gate 2 và Gate 3.
