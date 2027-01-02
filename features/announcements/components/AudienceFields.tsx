"use client";

import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { SelectField, type SelectOption } from "@/components/form/select-field";
import type { HelperFieldProps } from "@/components/form/types";
import { QueryErrorState } from "@/components/patterns/states";
import { Skeleton } from "@/components/ui/skeleton";
import { useCan } from "@/features/permissions/hooks/useCan";
import { usePlans } from "@/features/plans/hooks/usePlans";
import { tenantsQueries } from "@/features/tenants/api/tenantsQueries";

/*
 * Who receives an announcement: some plans or some tenants (spec 0026). Each
 * list has its own permission, so an admin who may write announcements may not
 * be allowed to read it.
 */

type FieldProps = Omit<HelperFieldProps<string[]>, "label">;

/** The API knows a plan by its code, so one without a code cannot be chosen. */
export function PlansField(props: FieldProps) {
    const { allowed, query, plans } = usePlans();
    return (
        <Picker
            {...props}
            label="Plans"
            placeholder="Select plans"
            allowed={allowed}
            denied="You need access to Subscription and Billing to choose plans."
            query={query}
            // Archived ones too: organisations can still be on them.
            options={plans.flatMap(({ code, name, status }) =>
                code
                    ? [
                          {
                              value: code,
                              label:
                                  status === "ARCHIVED"
                                      ? `${name} (Archived)`
                                      : name,
                          },
                      ]
                    : [],
            )}
        />
    );
}

export function TenantsField(props: FieldProps) {
    const allowed = useCan("TENANT_MANAGEMENT.read");
    const query = useQuery({ ...tenantsQueries.everyone(), enabled: allowed });
    // A deactivated tenant is offered only where it was chosen already.
    const { initialValue = [], value } = props.meta;
    const chosen = [...initialValue, ...value];
    return (
        <Picker
            {...props}
            label="Tenants"
            placeholder="Select tenants"
            allowed={allowed}
            denied="You need access to Tenant Management to choose tenants."
            query={query}
            options={(query.data ?? []).flatMap(({ id, name, status }) => {
                if (status !== "DEACTIVATED")
                    return [{ value: id, label: name }];
                return chosen.includes(id)
                    ? [{ value: id, label: `${name} (Deactivated)` }]
                    : [];
            })}
        />
    );
}

function Picker({
    allowed,
    denied,
    query,
    ...props
}: HelperFieldProps<string[]> & {
    allowed: boolean;
    denied: string;
    query: UseQueryResult<unknown>;
    options: readonly SelectOption[];
    placeholder: string;
}) {
    const what = `the ${props.label.toLowerCase()}`;
    if (!allowed)
        return <p className="text-muted-foreground text-base">{denied}</p>;
    if (query.data !== undefined) return <SelectField multiple {...props} />;
    if (query.isError)
        return (
            <QueryErrorState
                error={query.error}
                onRetry={() => void query.refetch()}
                title={`We could not load ${what}`}
                className="py-6"
            />
        );
    return (
        <div aria-busy="true">
            <span role="status" className="sr-only">{`Loading ${what}`}</span>
            <Skeleton className="h-17 w-full" />
        </div>
    );
}
