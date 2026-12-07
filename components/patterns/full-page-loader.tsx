import { BrandLogo } from "@/components/patterns/brand-logo";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/**
 * Covers the page while the app gets ready: the mock worker starting, or a
 * session being restored after a reload. Announced as "Loading CareConnect".
 */
function FullPageLoader({ className }: { className?: string }) {
    return (
        <div
            data-slot="full-page-loader"
            role="status"
            aria-label="Loading CareConnect"
            className={cn(
                "bg-background flex min-h-dvh w-full flex-col items-center justify-center gap-6",
                className,
            )}
        >
            <BrandLogo size="lg" />
            <Spinner
                aria-hidden="true"
                role="presentation"
                className="text-primary size-6"
            />
        </div>
    );
}

/** Centres a panel (an error, a configuration problem) on an empty page. */
function FullPagePanel({
    children,
    className,
}: {
    children: React.ReactNode;
    className?: string;
}) {
    return (
        <main
            data-slot="full-page-panel"
            className={cn(
                "bg-background flex min-h-dvh w-full items-center justify-center px-4 py-12",
                className,
            )}
        >
            <div className="bg-card border-border w-full max-w-[528px] rounded-xl border shadow-sm">
                {children}
            </div>
        </main>
    );
}

export { FullPageLoader, FullPagePanel };
