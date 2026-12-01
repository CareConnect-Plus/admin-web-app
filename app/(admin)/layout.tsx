import { AdminGuard } from "@/features/permissions/components/AdminGuard";
import { AppShell } from "@/features/shell/components/AppShell";

/** Every protected page lives here, inside the guard and the app shell (spec 0004). */
export default function AdminLayout({
    children,
}: Readonly<{ children: React.ReactNode }>) {
    return (
        <AdminGuard>
            <AppShell>{children}</AppShell>
        </AdminGuard>
    );
}
