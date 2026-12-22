import type { Metadata } from "next";
import "./fonts.css";
import "./globals.css";
import "./console-theme.css";
import "./driving-mode.css";
export const metadata: Metadata = {
  title: "LEENA — A quieter kind of intelligence",
  description:
    "An intelligent mission workspace for tracked robotics. Plan, observe, and explore.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
