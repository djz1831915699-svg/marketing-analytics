import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "香港用餐體驗問卷 | Six Degrees",
  description: "分享大家樂用餐體驗及午餐選擇。30 題匿名學術研究問卷，毋須登入。",
  robots: {index:false,follow:false},
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-Hant-HK">
      <body className="antialiased">{children}</body>
    </html>
  );
}
