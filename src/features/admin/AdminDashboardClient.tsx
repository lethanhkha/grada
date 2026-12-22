"use client";

import * as React from "react";
import { Lock, Shield, Unlock } from "lucide-react";
import { GradaWordmark } from "@/components/ui/GradaWordmark";
import { Button } from "@/components/ui/Button";
import { ErrorState, LoadingSkeleton } from "@/components/ui/States";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: string;
  isLocked: boolean;
  createdAt: string;
};

type AuditItem = {
  id: string;
  action: string;
  target: string;
  createdAt: string;
  actor: { name: string; email: string } | null;
};

export function AdminDashboardClient() {
  const [users, setUsers] = React.useState<AdminUser[]>([]);
  const [logs, setLogs] = React.useState<AuditItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [togglingId, setTogglingId] = React.useState<string | null>(null);
  const togglingRef = React.useRef(false);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [uRes, lRes] = await Promise.all([
        fetch("/api/v1/admin/users"),
        fetch("/api/v1/admin/audit-logs"),
      ]);
      const uData = await uRes.json();
      const lData = await lRes.json();
      if (!uRes.ok || !lRes.ok) {
        setError("Không tải được dữ liệu quản trị.");
        return;
      }
      setUsers(uData.users ?? []);
      setLogs(lData.logs ?? []);
    } catch {
      setError("Lỗi kết nối máy chủ.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const toggleLock = async (user: AdminUser) => {
    if (togglingRef.current) return;
    togglingRef.current = true;
    setTogglingId(user.id);
    try {
      const res = await fetch(`/api/v1/admin/users/${user.id}/lock`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isLocked: !user.isLocked }),
      });
      if (res.ok) await load();
    } finally {
      togglingRef.current = false;
      setTogglingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-paper-canvas">
      <header className="sticky top-0 z-40 border-b border-paper-rule bg-paper-sheet/95 backdrop-blur-[2px]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <GradaWordmark href="/admin" subtitle="Quản trị" />
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-teal">
            <Shield className="h-4 w-4" />
            Cổng quản trị hệ thống
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
        {loading ? (
          <LoadingSkeleton rows={5} />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : (
          <>
            <section className="space-y-3">
              <h1 className="font-editorial text-2xl font-semibold text-ink-primary">
                Quản lý tài khoản ({users.length})
              </h1>
              {/* Card dọc trên Mobile */}
              <div className="space-y-3 md:hidden">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="rounded border border-paper-rule bg-paper-sheet p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-ink-primary">{u.name}</p>
                        <p className="truncate text-xs text-ink-secondary">{u.email}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-medium ${
                          u.isLocked
                            ? "bg-accent-red-tint text-accent-red"
                            : "bg-status-save-tint text-status-save"
                        }`}
                      >
                        {u.isLocked ? "Đã khóa" : "Hoạt động"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-paper-rule pt-2.5">
                      <span className="font-mono-num text-xs text-ink-secondary">{u.role}</span>
                      {u.role !== "ADMIN" ? (
                        <Button
                          size="sm"
                          variant={u.isLocked ? "secondary" : "danger"}
                          disabled={togglingId === u.id}
                          onClick={() => toggleLock(u)}
                        >
                          {u.isLocked ? (
                            <>
                              <Unlock className="h-3.5 w-3.5" /> Mở khóa
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5" /> Khóa
                            </>
                          )}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto rounded border border-paper-rule bg-paper-sheet md:block">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-paper-rule bg-paper-stone text-xs font-semibold uppercase text-ink-secondary">
                    <tr>
                      <th className="px-4 py-3">Họ tên</th>
                      <th className="px-4 py-3">Email</th>
                      <th className="px-4 py-3">Vai trò</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-paper-rule">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="px-4 py-3 font-medium text-ink-primary">{u.name}</td>
                        <td className="px-4 py-3 text-ink-secondary">{u.email}</td>
                        <td className="font-mono-num px-4 py-3 text-xs">{u.role}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`rounded px-2 py-0.5 text-xs font-medium ${
                              u.isLocked
                                ? "bg-accent-red-tint text-accent-red"
                                : "bg-status-save-tint text-status-save"
                            }`}
                          >
                            {u.isLocked ? "Đã khóa" : "Hoạt động"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {u.role !== "ADMIN" ? (
                            <Button
                              size="sm"
                              variant={u.isLocked ? "secondary" : "danger"}
                              disabled={togglingId === u.id}
                              onClick={() => toggleLock(u)}
                            >
                              {u.isLocked ? (
                                <>
                                  <Unlock className="h-3.5 w-3.5" /> Mở khóa
                                </>
                              ) : (
                                <>
                                  <Lock className="h-3.5 w-3.5" /> Khóa
                                </>
                              )}
                            </Button>
                          ) : null}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="font-editorial text-xl font-semibold text-ink-primary">
                Nhật ký kiểm toán gần đây
              </h2>
              {/* Card dọc trên Mobile */}
              <div className="space-y-2.5 md:hidden">
                {logs.map((l) => (
                  <div
                    key={l.id}
                    className="rounded border border-paper-rule bg-paper-sheet p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num font-semibold text-accent-teal">{l.action}</span>
                      <span className="font-mono-num text-[11px] text-ink-secondary">
                        {new Date(l.createdAt).toLocaleString("vi-VN")}
                      </span>
                    </div>
                    <p className="truncate text-ink-primary">{l.actor?.email || "system"}</p>
                    <p className="font-mono-num truncate text-ink-secondary">{l.target}</p>
                  </div>
                ))}
              </div>

              <div className="hidden overflow-x-auto rounded border border-paper-rule bg-paper-sheet md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-paper-rule bg-paper-stone font-semibold uppercase text-ink-secondary">
                    <tr>
                      <th className="px-4 py-2.5">Thời gian</th>
                      <th className="px-4 py-2.5">Người thực hiện</th>
                      <th className="px-4 py-2.5">Hành động</th>
                      <th className="px-4 py-2.5">Đối tượng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-paper-rule">
                    {logs.map((l) => (
                      <tr key={l.id}>
                        <td className="font-mono-num px-4 py-2.5 text-ink-secondary">
                          {new Date(l.createdAt).toLocaleString("vi-VN")}
                        </td>
                        <td className="px-4 py-2.5 text-ink-primary">
                          {l.actor?.email || "system"}
                        </td>
                        <td className="font-mono-num px-4 py-2.5 font-medium text-accent-teal">
                          {l.action}
                        </td>
                        <td className="font-mono-num px-4 py-2.5 text-ink-secondary">{l.target}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
