import { isAccessDenied, type ApiClientError } from "@/lib/api/errors";

import { AccessDeniedState } from "./access-denied-state";
import { ErrorState } from "./error-state";

type QueryErrorStateProps = {
    /** The failed query's `error`. */
    error: ApiClientError;
    /** The failed query's `refetch`. */
    onRetry: () => void;
    title?: string;
    className?: string;
};

/**
 * The one component a screen renders in place of a failed query's data (spec
 * 0006 AC-10). A 403 or `PERMISSION_DENIED` shows access denied with no retry;
 * anything else shows the error panel with Retry.
 */
function QueryErrorState({
    error,
    onRetry,
    title,
    className,
}: QueryErrorStateProps) {
    if (isAccessDenied(error)) {
        return <AccessDeniedState className={className} />;
    }
    return (
        <ErrorState
            onRetry={() => onRetry()}
            title={title}
            text={error.message}
            className={className}
        />
    );
}

export { QueryErrorState };
