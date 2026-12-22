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
import "./globals.css";
import "katex/dist/katex.min.css";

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
    <html lang="vi">
      <body className="min-h-screen overflow-x-clip bg-[#FAF7F2] text-[#1A1918] antialiased">
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
