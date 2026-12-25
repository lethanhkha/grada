import { AlertCircle, Inbox, RefreshCw } from "lucide-react";
import { Button } from "./Button";

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Đang tải dữ liệu">
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          style={{ animationDelay: `${Math.min(idx * 45, 180)}ms` }}
          className="paper-shimmer h-14 w-full rounded border border-paper-rule"
        />
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  illustrationSrc,
  illustrationAlt,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  illustrationSrc?: string;
  illustrationAlt?: string;
}) {
  return (
    <div className="animate-paper-settle flex flex-col items-center justify-center rounded border border-paper-rule bg-paper-sheet px-6 py-12 text-center">
      {illustrationSrc ? (
        <img
          src={illustrationSrc}
          alt={illustrationAlt || title}
          loading="lazy"
          decoding="async"
          className="editorial-illustration mx-auto mb-4 h-32 w-auto rounded border border-paper-rule bg-paper-canvas object-contain p-1.5"
        />
      ) : (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded border border-paper-rule bg-paper-canvas text-ink-secondary">
          <Inbox className="h-5 w-5" strokeWidth={1.75} />
        </div>
      )}
      <h3 className="font-editorial text-lg font-semibold text-ink-primary">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-ink-secondary">{description}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="animate-paper-settle flex flex-col items-center justify-center rounded border border-accent-red/40 bg-accent-red-tint px-6 py-8 text-center"
    >
      <AlertCircle className="mb-2 h-6 w-6 text-accent-red" strokeWidth={1.75} />
      <p className="text-sm font-medium text-ink-primary">{message}</p>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-4">
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} />
          Thử lại
        </Button>
      ) : null}
    </div>
  );
}
