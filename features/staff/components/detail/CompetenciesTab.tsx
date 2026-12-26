"use client";

import * as React from "react";
import { AwardIcon } from "lucide-react";

import { DetailGrid, SectionCard } from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import {
    AuditEntries,
    SelectPrompt,
    SelectableCard,
} from "@/features/staff/components/StaffBits";
import { COMPETENCY_STATUS } from "@/features/staff/components/staffStatus";
import type { StaffMember } from "@/features/staff/stubs/staff";
import { formatDate } from "@/lib/format";

/**
 * The Competencies tab: the staff member's competencies, and the details,
 * training and audit log of the one selected.
 */
export function CompetenciesTab({ person }: { person: StaffMember }) {
    const [selectedId, setSelectedId] = React.useState<string | null>(null);
    const selected =
        person.competencies.find(item => item.id === selectedId) ?? null;

    return (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
            <SectionCard title="Competencies">
                {person.competencies.length === 0 ? (
                    <EmptyState
                        icon={AwardIcon}
                        title="No competencies yet"
                        text="Competencies appear here once the staff member completes their training."
                    />
                ) : (
                    <ul className="flex flex-col gap-8">
                        {person.competencies.map(item => (
                            <li key={item.id}>
                                <SelectableCard
                                    selected={item.id === selectedId}
                                    onSelect={() => setSelectedId(item.id)}
                                >
                                    <StatusBadge
                                        status={item.status}
                                        styles={COMPETENCY_STATUS}
                                    />
                                    <span className="flex flex-col gap-1">
                                        <span className="text-foreground text-lg font-semibold">
                                            {item.name}
                                        </span>
                                        <span className="text-muted-foreground text-sm">
                                            {item.description}
                                        </span>
                                    </span>
                                    <span className="text-muted-foreground text-sm">
                                        Achieved
                                    </span>
                                </SelectableCard>
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>

            <div className="flex flex-col gap-6">
                <SectionCard title="Competency details">
                    {selected ? (
                        <div className="flex flex-col gap-5">
                            <div className="flex flex-col gap-2">
                                <StatusBadge
                                    status={selected.status}
                                    styles={COMPETENCY_STATUS}
                                />
                                <p className="text-foreground text-base font-semibold">
                                    {selected.name}
                                </p>
                                <p className="text-muted-foreground text-sm">
                                    {selected.description}
                                </p>
                            </div>
                            <DetailGrid
                                columns={2}
                                items={[
                                    {
                                        label: "Date Achieved",
                                        value: formatDate(selected.achievedOn),
                                    },
                                    {
                                        label: "Expiry Date",
                                        value: formatDate(selected.expiresOn),
                                    },
                                ]}
                            />
                            <div className="flex flex-col gap-2">
                                <p className="text-foreground text-sm font-semibold">
                                    What this competency covers
                                </p>
                                <ul className="text-muted-foreground list-disc pl-5 text-sm">
                                    {selected.covers.map(line => (
                                        <li key={line}>{line}</li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    ) : (
                        <SelectPrompt
                            icon={AwardIcon}
                            title="Select a competency"
                            text="Select a competency from the list to view its details, training and expiry date."
                        />
                    )}
                </SectionCard>

                {selected && (
                    <SectionCard title="Training details">
                        <div className="flex flex-col gap-5">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex flex-col gap-1">
                                    <p className="text-foreground text-base font-semibold">
                                        {selected.training.course}
                                    </p>
                                    <p className="text-muted-foreground text-xs">
                                        {`${selected.training.format} · ${selected.training.minutes} min`}
                                    </p>
                                </div>
                                <Badge tone="success">Completed</Badge>
                            </div>
                            <DetailGrid
                                columns={2}
                                items={[
                                    {
                                        label: "Completed on",
                                        value: formatDate(
                                            selected.training.completedOn,
                                        ),
                                    },
                                    {
                                        label: "Assessment result",
                                        value: `${selected.training.result} · ${selected.training.score}%`,
                                    },
                                ]}
                            />
                        </div>
                    </SectionCard>
                )}

                {person.competencyAudit.length > 0 && (
                    <SectionCard title="Competency audit log">
                        <AuditEntries items={person.competencyAudit} />
                    </SectionCard>
                )}
            </div>
        </div>
    );
}
