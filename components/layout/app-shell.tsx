
"use client";

import { usePathname } from "next/navigation";
import { Navigation } from "@/components/layout/navigation";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  const isAuth = ["/login", "/register"].includes(pathname);

  return (
    <>
      {!isAuth && <Navigation />}
      {children}
    </>
  );
}
