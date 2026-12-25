import type { Metadata, Viewport } from "next";
import "@fontsource/newsreader/500.css";
import "@fontsource/newsreader/600.css";
import "@fontsource/newsreader/700.css";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import { MotionProvider } from "@/components/ui/MotionProvider";
import { ThemeProvider } from "@/components/ui/ThemeProvider";
import "./globals.css";
import "katex/dist/katex.min.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_BASE_URL || "http://localhost:3000"),
  title: "Grada — Nền tảng luyện tập & thi trực tuyến",
  description:
    "Không gian luyện thi và chấm bài học thuật chỉn chu: soạn đề, trộn đề, phòng thi OMR và thống kê điểm.",
  icons: {
    icon: "/favicon.svg",
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: "Grada — Nền tảng luyện tập & thi trực tuyến",
    description:
      "Không gian luyện thi và chấm bài học thuật chỉn chu: soạn đề, trộn đề, phòng thi OMR và thống kê điểm.",
    type: "website",
    locale: "vi_VN",
    images: [
      {
        url: "/brand/og-image.png",
        width: 1200,
        height: 630,
        alt: "Grada — Nền tảng luyện tập & thi trực tuyến",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Grada — Nền tảng luyện tập & thi trực tuyến",
    description:
      "Không gian luyện thi và chấm bài học thuật chỉn chu: soạn đề, trộn đề, phòng thi OMR và thống kê điểm.",
    images: ["/brand/og-image.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF7F2" },
    { media: "(prefers-color-scheme: dark)", color: "#161513" },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var k="grada-theme";var t=localStorage.getItem(k);var m=window.matchMedia("(prefers-color-scheme: dark)").matches;var d=(t==="dark")||((t!=="light")&&m);if(d){document.documentElement.classList.add("dark");}var meta=document.querySelector('meta[name="theme-color"]');if(meta){meta.setAttribute("content",d?"#161513":"#FAF7F2");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen overflow-x-clip bg-paper-canvas text-ink-primary antialiased">
        <ThemeProvider>
          <MotionProvider>{children}</MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
