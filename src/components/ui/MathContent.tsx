"use client";

import * as React from "react";
import katex from "katex";

function renderMathInText(input: string): string {
  // Replace $$...$$ block first, then $...$ inline
  let out = input.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex: string) => {
    try {
      return katex.renderToString(tex.trim(), {
        displayMode: true,
        throwOnError: false,
      });
    } catch {
      return `$$${tex}$$`;
    }
  });

  out = out.replace(/\$([^$\n]+?)\$/g, (_, tex: string) => {
    try {
      return katex.renderToString(tex.trim(), {
        displayMode: false,
        throwOnError: false,
      });
    } catch {
      return `$${tex}$`;
    }
  });

  return out;
}

export function MathContent({
  html,
  className = "",
}: {
  html: string;
  className?: string;
}) {
  const rendered = React.useMemo(() => renderMathInText(html), [html]);
  return (
    <div
      className={`prose-grada text-[#1A1918] [&_img]:mt-2 [&_img]:max-h-64 [&_img]:rounded [&_img]:border [&_img]:border-[#E4DDD0] ${className}`}
      dangerouslySetInnerHTML={{ __html: rendered }}
    />
  );
}
