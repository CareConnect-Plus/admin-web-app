import Image from "next/image";
import { SparklesIcon } from "lucide-react";

import { cn } from "@/lib/utils";
import heroImage from "@/public/brand/auth-hero.jpg";

type AuthLayoutProps = {
    /**
     * `split`: Tenant portal. Photo with headline on the left, form on the
     * right; the photo hides below 1024px.
     * `card`: Platform portal. The form in a centred card.
     * `plain`: a follow up step (such as the emailed code), centred near the
     * top of a white page, 360px wide, with no photo and no card.
     */
    variant: "split" | "card" | "plain";
    children: React.ReactNode;
    className?: string;
};

/**
 * The frame around every sign in, setup and recovery screen. It owns the
 * <main> landmark; the screen inside renders the page's only <h1>.
 */
function AuthLayout({ variant, children, className }: AuthLayoutProps) {
    if (variant === "plain") {
        return (
            <main
                data-slot="auth-layout"
                data-variant="plain"
                className={cn(
                    "bg-background flex min-h-dvh w-full justify-center px-8 pt-24 pb-12",
                    className,
                )}
            >
                <div className="w-full max-w-[360px]">{children}</div>
            </main>
        );
    }

    if (variant === "card") {
        return (
            <main
                data-slot="auth-layout"
                data-variant="card"
                className={cn(
                    "bg-background flex min-h-dvh w-full items-center justify-center px-4 py-12",
                    className,
                )}
            >
                <div className="bg-card border-border w-full max-w-[528px] rounded-xl border p-8 shadow-sm">
                    {children}
                </div>
            </main>
        );
    }

    return (
        <div
            data-slot="auth-layout"
            data-variant="split"
            className={cn("grid min-h-dvh w-full lg:grid-cols-2", className)}
        >
            <AuthHero />
            <main className="bg-background flex items-center justify-center px-8 py-12">
                <div className="w-full max-w-[464px]">{children}</div>
            </main>
        </div>
    );
}

/** Decorative photo under a 60% overlay, with the portal's promise. */
function AuthHero() {
    return (
        <section
            aria-label="About CareConnect"
            className="relative hidden overflow-hidden lg:flex"
        >
            <Image
                src={heroImage}
                alt=""
                fill
                preload
                placeholder="blur"
                sizes="50vw"
                className="object-cover"
            />
            <div
                aria-hidden="true"
                className="bg-overlay/60 absolute inset-0"
            />
            <div className="text-on-overlay relative flex max-w-[640px] flex-col justify-center gap-6 px-10 py-16">
                <SparklesIcon
                    aria-hidden="true"
                    className="text-on-overlay size-16"
                    strokeWidth={1.25}
                />
                <p className="text-display font-semibold tracking-tight text-balance">
                    Take control of your care organisation.
                </p>
                <p className="text-lg font-medium text-pretty">
                    Manage your team, oversee care operations and keep your
                    organisation running smoothly with CareConnect.
                </p>
            </div>
        </section>
    );
}

export { AuthLayout };
export type { AuthLayoutProps };
