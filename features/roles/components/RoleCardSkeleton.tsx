import { Skeleton } from "@/components/ui/skeleton";

/** A placeholder card while the role list loads (spec 0007 AC-4). */
export function RoleCardSkeleton() {
    return (
        <div
            aria-hidden="true"
            className="border-border bg-card flex flex-col gap-5 rounded-xl border p-5 shadow-xs"
        >
            <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-4">
                    <Skeleton className="h-6 w-40" />
                    <Skeleton className="h-5.5 w-16 rounded-full" />
                </div>
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
            </div>
            <div className="flex flex-col gap-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-6 w-20 rounded-full" />
            </div>
            <div className="flex items-end justify-between">
                <div className="flex flex-col gap-2">
                    <Skeleton className="h-3 w-36" />
                    <Skeleton className="h-4 w-28" />
                </div>
                <Skeleton className="h-4 w-20" />
            </div>
        </div>
    );
}
