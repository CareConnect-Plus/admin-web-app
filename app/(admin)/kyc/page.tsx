import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "KYC queue",
};

/** Placeholder that proves the route guard. Feature 7 replaces the body. */
export default function KycPage() {
    return (
        <main className="flex h-full w-full flex-col gap-4 p-8">
            <h1 className="text-2xl font-semibold">KYC queue</h1>
        </main>
    );
}
