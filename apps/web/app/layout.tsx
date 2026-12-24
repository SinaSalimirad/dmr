import type { Metadata } from "next";
import { Geist_Mono, Inter } from "next/font/google";
import { ActiveWellProvider, WellWorkspace } from "@/providers/active-well";
import { QueryProvider } from "@/providers/query-provider";
import "@/styles/globals.css";
import { Navbar } from "@/components/common/navbar";
import { Ribbon } from "@/components/common/ribbon";
import { ReportDateProvider } from "@/providers/report-date-provider";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Daily Mud Report",
  description: "Daily drilling fluid inputs and hydraulic results.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <QueryProvider>
          <ReportDateProvider>
            <ActiveWellProvider>
              <Navbar />
              <Ribbon />

              <main>
                <WellWorkspace>{children}</WellWorkspace>
              </main>
            </ActiveWellProvider>
          </ReportDateProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
