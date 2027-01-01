"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PlusIcon } from "lucide-react";

import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import type { DataTableColumn } from "@/components/patterns/data-table";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { DisabledReason } from "@/components/patterns/disabled-reason";
import { Button } from "@/components/ui/button";
import { UserGroupSolidIcon } from "@/features/dashboard/icons";
import { NotYet, StatusBadge } from "@/features/finance/components/FinanceBits";
import {
    patientsMutations,
    patientsQueries,
} from "@/features/patients/api/patientsQueries";
import {
    KeyCell,
    RecordsTable,
    useRecordParams,
} from "@/features/patients/components/detail/RecordsTable";
import {
    DIALOG_FIELD,
    DialogForm,
    FILL_FIRST,
    FormDialog,
} from "@/features/patients/components/FormDialog";
import {
    PatientAction,
    useDialogItem,
} from "@/features/patients/components/PatientBits";
import { useFamilyMemberController } from "@/features/patients/hooks/useFamilyMemberController";
import {
    FAMILY_LIMIT,
    FAMILY_RELATIONSHIPS,
    FAMILY_STATUS,
    optionsOf,
    wordOf,
} from "@/features/patients/patientLabels";
import type {
    FamilyInput,
    FamilyMember,
    PatientDetail,
} from "@/features/patients/types";
import { useCan } from "@/features/permissions/hooks/useCan";
import { humanizeEnum } from "@/lib/format";
import { notify } from "@/lib/notify";

const TABS = [
    { value: "all", label: "All" },
    { value: "registered", label: "Registered" },
    { value: "pending", label: "Pending" },
];
const memberName = (member: FamilyMember) =>
    member.fullName ?? member.email ?? "this person";

const COLUMNS: DataTableColumn<FamilyMember>[] = [
    {
        id: "name",
        header: "Family Member",
        cell: member => <KeyCell>{memberName(member)}</KeyCell>,
    },
    {
        id: "email",
        header: "Email Address",
        cell: member => member.email ?? <NotYet label="No email address" />,
        className: "w-full",
    },
    {
        id: "consent",
        header: "Consent",
        cell: member =>
            member.consentStatus === "CAPTURED" ? "Captured" : "Pending",
    },
    {
        id: "relationship",
        header: "Relationship",
        cell: member =>
            member.relationship ? (
                wordOf(FAMILY_RELATIONSHIPS, member.relationship)
            ) : (
                <NotYet label="Not recorded" />
            ),
    },
    {
        id: "access",
        header: "Access",
        cell: member => (
            <span className="whitespace-nowrap">
                {humanizeEnum(member.accessLevel ?? "VIEW_ONLY")}
            </span>
        ),
    },
    {
        id: "status",
        header: "Invitation Status",
        cell: member => (
            <StatusBadge status={member.status} styles={FAMILY_STATUS} />
        ),
        className: "whitespace-nowrap",
    },
];

/** Family members (Figma node 4458:50691). */
export function FamilyTab({ patient }: { patient: PatientDetail }) {
    const canWrite = useCan("PATIENT_CARE.write");
    const editable = canWrite && patient.careStatus !== "INACTIVE_CARE";
    const [adding, setAdding] = React.useState(false);
    const revoking = useDialogItem<FamilyMember>();
    const topRef = React.useRef<HTMLDivElement>(null);

    const params = useRecordParams("family", TABS);
    const query = useQuery(patientsQueries.family(patient.id));
    const family = query.data ?? [];
    const full =
        family.filter(member => member.status !== "REVOKED").length >=
        FAMILY_LIMIT;
    const queryClient = useQueryClient();
    const inviting = useMutation(
        patientsMutations.inviteFamily(queryClient, patient.id),
    );
    const revocation = useMutation(
        patientsMutations.revokeFamily(queryClient, patient.id),
    );

    const invite = async (input: FamilyInput) => {
        await inviting.mutateAsync(input);
        setAdding(false);
        notify.success(
            "Invitation sent",
            `An invitation link has been sent to ${input.email}.`,
        );
    };

    const revoke = async () => {
        const member = revoking.item;
        if (!member) return;
        await revocation.mutateAsync(member.id);
        notify.success(
            "Access revoked",
            `${memberName(member)} can no longer view this patient's care updates.`,
        );
    };

    const addButton = (
        <Button
            variant="secondary"
            size="sm"
            className="gap-2 font-semibold"
            onClick={() => setAdding(true)}
        >
            <PlusIcon aria-hidden="true" className="size-5" />
            Add family member
        </Button>
    );

    const columns = editable
        ? [
              ...COLUMNS,
              {
                  id: "action",
                  header: "Action",
                  cell: (member: FamilyMember) => (
                      <Button
                          variant="link"
                          className="font-semibold"
                          aria-label={`Revoke access for ${memberName(member)}`}
                          onClick={() => revoking.show(member)}
                      >
                          Revoke access
                      </Button>
                  ),
              },
          ]
        : COLUMNS;

    return (
        <div ref={topRef} tabIndex={-1} className="outline-none">
            <RecordsTable
                params={params}
                query={query}
                label="Family members"
                columns={columns}
                getRowId={member => member.id}
                statusOf={member => member.status}
                actions={
                    <PatientAction patient={patient}>
                        {full ? (
                            <DisabledReason
                                reason={`A patient can have ${FAMILY_LIMIT} family members. Revoke one to add another.`}
                            >
                                {addButton}
                            </DisabledReason>
                        ) : (
                            addButton
                        )}
                    </PatientAction>
                }
                empty={{
                    icon: UserGroupSolidIcon,
                    title: "No family members yet",
                    text: "Invite a family member to let them follow this patient's care updates.",
                }}
            />
            <FormDialog
                open={adding}
                onOpenChange={setAdding}
                title="Add Family Member"
                description="Invite a family member to access this patient’s care updates."
            >
                <FamilyFields
                    takenEmails={family.flatMap(
                        member => member.email?.toLowerCase() ?? [],
                    )}
                    onSave={invite}
                />
            </FormDialog>
            <ConfirmDialog
                open={revoking.open}
                onOpenChange={revoking.setOpen}
                tone="danger"
                title="Revoke family member access?"
                description="Are you sure you want to revoke this family member's access to the patient's profile? They will no longer be able to view the patient's information or access care updates through the app."
                confirmLabel="Revoke Access"
                onConfirm={revoke}
                returnFocusTo={topRef}
            />
        </div>
    );
}

function FamilyFields({
    takenEmails,
    onSave,
}: {
    takenEmails: readonly string[];
    onSave: (input: FamilyInput) => Promise<void>;
}) {
    const { formik, filled } = useFamilyMemberController({
        takenEmails,
        onSave,
    });
    return (
        <DialogForm
            formik={formik}
            submitLabel="Send Invitation"
            blocked={filled ? null : FILL_FIRST}
        >
            <TextField
                label="Full Name"
                placeholder="Enter full name"
                autoComplete="off"
                maxLength={120} // ASSUMED:
                className={DIALOG_FIELD}
                field={formik.getFieldProps("fullName")}
                meta={formik.getFieldMeta("fullName")}
            />
            <TextField
                label="Email Address"
                type="email"
                placeholder="Enter email address"
                autoComplete="off"
                maxLength={254}
                className={DIALOG_FIELD}
                field={formik.getFieldProps("email")}
                meta={formik.getFieldMeta("email")}
            />
            <SelectField
                label="Relationship to Patient"
                placeholder="Select relationship"
                options={optionsOf(FAMILY_RELATIONSHIPS)}
                className={DIALOG_FIELD}
                field={formik.getFieldProps("relationship")}
                meta={formik.getFieldMeta("relationship")}
                helpers={formik.getFieldHelpers("relationship")}
            />
            <div className="bg-muted text-muted-foreground flex flex-col gap-1 rounded-sm px-4 py-2.5 text-sm leading-[normal]">
                <span className="text-foreground font-medium">
                    Access level
                </span>
                <span>
                    View only – Can view permitted patient care updates through
                    the Patient and Family App.
                </span>
            </div>
        </DialogForm>
    );
}
