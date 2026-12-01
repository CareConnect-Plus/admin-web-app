"use client";

import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";

import { BrandLogo } from "@/components/patterns/brand-logo";
import { buttonVariants } from "@/components/ui/button";

/** The branded not found page, outside the shell (spec 0004 AC-20). */
export function NotFoundScreen() {
    return (
        <main className="bg-muted flex min-h-dvh flex-1 items-center justify-center px-6 py-16">
            <div className="bg-card border-border flex w-full max-w-md flex-col items-center gap-8 rounded-2xl border p-10 text-center shadow-xs">
                <BrandLogo />
                <div className="flex flex-col gap-3">
                    <p className="text-muted-foreground text-sm font-semibold">
                        404
                    </p>
                    <h1 className="text-foreground text-2xl font-semibold">
                        Page not found
                    </h1>
                    <p className="text-muted-foreground text-base text-pretty">
                        The page you are looking for does not exist or has
                        moved.
                    </p>
                </div>
                <Link
                    href="/"
                    className={buttonVariants({ variant: "primary" })}
                >
                    <ArrowLeftIcon aria-hidden="true" />
                    Go to dashboard
                </Link>
            </div>
        </main>
    );
}
