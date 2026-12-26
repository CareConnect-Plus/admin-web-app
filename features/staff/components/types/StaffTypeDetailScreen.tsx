"use client";

import * as React from "react";
import { notFound } from "next/navigation";
import { ArchiveIcon, ArchiveRestoreIcon, PencilIcon } from "lucide-react";

import { AvatarStack } from "@/components/patterns/avatar-stack";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import {
    DetailGrid,
    PageHeader,
    SectionCard,
} from "@/components/patterns/page";
import { Button } from "@/components/ui/button";
import { wait } from "@/features/clinical/components/ClinicalBits";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import { Can } from "@/features/permissions/components/Can";
import { staffBreadcrumb } from "@/features/staff/components/StaffBits";
import {
    RATE_STATUS,
    STAFF_TYPE_STATUS,
} from "@/features/staff/components/staffStatus";
import { StaffTypeDialog } from "@/features/staff/components/types/StaffTypeDialog";
import { competencyName, findBand } from "@/features/staff/stubs/catalog";
import {
    STAFF_TYPES_STUB,
    findStaffType,
    type StaffType,
} from "@/features/staff/stubs/staffTypes";
import { formatDate, formatMoney } from "@/lib/format";
import { notify } from "@/lib/notify";

const BREADCRUMB = staffBreadcrumb(
    { label: "Staff type", href: "/staff/types" },
    "Staff type detail",
);

/** ASSUMED: the visit duration limit in the Figma example. */
const EXAMPLE = { hours: 3, limit: 2 } as const;

/** "₦2,500 / hour", or a range when several bands are linked. */
function hourlyRate(type: StaffType) {
    const rates = type.payBandIds
        .map(id => findBand(id)?.hourlyRate)
        .filter((rate): rate is number => rate !== undefined)
        .sort((a, b) => a - b);
    if (rates.length === 0) return null;
    const low = rates[0];
    const high = rates[rates.length - 1];
    return low === high
        ? `${formatMoney(low)} / hour`
        : `${formatMoney(low)} to ${formatMoney(high)} / hour`;
}

/**
 * One staff type (spec 0012): its pay band, rate history, assigned staff and
 * earnings policy, with Edit and Archive. UI only: changes stay on this page.
 */
export function StaffTypeDetailScreen({ typeId }: { typeId: string }) {
    const initial = findStaffType(typeId); // STUB: becomes the staff type query
    if (!initial) notFound();
    return <StaffTypeDetail initial={initial} />;
}

function StaffTypeDetail({ initial }: { initial: StaffType }) {
    // STUB: the server's record after each action, kept locally.
    const [type, setType] = React.useState(initial);
    const [editOpen, setEditOpen] = React.useState(false);
    const [archiveOpen, setArchiveOpen] = React.useState(false);
    const titleRef = React.useRef<HTMLHeadingElement>(null);
    const archived = type.status === "ARCHIVED";
    const rate = Math.max(
        ...type.payBandIds.map(id => findBand(id)?.hourlyRate ?? 0),
    );

    return (
        <div className="flex flex-col gap-8">
            <PageHeader
                title={type.name}
                titleRef={titleRef}
                titleAddon={
                    <StatusBadge
                        status={type.status}
                        styles={STAFF_TYPE_STATUS}
                    />
                }
                description={type.description}
                breadcrumb={BREADCRUMB}
                actions={
                    <Can permission="CARE_STAFF.configure">
                        <Button
                            variant="secondary"
                            size="lg"
                            onClick={() => setArchiveOpen(true)}
                        >
                            {archived ? (
                                <ArchiveRestoreIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                />
                            ) : (
                                <ArchiveIcon
                                    data-icon="inline-start"
                                    aria-hidden="true"
                                />
                            )}
                            {archived ? "Restore" : "Archive"}
                        </Button>
                        <Button size="lg" onClick={() => setEditOpen(true)}>
                            <PencilIcon
                                data-icon="inline-start"
                                aria-hidden="true"
                            />
                            Edit
                        </Button>
                    </Can>
                }
            />

            <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
                <div className="flex flex-col gap-6">
                    <SectionCard title="Pay band overview">
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Hourly rate (NGN)",
                                    value: hourlyRate(type),
                                },
                                {
                                    label: "Linked pay bands",
                                    value: type.payBandIds
                                        .map(id => findBand(id)?.name)
                                        .filter(Boolean)
                                        .join(" · "),
                                },
                                {
                                    label: "Effective date",
                                    value: formatDate(type.effectiveFrom),
                                },
                                { label: "Created by", value: type.createdBy },
                                {
                                    label: "Required competencies",
                                    value: type.competencyIds
                                        .map(competencyName)
                                        .join(" · "),
                                },
                            ]}
                        />
                    </SectionCard>

                    <SectionCard title="Rate history">
                        <table className="w-full text-left">
                            <caption className="sr-only">Rate history</caption>
                            <thead>
                                <tr className="border-border text-muted-foreground border-b text-xs font-medium">
                                    <th scope="col" className="h-11 pr-6">
                                        Hourly Rate
                                    </th>
                                    <th scope="col" className="h-11 px-6">
                                        Effective Date
                                    </th>
                                    <th scope="col" className="h-11 px-6">
                                        Status
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {type.rateHistory.map(change => (
                                    <tr
                                        key={change.effectiveFrom}
                                        className="border-border text-foreground border-b last:border-b-0"
                                    >
                                        <td className="h-18 pr-6 tabular-nums">
                                            {formatMoney(change.hourlyRate)}
                                        </td>
                                        <td className="h-18 px-6">
                                            {formatDate(change.effectiveFrom)}
                                        </td>
                                        <td className="h-18 px-6">
                                            <StatusBadge
                                                status={change.status}
                                                styles={RATE_STATUS}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </SectionCard>
                </div>

                <div className="flex flex-col gap-6">
                    <SectionCard title="Assigned staff">
                        <div className="flex flex-col gap-3">
                            <p className="flex flex-col gap-1">
                                <span className="text-foreground text-2xl font-semibold tabular-nums">
                                    {type.carersAssigned}
                                </span>
                                <span className="text-muted-foreground text-sm">
                                    carers assigned to this staff type
                                </span>
                            </p>
                            {type.carersAssigned > 0 && (
                                <AvatarStack
                                    people={type.sample}
                                    total={type.carersAssigned}
                                    max={5}
                                />
                            )}
                        </div>
                    </SectionCard>

                    <SectionCard title="Earnings policy">
                        <div className="flex flex-col gap-5 text-sm">
                            <p className="text-foreground font-semibold">
                                Hourly rate × min(hours elapsed, subscription
                                visit duration limit)
                            </p>
                            <p className="text-foreground">
                                {`Example: ${EXAMPLE.hours} hours elapsed · ${EXAMPLE.limit}-hour limit`}
                                <br />
                                {`${formatMoney(rate)} × ${EXAMPLE.limit} hours = ${formatMoney(rate * EXAMPLE.limit)}`}
                            </p>
                            <p className="text-muted-foreground text-xs">
                                Rate changes take effect from their configured
                                date. Settled earnings remain unchanged.
                            </p>
                        </div>
                    </SectionCard>
                </div>
            </div>

            <StaffTypeDialog
                mode="edit"
                open={editOpen}
                onOpenChange={setEditOpen}
                initialValues={{
                    name: type.name,
                    description: type.description,
                    payBandIds: type.payBandIds,
                    competencyIds: type.competencyIds,
                }}
                takenNames={STAFF_TYPES_STUB.filter(t => t.id !== type.id).map(
                    t => t.name.toLowerCase(),
                )}
                onSave={async input => {
                    await wait(600); // STUB: becomes the update staff type mutation
                    setType(current => ({ ...current, ...input }));
                    notify.success(
                        "Staff type updated",
                        `${input.name} has been saved.`,
                    );
                }}
            />
            <ConfirmDialog
                open={archiveOpen}
                onOpenChange={setArchiveOpen}
                tone={archived ? "info" : "warning"}
                title={archived ? "Restore staff type?" : "Archive staff type?"}
                description={
                    archived
                        ? `${type.name} can be assigned to new staff again.`
                        : `${type.name} keeps its ${type.carersAssigned} existing assignments but can no longer be chosen for new staff.`
                }
                confirmLabel={archived ? "Restore" : "Archive"}
                returnFocusTo={titleRef}
                onConfirm={async () => {
                    await wait(600); // STUB: becomes the archive or restore mutation
                    setType(current => ({
                        ...current,
                        status: archived ? "ACTIVE" : "ARCHIVED",
                    }));
                    notify.success(
                        archived
                            ? "Staff type restored"
                            : "Staff type archived",
                        archived
                            ? `${type.name} is available for new staff.`
                            : `${type.name} is no longer offered for new staff.`,
                    );
                }}
            />
        </div>
    );
}
