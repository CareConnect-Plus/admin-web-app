import { useEffect, useState } from "react";

/**
 * The current time, refreshed every `intervalMs`, so relative times such as
 * "2 mins ago" move on even when the data does not change.
 */
export function useNow(intervalMs = 30_000): number {
    const [now, setNow] = useState(() => Date.now());

    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), intervalMs);
        return () => clearInterval(id);
    }, [intervalMs]);

    return now;
}
