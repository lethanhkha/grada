import Link from "next/link";

export function GradaWordmark({
  href = "/",
  subtitle,
}: {
  href?: string;
  subtitle?: string;
}) {
  return (
    <Link href={href} className="inline-flex items-baseline gap-2 group focus:outline-none">
      <span className="inline-flex items-center gap-2">
        <span
          className="inline-block h-2.5 w-2.5 rounded-[2px] bg-accent-teal transition-transform group-hover:scale-110"
          aria-hidden="true"
        />
        <span className="font-editorial text-2xl font-bold tracking-[-0.02em] text-ink-primary">
          Grada
        </span>
      </span>
      {subtitle ? (
        <span className="text-xs font-medium uppercase tracking-wider text-ink-secondary">
          {subtitle}
        </span>
      ) : null}
    </Link>
  );
}
