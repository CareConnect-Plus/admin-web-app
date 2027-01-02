"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";

import {
    dropInvoice,
    financeKeys,
} from "@/features/finance/api/financeQueries";
import { notify } from "@/lib/notify";

/**
 * Goes back to the list once a draft is deleted. The record leaves the cache
 * only after this page has gone, so the page never shows "not found" first.
 */
export function useLeaveInvoice(id: string) {
    const queryClient = useQueryClient();
    const router = useRouter();
    const gone = React.useRef(false);
    React.useEffect(
        () => () => {
            if (gone.current) dropInvoice(queryClient, id);
        },
        [queryClient, id],
    );
    const leave = () => {
        gone.current = true;
        void queryClient.invalidateQueries({
            queryKey: financeKeys.overview("invoices"),
        });
        router.push("/finance/invoices");
    };
    return {
        leave,
        /** Someone else deleted it. */
        deletedElsewhere: () => {
            notify.warning(
                "This draft was deleted",
                "Someone deleted it, so nothing was changed.",
            );
            leave();
        },
    };
}
