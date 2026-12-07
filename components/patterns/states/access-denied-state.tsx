import { ShieldXIcon } from "lucide-react";

import { StatePanel } from "./empty-state";

type AccessDeniedStateProps = {
    title?: string;
    text?: string;
    className?: string;
};

/**
 * Replaces a data region when the server refuses the admin (a 403). No retry:
 * trying again gives the same answer. The page stays where it is.
 */
function AccessDeniedState({
    title = "You don't have access to this.",
    text = "Ask an admin who manages roles if you need it.",
    className,
}: AccessDeniedStateProps) {
    return (
        <StatePanel
            icon={ShieldXIcon}
            title={title}
            text={text}
            className={className}
        />
    );
}

export { AccessDeniedState };
