import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono, Newsreader } from "next/font/google";
import { MotionProvider } from "@/components/ui/MotionProvider";
import "./globals.css";
import "katex/dist/katex.min.css";

const newsreader = Newsreader({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  variable: "--font-serif",
  display: "swap",
});

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Grada — Nền tảng luyện tập & thi trực tuyến",
  description:
    "Không gian luyện thi và chấm bài học thuật chỉn chu: soạn đề, trộn đề, phòng thi OMR và thống kê điểm.",
  icons: {
    icon: "/favicon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#FAF7F2",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      className={`${newsreader.variable} ${beVietnamPro.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen overflow-x-clip bg-[#FAF7F2] text-[#1A1918] antialiased">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
