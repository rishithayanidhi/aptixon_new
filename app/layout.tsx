import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";
import { ToastProvider } from "@/components/feedback/toast-provider";
export const metadata: Metadata = {
  title: "Aptixon | Together We Build Better World",
  description:
    "Technology, sports and live event experiences built for the future.",
  icons: { icon: "/images/aptixon-logo.jpeg" },
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>
        <ToastProvider>
          <AppShell>{children}</AppShell>
        </ToastProvider>
      </body>
    </html>
  );
}
