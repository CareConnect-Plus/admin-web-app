import Image from "next/image";

import { cn } from "@/lib/utils";

type BrandLogoProps = {
    /** `md` is the split layout size (148 by 46), `lg` the card size (199 by 62). */
    size?: "md" | "lg";
    className?: string;
};

const SIZES = {
    md: { width: 148, height: 46 },
    lg: { width: 199, height: 62 },
} as const;

/** The CareConnect logo, exported from Figma. Its alt text names the product. */
function BrandLogo({ size = "md", className }: BrandLogoProps) {
    return (
        <Image
            src="/brand/careconnect-logo.svg"
            alt="CareConnect"
            unoptimized
            // Often the largest thing above the fold on the auth screens.
            loading="eager"
            {...SIZES[size]}
            className={cn("shrink-0", className)}
        />
    );
}

export { BrandLogo };
