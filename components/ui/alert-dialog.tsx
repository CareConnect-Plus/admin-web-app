"use client";

import { AlertDialog as AlertDialogPrimitive } from "@base-ui/react/alert-dialog";

/**
 * An alert dialog root. It ignores outside clicks, so the admin has to make
 * a choice. Its parts are the same as the Dialog's, so render
 * `DialogContent`, `DialogTitle` and the rest from `@/components/ui/dialog`
 * inside it.
 */
function AlertDialog(props: AlertDialogPrimitive.Root.Props) {
    return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />;
}

export { AlertDialog };
