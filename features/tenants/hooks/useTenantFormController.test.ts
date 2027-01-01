import { describe, expect, it } from "vitest";

import {
    toRecord,
    toRecordInput,
    type TenantFormValues,
} from "@/features/tenants/hooks/useTenantFormController";
import type { Tenant } from "@/features/tenants/types";
import { seedTenants } from "@/mocks/fixtures/tenants";

// covers: spec 0029 AC-5, AC-13 (what the tenant form sends)

/** Ten-1005, and the form as it opens on it. */
const opened = seedTenants()[0].tenant;
const values: TenantFormValues = {
    name: "Lagos HomeCare Specialists",
    organizationType: "DOMICILIARY_CARE",
    subdomain: "lagos-homecare",
    contactName: "Amina Okafor",
    contactEmail: "amina@lagoshomecare.ng",
    contactPhone: "801 234 5678",
    planCode: "ENTERPRISE",
};
const send = (typed: Partial<TenantFormValues>, now: Partial<Tenant> = {}) =>
    toRecordInput({ ...values, ...typed }, opened, { ...opened, ...now });

describe("toRecord", () => {
    it("trims, lowers the subdomain and adds the dial code", () => {
        expect(
            toRecord({
                ...values,
                name: "  Hope Care ",
                subdomain: " Hope-Care ",
                contactEmail: " a@b.test ",
                contactPhone: "0706 789 0123",
            }),
        ).toMatchObject({
            name: "Hope Care",
            subdomain: "hope-care",
            contactEmail: "a@b.test",
            contactPhone: "+2347067890123",
        });
    });

    it("leaves out what is empty", () => {
        const record = toRecord({
            ...values,
            organizationType: null,
            subdomain: "  ",
            contactPhone: "",
        });
        expect(record.organizationType).toBeUndefined();
        expect(record.subdomain).toBeUndefined();
        expect(record.contactPhone).toBeUndefined();
    });
});

describe("toRecordInput", () => {
    it("sends the record as it is when nothing was typed", () => {
        expect(send({})).toEqual({
            name: opened.name,
            organizationType: opened.organizationType,
            subdomain: opened.subdomain,
            contactName: opened.contactName,
            contactEmail: opened.contactEmail,
            contactPhone: opened.contactPhone,
        });
    });

    it("keeps the other admin's change in every field not typed in", () => {
        const theirs = {
            organizationType: "NURSING",
            subdomain: "lagos-care",
            contactName: "Ada Obi",
            contactEmail: "ada@lagoshomecare.ng",
            contactPhone: "+2348099999999",
        };
        expect(send({ name: "Lagos Care" }, theirs)).toEqual({
            name: "Lagos Care",
            ...theirs,
        });
    });

    it("sends this admin's change where both changed one field", () => {
        expect(
            send({ contactName: "Bola Ade" }, { contactName: "Ada Obi" }),
        ).toMatchObject({ contactName: "Bola Ade" });
    });

    it("does not send back a phone that is only the dial code", () => {
        expect(send({}, { contactPhone: "+234" }).contactPhone).toBeUndefined();
    });
});
