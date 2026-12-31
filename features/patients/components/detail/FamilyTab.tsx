"use client";

import * as React from "react";
import { PlusIcon } from "lucide-react";

import { SelectField } from "@/components/form/select-field";
import { TextField } from "@/components/form/text-field";
import type { DataTableColumn } from "@/components/patterns/data-table";
import { ConfirmDialog } from "@/components/patterns/dialogs";
import { Button } from "@/components/ui/button";
import { UserGroupSolidIcon } from "@/features/dashboard/icons";
import { StatusBadge } from "@/features/finance/components/FinanceBits";
import {
    KeyCell,
    RecordsTable,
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
import {
    useFamilyMemberController,
    type FamilyMemberInput,
} from "@/features/patients/hooks/useFamilyMemberController";
import {
    FAMILY_STATUS,
    RELATIONSHIPS,
    textOptions,
} from "@/features/patients/patientLabels";
import { changePatientStub, stubId } from "@/features/patients/stubs/patients";
import type { FamilyMember, Patient } from "@/features/patients/types";
import { useCan } from "@/features/permissions/hooks/useCan";
import { notify } from "@/lib/notify";

const COLUMNS: DataTableColumn<FamilyMember>[] = [
    {
        id: "name",
        header: "Family Member",
        cell: member => <KeyCell>{member.name}</KeyCell>,
    },
    {
        id: "email",
        header: "Email Address",
        cell: member => member.email,
        className: "w-full",
    },
    {
        id: "consent",
        header: "Consent",
        cell: member =>
            member.consent === "CAPTURED" ? "Captured" : "Pending",
    },
    {
        id: "relationship",
        header: "Relationship",
        cell: member => member.relationship,
    },
    {
        id: "access",
        header: "Access",
        cell: () => <span className="whitespace-nowrap">View only</span>,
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
export function FamilyTab({ patient }: { patient: Patient }) {
    const canWrite = useCan("PATIENT_CARE.write");
    const editable = canWrite && patient.status !== "INACTIVE";
    const [adding, setAdding] = React.useState(false);
    const revoking = useDialogItem<FamilyMember>();
    const topRef = React.useRef<HTMLDivElement>(null);

    const invite = async (input: FamilyMemberInput) => {
        await changePatientStub(patient.id, p => ({
            ...p,
            family: [
                ...p.family,
                {
                    ...input,
                    id: stubId("family"),
                    consent: "PENDING",
                    status: "PENDING",
                },
            ],
        })); // STUB: becomes the invite family member mutation
        setAdding(false);
        notify.success(
            "Invitation sent",
            `An invitation link has been sent to ${input.email}.`,
        );
    };

    const revoke = async () => {
        const member = revoking.item;
        if (!member) return;
        await changePatientStub(patient.id, p => ({
            ...p,
            family: p.family.filter(item => item.id !== member.id),
        })); // STUB: becomes the revoke access mutation
        notify.success(
            "Access revoked",
            `${member.name} can no longer view this patient's care updates.`,
        );
    };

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
                          aria-label={`Revoke access for ${member.name}`}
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
                prefix="family"
                label="Family members"
                tabs={[
                    { value: "all", label: "All" },
                    { value: "registered", label: "Registered" },
                    { value: "pending", label: "Pending" },
                ]}
                rows={patient.family}
                columns={columns}
                getRowId={member => member.id}
                statusOf={member => member.status}
                actions={
                    <PatientAction patient={patient}>
                        <Button
                            variant="secondary"
                            size="sm"
                            className="gap-2 font-semibold"
                            onClick={() => setAdding(true)}
                        >
                            <PlusIcon aria-hidden="true" className="size-5" />
                            Add family member
                        </Button>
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
                    takenEmails={patient.family.map(member =>
                        member.email.toLowerCase(),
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
    onSave: (input: FamilyMemberInput) => Promise<void>;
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
                field={formik.getFieldProps("name")}
                meta={formik.getFieldMeta("name")}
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
                options={textOptions(RELATIONSHIPS)}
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
