import Link from "next/link";
import { GradaLogoMark } from "./GradaLogoMark";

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
        <GradaLogoMark
          size="md"
          className="shrink-0 transition-transform duration-150 group-hover:scale-[1.04]"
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
