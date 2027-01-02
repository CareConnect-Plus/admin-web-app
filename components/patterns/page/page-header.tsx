import * as React from "react";

import { cn } from "@/lib/utils";

import { Breadcrumb, type BreadcrumbItem } from "./breadcrumb";

type PageHeaderProps = {
    /** Renders the page's only h1. */
    title: string;
    /** Sits beside the title, such as a status badge. */
    titleAddon?: React.ReactNode;
    description?: React.ReactNode;
    breadcrumb?: readonly BreadcrumbItem[];
    /** Buttons at the right, such as "Create role". */
    actions?: React.ReactNode;
    /**
     * The h1, for dialogs whose trigger unmounts: pass it as `returnFocusTo`
     * so focus lands on the page title rather than the document. Passing it
     * makes the h1 focusable from code, never by Tab.
     */
    titleRef?: React.Ref<HTMLHeadingElement>;
    className?: string;
};

/** The top of every screen: optional breadcrumb, title, supporting line and actions. */
function PageHeader({
    title,
    titleAddon,
    description,
    breadcrumb,
    actions,
    titleRef,
    className,
}: PageHeaderProps) {
    return (
        <header className={cn("flex flex-col gap-4", className)}>
            {breadcrumb && breadcrumb.length > 0 && (
                <Breadcrumb items={breadcrumb} />
            )}
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 flex-col gap-1">
                    {titleAddon ? (
                        <div className="flex flex-wrap items-center gap-2">
                            <h1
                                ref={titleRef}
                                tabIndex={titleRef ? -1 : undefined}
                                className="text-foreground text-2xl font-semibold break-words"
                            >
                                {title}
                            </h1>
                            {titleAddon}
                        </div>
                    ) : (
                        <h1
                            ref={titleRef}
                            tabIndex={titleRef ? -1 : undefined}
                            className="text-foreground text-2xl font-semibold break-words"
                        >
                            {title}
                        </h1>
                    )}
                    {description && (
                        <p className="text-muted-foreground text-sm">
                            {description}
                        </p>
                    )}
                </div>
                {actions && (
                    <div className="flex max-w-full shrink-0 flex-wrap items-center gap-3">
                        {actions}
                    </div>
                )}
            </div>
        </header>
    );
}

export { PageHeader };
export type { PageHeaderProps };
