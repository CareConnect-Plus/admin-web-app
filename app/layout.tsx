import type { Metadata } from "next";
import { DM_Sans } from "next/font/google";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Toaster } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ApiProvider } from "@/providers/ApiProvider";
import { QueryProvider } from "@/providers/QueryProvider";
import ReduxProvider from "@/providers/ReduxProvider";

import "./globals.css";

const dmSans = DM_Sans({
    variable: "--font-dm-sans",
    subsets: ["latin"],
    weight: ["400", "500", "600", "700"],
    display: "swap",
});

export const metadata: Metadata = {
    title: "CareConnect Admin",
    description: "The CareConnect back office for Oxford Healthplus admins.",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className={`${dmSans.variable} h-full antialiased`}>
            <body className="flex min-h-full flex-col">
                <NuqsAdapter>
                    <Toaster>
                        <TooltipProvider>
                            <QueryProvider>
                                <ReduxProvider>
                                    <ApiProvider>{children}</ApiProvider>
                                </ReduxProvider>
                            </QueryProvider>
                        </TooltipProvider>
                    </Toaster>
                </NuqsAdapter>
            </body>
        </html>
    );
}
