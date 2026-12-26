"use client";

import { DetailGrid, SectionCard } from "@/components/patterns/page";
import { Avatar } from "@/components/ui/avatar";
import { AuditEntries } from "@/features/staff/components/StaffBits";
import { STAFF_STATUS } from "@/features/staff/components/staffStatus";
import {
    STAFF_ROLES,
    findBand,
    isCareRole,
    needsSupervisor,
} from "@/features/staff/stubs/catalog";
import { findStaff, type StaffMember } from "@/features/staff/stubs/staff";
import { findStaffType } from "@/features/staff/stubs/staffTypes";
import { formatDate } from "@/lib/format";

/** "*******7421": only the last four digits are ever shown. */
const masked = (last4: string | null) => (last4 ? `*******${last4}` : null);

/** The Overview tab: personal, employment and identity details, and the audit log. */
export function OverviewTab({ person }: { person: StaffMember }) {
    const supervisor = person.supervisorId
        ? findStaff(person.supervisorId)
        : null;
    const care = isCareRole(person.role);

    return (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
            <div className="flex flex-col gap-6">
                <SectionCard title="Personal information">
                    <DetailGrid
                        columns={2}
                        items={[
                            { label: "Full name", value: person.fullName },
                            { label: "Email address", value: person.email },
                            {
                                label: "Date of birth",
                                value: person.dateOfBirth
                                    ? formatDate(person.dateOfBirth)
                                    : null,
                            },
                            { label: "Phone number", value: person.phone },
                            { label: "Gender", value: person.gender },
                        ]}
                    />
                </SectionCard>

                <SectionCard title="Employment details">
                    <DetailGrid
                        columns={2}
                        items={[
                            {
                                label: "Staff role",
                                value: STAFF_ROLES[person.role],
                            },
                            ...(needsSupervisor(person.role)
                                ? [
                                      {
                                          label: "Assigned supervisor",
                                          value: supervisor ? (
                                              <span className="flex items-center gap-3">
                                                  <Avatar
                                                      name={supervisor.fullName}
                                                      src={supervisor.avatarUrl}
                                                      size="xs"
                                                      decorative
                                                  />
                                                  {supervisor.fullName}
                                              </span>
                                          ) : null,
                                      },
                                  ]
                                : []),
                            ...(care
                                ? [
                                      {
                                          label: "Staff type",
                                          value: findStaffType(
                                              person.staffTypeId,
                                          )?.name,
                                      },
                                      {
                                          label: "Pay band",
                                          value: findBand(person.payBandId)
                                              ?.name,
                                      },
                                      {
                                          label: "Employment start date",
                                          value: person.startDate
                                              ? formatDate(person.startDate)
                                              : null,
                                      },
                                  ]
                                : []),
                            {
                                label: "Verification status",
                                value: STAFF_STATUS[person.status].label,
                            },
                        ]}
                    />
                </SectionCard>

                <SectionCard title="Identity verification">
                    <DetailGrid
                        columns={2}
                        items={[
                            { label: "NIN", value: masked(person.ninLast4) },
                            { label: "BVN", value: masked(person.bvnLast4) },
                        ]}
                    />
                </SectionCard>
            </div>

            <SectionCard title="Profile audit log">
                <AuditEntries items={person.audit} />
            </SectionCard>
        </div>
    );
}
