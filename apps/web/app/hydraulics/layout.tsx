import { Inter } from "next/font/google";
import type { ReactNode } from "react";

const inter = Inter({ subsets: ["latin"] });

export default function HydraulicsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div data-theme="engineering" className={inter.className}>
      {children}
    </div>
  );
}
