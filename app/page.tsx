import { SignOutButton } from "@/features/auth/components/SignOutButton";

export default function Home() {
    return (
        <main className="flex h-full w-full items-start justify-between gap-4 p-8">
            <h1 className="text-2xl font-semibold">
                Welcome to the CareConnect Admin
            </h1>
            <SignOutButton />
        </main>
    );
}
