"use client";

import { StaffFormDialog } from "@/features/staff/components/StaffFormDialog";
import { wait } from "@/features/clinical/components/ClinicalBits";
import type { StaffFormInput } from "@/features/staff/hooks/useStaffFormController";
import type { StaffMember } from "@/features/staff/stubs/staff";
import { notify } from "@/lib/notify";

let nextNumber = 132; // STUB: the server assigns staff codes.

/** STUB: the record the create staff endpoint will return. */
function newStaffMember(input: StaffFormInput): StaffMember {
    const number = String(nextNumber++).padStart(5, "0");
    return {
        id: `staff-${number}`,
        code: `STAFF-${number}`,
        fullName: input.fullName,
        email: input.email,
        avatarUrl: null,
        role: input.role,
        staffTypeId: input.staffTypeId,
        payBandId: input.payBandId,
        supervisorId: input.supervisorId,
        startDate: input.startDate,
        addedAt: new Date().toISOString(),
        // ASSUMED: a new staff member waits on their invitation.
        status: "INVITED",
        dateOfBirth: null,
        phone: null,
        gender: null,
        ninLast4: null,
        bvnLast4: null,
        audit: [
            {
                title: "Profile created",
                detail: "Invitation sent",
                at: new Date().toISOString(),
                by: "Created by: you", // STUB: the signed in admin's name
            },
        ],
        competencies: [],
        competencyAudit: [],
        certificates: [],
        certificateAudit: [],
        wallet: { total: 0, available: 0, pending: 0, paidOut: 0 },
        transactions: [],
        bank: null,
        payout: null,
    };
}

/** Add Staff from the staff list; the new person joins the top of the table. */
export function AddStaffDialog({
    open,
    onOpenChange,
    onAdded,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onAdded: (person: StaffMember) => void;
}) {
    return (
        <StaffFormDialog
            mode="add"
            open={open}
            onOpenChange={onOpenChange}
            onSave={async input => {
                await wait(600); // STUB: becomes the create staff mutation
                onAdded(newStaffMember(input));
                notify.success(
                    "Staff added successfully",
                    "An invitation link has been sent to their email address.",
                );
            }}
        />
    );
}
