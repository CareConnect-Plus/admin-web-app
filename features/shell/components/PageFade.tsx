"use client";

import { motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";

/**
 * Fades the page content in on each navigation (moved here from the root
 * `app/template.tsx`, spec 0004 AC-14a), so only the content remounts and
 * the sidebar, header and any open menu keep their state. No fade under
 * reduced motion.
 */
export function PageFade({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const reduceMotion = useReducedMotion();

    if (reduceMotion) return <div key={pathname}>{children}</div>;

    return (
        <motion.div
            key={pathname}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ ease: "easeInOut", duration: 0.75 }}
        >
            {children}
        </motion.div>
    );
}
