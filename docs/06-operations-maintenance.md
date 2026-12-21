# Grada — Tài liệu Vận hành, Giám sát & Bảo trì (Pha 7–8)

> **Cập nhật:** 2026-12-21 · **URL Production:** `https://grada.lethanhkha.id.vn`  
> **GitHub Repository:** `https://github.com/lethanhkha/grava` (`main`)

---

## 1. Kiến trúc Triển khai Thực tế trên VPS (`180.93.102.228`)
- **Container ứng dụng:** `app-grada-web` (Next.js 15 `standalone`, non-root `nextjs`, giới hạn RAM `256m`, `NODE_OPTIONS="--max-old-space-size=192"`).
- **Reverse Proxy & SSL:** `infra-caddy` (`/opt/infra/Caddyfile`) định tuyến `grada.lethanhkha.id.vn` → `app-grada-web:3000`, tự động cấp HTTPS Let's Encrypt.
- **Cơ sở dữ liệu & Cache:** `infra-postgres` (database riêng `grada_db`, role riêng `grada`) và `infra-redis` (rate-limit prefix `grada:`).
- **Lưu trữ ảnh câu hỏi:** Docker volume `apps_grada_uploads` gắn vào `/app/storage/uploads` (ngoài web root, chỉ phục vụ qua `/api/v1/uploads/[id]` có kiểm tra quyền).
- **Cấu hình bí mật:** `/opt/apps/grada-web/.env` (`chmod 600`), không lưu trong Git.

---

## 2. Luồng CI/CD Tự động (`.github/workflows/ci-cd.yml`)
Mỗi khi `git push origin main`:
1. **Job `ci`:** Chạy `npm ci` → `npx prisma generate` → `npm run typecheck` → `npm run lint` → `npm test` → `npm run build`.
2. **Job `deploy`:**
   - Đóng gói source sạch (`deploy_grada-web.tar.gz`, giữ nguyên `.env` trên VPS).
   - Tự động sao lưu `grada_db` trước khi deploy vào `/opt/backups/grada_db_pre_deploy_*.sql.gz` (giữ 5 bản gần nhất).
   - Chạy `docker compose build grada-web && docker compose up -d grada-web`.
   - Đồng bộ schema Prisma bằng cache `/opt/apps/grada-prisma`.
   - Kiểm tra `https://grada.lethanhkha.id.vn/api/v1/health` trả về `200 OK`.

**4 GitHub Secrets đang dùng:** `VPS_HOST`, `VPS_USER`, `VPS_PORT`, `VPS_SSH_KEY`.

---

## 3. Lệnh Vận hành & Giám sát Thường dùng
```powershell
# Kiểm tra trạng thái & RAM container
ssh -n -o BatchMode=yes root@180.93.102.228 "docker ps --filter name=app-grada-web; docker stats --no-stream app-grada-web"

# Xem log ứng dụng
ssh -n -o BatchMode=yes root@180.93.102.228 "docker logs --tail 50 app-grada-web"

# Kiểm tra endpoint health
curl.exe -s https://grada.lethanhkha.id.vn/api/v1/health
```

---

## 4. Sao lưu & Khôi phục (`grada_db` & `apps_grada_uploads`)
```bash
# Sao lưu thủ công grada_db
docker exec infra-postgres pg_dump -U postgres --no-owner --no-privileges grada_db | gzip > "/opt/backups/grada_db_$(date +%Y%m%d_%H%M%S).sql.gz"

# Khôi phục từ bản dump
gunzip -c /opt/backups/grada_db_<timestamp>.sql.gz | docker exec -i infra-postgres psql -U postgres -d grada_db
```

---

## 5. Quy trình Sửa lỗi & Rollback
1. **Sửa lỗi chuẩn:** Tái hiện lỗi → Tìm nguyên nhân gốc → Viết ca test hồi quy (`tests/` hoặc `e2e/`) → Sửa lỗi → Cập nhật `docs/` nếu đổi hành vi → `git push origin main` để CI/CD tự kiểm tra & deploy.
2. **Rollback nhanh:** `git revert <commit>` và `git push origin main`, hoặc khôi phục bản dump `grada_db_pre_deploy_*.sql.gz` trong `/opt/backups/`.
