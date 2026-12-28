#!/usr/bin/env bash
set -euo pipefail

# Diễn tập sao lưu & khôi phục an toàn cho Grada (TC-44).
# TUYỆT ĐỐI không ghi đè vào database production `grada_db`:
# mọi kiểm tra khôi phục đều thực hiện trên DB tạm `grada_db_restore_test`.
#
# Cách dùng:
#   ./scripts/verify-backup-restore.sh                        # dùng bản backup mới nhất trong /opt/backups
#   ./scripts/verify-backup-restore.sh /path/to/dump.sql.gz   # chỉ định file dump cụ thể
#   ./scripts/verify-backup-restore.sh --backup-uploads       # sao lưu thêm volume apps_grada_uploads

BACKUP_DIR="${BACKUP_DIR:-/opt/backups}"
PG_CONTAINER="${PG_CONTAINER:-infra-postgres}"
PG_SUPERUSER="${PG_SUPERUSER:-postgres}"
TEST_DB="grada_db_restore_test"
UPLOADS_VOLUME="${UPLOADS_VOLUME:-apps_grada_uploads}"
KEEP_UPLOADS_BACKUPS="${KEEP_UPLOADS_BACKUPS:-5}"

DO_BACKUP_UPLOADS=false
DUMP_FILE=""

for arg in "$@"; do
  case "$arg" in
    --backup-uploads)
      DO_BACKUP_UPLOADS=true
      ;;
    --help|-h)
      sed -n '3,12p' "$0"
      exit 0
      ;;
    *)
      if [[ -z "$DUMP_FILE" ]]; then
        DUMP_FILE="$arg"
      else
        echo "Lỗi: tham số không hợp lệ: $arg" >&2
        exit 1
      fi
      ;;
  esac
done

backup_uploads_volume() {
  mkdir -p "$BACKUP_DIR"
  if ! docker volume inspect "$UPLOADS_VOLUME" >/dev/null 2>&1; then
    echo "Cảnh báo: không tìm thấy Docker volume '$UPLOADS_VOLUME', bỏ qua bước sao lưu ảnh." >&2
    return 0
  fi

  local ts archive
  ts="$(date +%Y%m%d_%H%M%S)"
  archive="${BACKUP_DIR}/grada_uploads_${ts}.tar.gz"
  echo "[uploads] Đang sao lưu volume '${UPLOADS_VOLUME}' -> '${archive}'..."
  docker run --rm \
    -v "${UPLOADS_VOLUME}:/source:ro" \
    -v "${BACKUP_DIR}:/backup" \
    alpine:3.21 \
    tar -czf "/backup/$(basename "$archive")" -C /source .

  # Giữ N bản gần nhất
  ls -1t "${BACKUP_DIR}"/grada_uploads_*.tar.gz 2>/dev/null \
    | tail -n +"$((KEEP_UPLOADS_BACKUPS + 1))" \
    | xargs -r rm -f

  echo "[uploads] Hoàn tất: $(du -h "$archive" | cut -f1)"
}

if [[ "$DO_BACKUP_UPLOADS" == true ]]; then
  backup_uploads_volume
fi

if [[ -z "$DUMP_FILE" ]]; then
  DUMP_FILE="$(ls -1t "${BACKUP_DIR}"/grada_db_*.sql.gz 2>/dev/null | head -n 1 || true)"
fi

if [[ -z "$DUMP_FILE" || ! -f "$DUMP_FILE" ]]; then
  echo "Lỗi: không tìm thấy file backup .sql.gz nào trong '${BACKUP_DIR}'." >&2
  echo "Gợi ý: truyền đường dẫn file cụ thể: $0 /path/to/grada_db.sql.gz" >&2
  exit 1
fi

echo "[restore-drill] File backup: ${DUMP_FILE}"
echo "[restore-drill] Container DB: ${PG_CONTAINER} (DB tạm: ${TEST_DB})"

cleanup() {
  docker exec "$PG_CONTAINER" psql -U "$PG_SUPERUSER" -d postgres -v ON_ERROR_STOP=1 \
    -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${TEST_DB}' AND pid <> pg_backend_pid();" \
    >/dev/null 2>&1 || true
  docker exec "$PG_CONTAINER" psql -U "$PG_SUPERUSER" -d postgres -v ON_ERROR_STOP=1 \
    -c "DROP DATABASE IF EXISTS \"${TEST_DB}\";" \
    >/dev/null 2>&1 || true
}
trap cleanup EXIT

# Đảm bảo DB tạm sạch trước khi tạo mới
cleanup

echo "[restore-drill] 1/3 Tạo DB tạm '${TEST_DB}'..."
docker exec "$PG_CONTAINER" psql -U "$PG_SUPERUSER" -d postgres -v ON_ERROR_STOP=1 \
  -c "CREATE DATABASE \"${TEST_DB}\";"

echo "[restore-drill] 2/3 Khôi phục dữ liệu từ dump..."
gunzip -c "$DUMP_FILE" | docker exec -i "$PG_CONTAINER" psql -U "$PG_SUPERUSER" -d "$TEST_DB" -v ON_ERROR_STOP=1 >/dev/null

echo "[restore-drill] 3/3 Kiểm đếm số dòng các bảng cốt lõi..."
docker exec "$PG_CONTAINER" psql -U "$PG_SUPERUSER" -d "$TEST_DB" -v ON_ERROR_STOP=1 -c '
  SELECT table_name,
         (xpath('\''/row/cnt/text()'\'', query_to_xml(
           format('\''SELECT count(*) AS cnt FROM %I.%I'\'', table_schema, table_name),
           false, true, '\'''\''
         )))[1]::text::int AS row_count
  FROM information_schema.tables
  WHERE table_schema = '\''public'\''
    AND table_name IN ('\''User'\'', '\''Class'\'', '\''Exam'\'', '\''ExamRevision'\'', '\''Assignment'\'', '\''Attempt'\'', '\''AuditLog'\'')
  ORDER BY table_name;
'

echo "[restore-drill] PASS — Khôi phục và kiểm đếm thành công. Trap sẽ tự xóa '${TEST_DB}'."
