import { AdminGuard } from "@/features/permissions/components/AdminGuard";

/** Every protected page lives here. Feature 6 adds the shell around it. */
export default function AdminLayout({
    children,
}: Readonly<{ children: React.ReactNode }>) {
    return <AdminGuard>{children}</AdminGuard>;
}
