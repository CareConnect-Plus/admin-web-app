"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { FileTextIcon } from "lucide-react";

import { DetailGrid, SectionCard } from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { Badge } from "@/components/ui/badge";
import {
    NOT_RECORDED,
    StateBadge,
} from "@/features/clinical/components/ClinicalBits";
import { staffQueries } from "@/features/staff/api/staffQueries";
import {
    SelectPrompt,
    SelectableCard,
    StaffPart,
    dayOr,
} from "@/features/staff/components/StaffBits";
import { REVIEW_STATUS } from "@/features/staff/components/staffStatus";
import { formatFileSize } from "@/features/staff/lib/staffRecords";
import type { Certificate, StaffDetail } from "@/features/staff/types";

/** Certificates: what was uploaded, and the details of one. View only. */
export function CertificatesTab({ person }: { person: StaffDetail }) {
    const query = useQuery(staffQueries.certificates(person.staff.id));
    return (
        <StaffPart query={query} label="the certificates">
            {items => <Certificates items={items} />}
        </StaffPart>
    );
}

const Badges = ({ item }: { item: Certificate }) => (
    <span className="flex flex-wrap items-center gap-2">
        {item.reviewStatus ? (
            <StateBadge styles={REVIEW_STATUS} value={item.reviewStatus} />
        ) : (
            <Badge tone="neutral">Not reviewed</Badge>
        )}
        {item.expired && <Badge tone="danger">Expired</Badge>}
    </span>
);

/** "first-aid.pdf (1.1 MB)", with whichever of the two is known. */
const fileOf = ({ fileName, sizeBytes }: Certificate) => {
    const size =
        typeof sizeBytes === "number" ? formatFileSize(sizeBytes) : null;
    if (fileName && size) return `${fileName} (${size})`;
    return fileName || size || NOT_RECORDED;
};

function Certificates({ items }: { items: Certificate[] }) {
    const [selectedId, setSelectedId] = React.useState<string | null>(null);
    const selected = items.find(({ id }) => id === selectedId);
    return (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
            <SectionCard
                title="Certificates"
                description={
                    items.length > 0
                        ? "The files cannot be opened here yet."
                        : undefined
                }
            >
                {items.length === 0 ? (
                    <EmptyState
                        icon={FileTextIcon}
                        title="No certificates yet"
                        text="Certificates this person uploads appear here."
                    />
                ) : (
                    <ul className="flex flex-col gap-4">
                        {items.map(item => (
                            <li key={item.id}>
                                <SelectableCard
                                    selected={item.id === selectedId}
                                    onSelect={() => setSelectedId(item.id)}
                                >
                                    <span className="flex items-start gap-4">
                                        <span
                                            aria-hidden="true"
                                            className="bg-info-tint text-info flex size-10 shrink-0 items-center justify-center rounded-lg"
                                        >
                                            <FileTextIcon className="size-5" />
                                        </span>
                                        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                                            <span className="flex flex-wrap items-start justify-between gap-3">
                                                <span className="text-foreground text-base font-semibold">
                                                    {item.title}
                                                </span>
                                                <Badges item={item} />
                                            </span>
                                            <span className="text-muted-foreground text-sm">
                                                {item.expiresOn
                                                    ? `${item.expired ? "Expired" : "Expires"} ${dayOr(item.expiresOn)}`
                                                    : "No expiry"}
                                            </span>
                                            <span className="text-muted-foreground text-sm wrap-anywhere">
                                                {fileOf(item)}
                                            </span>
                                        </span>
                                    </span>
                                </SelectableCard>
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>

            <SectionCard title="Certificate details">
                {selected ? (
                    <div className="flex flex-col gap-5">
                        <Badges item={selected} />
                        <DetailGrid
                            columns={1}
                            items={[
                                { label: "Title", value: selected.title },
                                { label: "Type", value: selected.type },
                                {
                                    label: "Issuing body",
                                    value: selected.issuingBody || NOT_RECORDED,
                                },
                                {
                                    label: "Certificate number",
                                    value:
                                        selected.certificateNumber ||
                                        NOT_RECORDED,
                                },
                                {
                                    label: "Issued on",
                                    value: dayOr(selected.issuedOn),
                                },
                                {
                                    label: "Expires on",
                                    value: dayOr(
                                        selected.expiresOn,
                                        "No expiry",
                                    ),
                                },
                                { label: "File", value: fileOf(selected) },
                            ]}
                        />
                    </div>
                ) : (
                    <SelectPrompt
                        icon={FileTextIcon}
                        title="Select a certificate"
                        text="Select a certificate from the list to view its details, dates and issuing body."
                    />
                )}
            </SectionCard>
        </div>
    );
}
