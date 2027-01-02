"use client";

import { useQuery } from "@tanstack/react-query";

import { DetailGrid, SectionCard } from "@/components/patterns/page";
import {
    HistoryCard,
    NOT_RECORDED,
} from "@/features/clinical/components/ClinicalBits";
import { styleOf } from "@/features/patients/patientLabels";
import { staffQueries } from "@/features/staff/api/staffQueries";
import { StaffPart, dayOr } from "@/features/staff/components/StaffBits";
import { STAFF_STATUS } from "@/features/staff/components/staffStatus";
import { isCarer, roleLabel } from "@/features/staff/lib/staffRecords";
import type { StaffDetail } from "@/features/staff/types";
import { humanizeEnum } from "@/lib/format";

/** Overview: personal, employment and identity details, and the activity log. */
export function OverviewTab({ person }: { person: StaffDetail }) {
    const { staff } = person;
    const activity = useQuery(staffQueries.activity(staff.id));
    return (
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
            <div className="flex flex-col gap-6">
                <StoppedCard person={person} />
                <SectionCard title="Personal information">
                    <DetailGrid
                        columns={2}
                        items={[
                            {
                                label: "Full name",
                                value: staff.fullName || NOT_RECORDED,
                            },
                            {
                                label: "Email address",
                                value: staff.email || NOT_RECORDED,
                            },
                            {
                                label: "Date of birth",
                                value: dayOr(person.dateOfBirth),
                            },
                            {
                                label: "Phone number",
                                value: person.phone || NOT_RECORDED,
                            },
                            {
                                label: "Gender",
                                value: person.gender
                                    ? humanizeEnum(person.gender)
                                    : NOT_RECORDED,
                            },
                            {
                                label: "Address",
                                value: person.address || NOT_RECORDED,
                            },
                        ]}
                    />
                </SectionCard>

                <SectionCard title="Employment details">
                    <DetailGrid
                        columns={2}
                        items={[
                            {
                                label: "Staff role",
                                value: roleLabel(staff.role),
                            },
                            ...(isCarer(person)
                                ? [
                                      {
                                          label: "Assigned supervisor",
                                          value:
                                              person.supervisorName ||
                                              "Not assigned",
                                      },
                                  ]
                                : []),
                            {
                                label: "Staff type",
                                value: staff.staffTypeName || NOT_RECORDED,
                            },
                            {
                                label: "Pay band",
                                value: staff.payBandName || NOT_RECORDED,
                            },
                            {
                                label: "Employment start date",
                                value: dayOr(person.startDate),
                            },
                            {
                                label: "Date added",
                                value: dayOr(staff.addedAt),
                            },
                            {
                                label: "Status",
                                value: styleOf(STAFF_STATUS, staff.status)
                                    .label,
                            },
                        ]}
                    />
                </SectionCard>

                <SectionCard title="Identity verification">
                    <DetailGrid
                        columns={2}
                        items={[
                            {
                                label: "NIN",
                                value: person.ninMasked || NOT_RECORDED,
                            },
                            {
                                label: "BVN",
                                value: person.bvnMasked || NOT_RECORDED,
                            },
                        ]}
                    />
                </SectionCard>
            </div>

            <StaffPart query={activity} label="the activity log">
                {history => (
                    <HistoryCard title="Activity log" history={history} />
                )}
            </StaffPart>
        </div>
    );
}

/** Why someone is suspended or deactivated. */
function StoppedCard({ person }: { person: StaffDetail }) {
    const { staff, statusChange } = person;
    if (staff.status !== "SUSPENDED" && staff.status !== "DEACTIVATED")
        return null;
    const title =
        staff.status === "SUSPENDED"
            ? "Suspension details"
            : "Deactivation details";
    // The API keeps one change, so a scheduled one hides the earlier reason.
    if (statusChange?.scheduled)
        return (
            <SectionCard title={title}>
                <p className="text-foreground text-sm">
                    The activity log says why this happened.
                </p>
            </SectionCard>
        );
    return (
        <SectionCard title={title}>
            <DetailGrid
                columns={2}
                items={[
                    {
                        label: "Reason",
                        value: statusChange?.reason || NOT_RECORDED,
                    },
                    {
                        label: "Effective date",
                        value: dayOr(statusChange?.effectiveOn),
                    },
                    {
                        label: "Additional details",
                        value: statusChange?.details || NOT_RECORDED,
                    },
                ]}
            />
        </SectionCard>
    );
}
