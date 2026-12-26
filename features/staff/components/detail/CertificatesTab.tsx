"use client";

import * as React from "react";
import { FileTextIcon } from "lucide-react";

import { SectionCard } from "@/components/patterns/page";
import { EmptyState } from "@/components/patterns/states";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import {
    AuditEntries,
    PdfIcon,
    SelectPrompt,
    SelectableCard,
} from "@/features/staff/components/StaffBits";
import { CERTIFICATE_STATUS } from "@/features/staff/components/staffStatus";
import type { Certificate, StaffMember } from "@/features/staff/stubs/staff";
import { formatDate } from "@/lib/format";

/** "Issued 07 Dec 2024 · Expires **07 Dec 2026**" or "· No Expiry". */
function Validity({ certificate }: { certificate: Certificate }) {
    return (
        <>
            {`${certificate.issuer} · Issued ${formatDate(certificate.issuedOn)} · `}
            {certificate.expiresOn ? (
                <>
                    Expires{" "}
                    <strong className="font-semibold">
                        {formatDate(certificate.expiresOn)}
                    </strong>
                </>
            ) : (
                "No Expiry"
            )}
        </>
    );
}

/** A label at the left and its value at the right, as in "Certificate details". */
function Row({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex items-center justify-between gap-4">
            <dt className="text-muted-foreground text-sm">{label}</dt>
            <dd className="text-foreground text-right text-sm font-medium">
                {children}
            </dd>
        </div>
    );
}

/**
 * The Certificates tab: uploaded certificates, and the details and audit log
 * of the one selected.
 */
export function CertificatesTab({ person }: { person: StaffMember }) {
    const [selectedId, setSelectedId] = React.useState<string | null>(null);
    const selected =
        person.certificates.find(item => item.id === selectedId) ?? null;

    return (
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
            <SectionCard title="Certifications">
                {person.certificates.length === 0 ? (
                    <EmptyState
                        icon={FileTextIcon}
                        title="No certificates yet"
                        text="Certificates the staff member uploads during onboarding appear here."
                    />
                ) : (
                    <ul className="flex flex-col gap-8">
                        {person.certificates.map(item => (
                            <li key={item.id}>
                                <SelectableCard
                                    selected={item.id === selectedId}
                                    onSelect={() => setSelectedId(item.id)}
                                >
                                    <span className="flex items-start gap-4">
                                        <PdfIcon />
                                        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                                            <span className="flex items-start justify-between gap-3">
                                                <span className="text-foreground text-base font-semibold">
                                                    {item.name}
                                                </span>
                                                <StatusBadge
                                                    status={item.status}
                                                    styles={CERTIFICATE_STATUS}
                                                />
                                            </span>
                                            <span className="text-muted-foreground text-sm">
                                                <Validity certificate={item} />
                                            </span>
                                            <span className="text-muted-foreground text-sm">
                                                {`${item.fileName} (${item.fileSize} MB)`}
                                            </span>
                                        </span>
                                    </span>
                                </SelectableCard>
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>

            <div className="flex flex-col gap-6">
                <SectionCard title="Certificate details">
                    {selected ? (
                        <dl className="flex flex-col gap-5">
                            <Row label="Status">
                                <StatusBadge
                                    status={selected.status}
                                    styles={CERTIFICATE_STATUS}
                                    dot={false}
                                />
                            </Row>
                            <Row label="Type">{selected.type}</Row>
                            <Row label="Issuing Body">{selected.issuer}</Row>
                            <Row label="Issue / Expiry">
                                {`${formatDate(selected.issuedOn)} → ${
                                    selected.expiresOn
                                        ? formatDate(selected.expiresOn)
                                        : "No expiry"
                                }`}
                            </Row>
                        </dl>
                    ) : (
                        <SelectPrompt
                            icon={FileTextIcon}
                            title="Select a certificate"
                            text="Select a certificate from the list to view its details, validity period, and issuing organization."
                        />
                    )}
                </SectionCard>

                {person.certificateAudit.length > 0 && (
                    <SectionCard title="Certificate audit log">
                        <AuditEntries items={person.certificateAudit} />
                    </SectionCard>
                )}
            </div>
        </div>
    );
}
