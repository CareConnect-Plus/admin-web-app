"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { AwardIcon } from "lucide-react";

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
import { COMPETENCY_STATUS } from "@/features/staff/components/staffStatus";
import type { Competency, StaffDetail } from "@/features/staff/types";

/** Competencies: what this person holds, and the details of one. View only. */
export function CompetenciesTab({ person }: { person: StaffDetail }) {
    const query = useQuery(staffQueries.competencies(person.staff.id));
    return (
        <StaffPart query={query} label="the competencies">
            {items => <Competencies items={items} />}
        </StaffPart>
    );
}

const Badges = ({ item }: { item: Competency }) => (
    <span className="flex flex-wrap items-center gap-2">
        <StateBadge styles={COMPETENCY_STATUS} value={item.status} />
        {item.required && <Badge tone="info">Required</Badge>}
    </span>
);

function Competencies({ items }: { items: Competency[] }) {
    const [selectedId, setSelectedId] = React.useState<string | null>(null);
    const selected = items.find(({ id }) => id === selectedId);
    return (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
            <SectionCard title="Competencies">
                {items.length === 0 ? (
                    <EmptyState
                        icon={AwardIcon}
                        title="No competencies yet"
                        text="Competencies appear here once they are recorded for this person."
                    />
                ) : (
                    <ul className="flex flex-col gap-4">
                        {items.map(item => (
                            <li key={item.id}>
                                <SelectableCard
                                    selected={item.id === selectedId}
                                    onSelect={() => setSelectedId(item.id)}
                                >
                                    <Badges item={item} />
                                    <span className="flex flex-col gap-1">
                                        <span className="text-foreground text-lg font-semibold">
                                            {item.title}
                                        </span>
                                        {item.description && (
                                            <span className="text-muted-foreground text-sm">
                                                {item.description}
                                            </span>
                                        )}
                                    </span>
                                    <span className="text-muted-foreground text-sm">
                                        {`Achieved ${dayOr(item.achievedAt, "date not recorded")} · Expires ${dayOr(item.expiresAt, "date not recorded")}`}
                                    </span>
                                </SelectableCard>
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>

            <SectionCard title="Competency details">
                {selected ? (
                    <div className="flex flex-col gap-5">
                        <div className="flex flex-col gap-2">
                            <Badges item={selected} />
                            <p className="text-foreground text-base font-semibold">
                                {selected.title}
                            </p>
                            {selected.required && (
                                <p className="text-muted-foreground text-sm">
                                    Their staff type requires this.
                                </p>
                            )}
                        </div>
                        <DetailGrid
                            columns={2}
                            items={[
                                {
                                    label: "Date achieved",
                                    value: dayOr(selected.achievedAt),
                                },
                                {
                                    label: "Expiry date",
                                    value: dayOr(selected.expiresAt),
                                },
                            ]}
                        />
                        <DetailGrid
                            columns={1}
                            items={[
                                {
                                    label: "Details",
                                    value: selected.details || NOT_RECORDED,
                                },
                            ]}
                        />
                    </div>
                ) : (
                    <SelectPrompt
                        icon={AwardIcon}
                        title="Select a competency"
                        text="Select a competency from the list to view its details and dates."
                    />
                )}
            </SectionCard>
        </div>
    );
}
