import { HttpResponse } from "msw/http";

import { lineAmount, sumAmounts } from "@/features/finance/rules";
import type {
    CollectionReport,
    CollectionRun,
    DeductionDetail,
    DeductionInput,
    DeductionSummary,
    EarningDetail,
    EarningRow,
    EarningsReport,
    EarningsSummary,
    EligibleList,
    Entry,
    FinancePoint,
    FinancePreview,
    InvoiceDetail,
    InvoiceInput,
    InvoiceSummary,
    MandateDetail,
    MandateInput,
    MandateSummary,
    OutcomeInput,
    PayBandDetail,
    PayBandInput,
    PayBandSummary,
    PayoutDetail,
    PayoutStatusInput,
    PayoutSummary,
    PreviewInput,
    RecalculateInput,
    ResolveInput,
    RevenueReport,
    RunResult,
} from "@/features/finance/types";
import { toIsoDate } from "@/lib/format";
import { mockActivity, mockDay } from "@/mocks/fixtures/clinical";
import {
    MOCK_BANKS,
    mockCalculation,
    mockDeduct,
    type MockPayout,
} from "@/mocks/fixtures/finance";
import { apiError, readJson } from "@/mocks/respond";
import { getMockStore } from "@/mocks/store";
import {
    fits,
    found,
    inRange,
    invalid,
    notFound,
    pageOf,
    tenantGroup,
} from "@/mocks/tenantGroup";

/*
 * The mock `finance` group (spec 0010), backed by the mock store. Every line
 * here fakes a backend rule (`STUB:`). Codes the API docs do not name are
 * marked `ASSUMED:`, and so is all message text.
 */

const on = tenantGroup("/api/v1/admin/tenant/finance", "FINANCE");
const finance = () => getMockStore().finance;
const now = () => new Date().toISOString();
const sum = (values: (number | null | undefined)[]) =>
    sumAmounts(values.map(value => value ?? 0));
const patientName = (id: string | undefined) =>
    getMockStore().patients.find(({ detail }) => detail.id === id)?.detail
        .fullName ?? null;
const wrongState = (code: string, message: string) =>
    apiError(409, code, message);

const csv = (rows: (string | number | null)[][]) =>
    new HttpResponse(rows.map(row => row.join(",")).join("\r\n"), {
        headers: { "Content-Type": "text/csv" },
    });

/** Without a range the API answers for this month so far. */
const withMonth = (query: URLSearchParams) => {
    const range = new URLSearchParams(query);
    if (!range.get("from")) range.set("from", `${mockDay(0).slice(0, 8)}01`);
    if (!range.get("to")) range.set("to", mockDay(0));
    return range;
};

// --- Earnings settlement ---

const findEarning = (id: string) =>
    finance().earnings.find(({ earning }) => earning.visitId === id);
const earningRows = (query: URLSearchParams) =>
    finance()
        .earnings.map(({ earning }) => earning)
        .filter(
            row =>
                fits(query, "status", row.status) &&
                inRange(query, row.earnedAt) &&
                found(query, row.visitRef, row.carerName, row.patientName),
        );

const settlementHandlers = [
    on("get", "/settlements", ({ query }) => pageOf(query, earningRows(query))),
    // Before `/:id`, which would also match them.
    on("get", "/settlements/summary", ({ query }): EarningsSummary => {
        const range = withMonth(query);
        const rows = finance()
            .earnings.map(({ earning }) => earning)
            .filter(row => inRange(range, row.earnedAt));
        const net = (status: EarningRow["status"]) =>
            sum(rows.filter(row => row.status === status).map(row => row.net));
        return {
            grossEarnings: sum(rows.map(row => row.gross)),
            totalDeductions: sum(rows.map(row => row.totalDeductions)),
            netCredited: net("SETTLED"),
            onHold: net("DISPUTED"),
            visits: rows.length,
        };
    }),
    on("get", "/settlements/export", ({ query }) =>
        csv([
            ["Visit", "Carer", "Net", "Status"],
            ...earningRows(query).map(row => [
                row.visitRef,
                row.carerName,
                row.net,
                row.status,
            ]),
        ]),
    ),
    on(
        "get",
        "/settlements/:id",
        ({ id }): EarningDetail | Response => findEarning(id) ?? notFound(),
    ),
    on("get", "/settlements/:id/preview", ({ id, query }) => {
        const band = findPayBand(query.get("payBandId") ?? "");
        const detail = findEarning(id);
        if (!detail || !band) return notFound();
        return mockCalculation(
            detail.earning.payableMinutes,
            band.payBand.hourlyRate ?? 0,
        );
    }),
    on("post", "/settlements/:id/recalculate", async context => {
        const { id, request, caller } = context;
        const input = await readJson<RecalculateInput>(request);
        const detail = findEarning(id);
        const band = findPayBand(input.payBandId ?? "");
        if (!detail || !band) return notFound();
        if (!input.note?.trim()) return invalid("Enter a note.");
        Object.assign(detail.earning, {
            ...mockCalculation(
                detail.earning.payableMinutes,
                band.payBand.hourlyRate ?? 0,
            ),
            payBandMissing: false,
            payBandId: band.payBand.id,
            payBandName: band.payBand.name,
        });
        detail.history.unshift(
            mockActivity("RECALCULATED", caller.fullName, now(), input.note),
        );
        return detail;
    }),
    on("post", "/settlements/:id/dispute", async ({ id, request, caller }) => {
        const { reason } = await readJson<{ reason: string }>(request);
        const detail = findEarning(id);
        if (!detail) return notFound();
        if (!reason?.trim()) return invalid("Enter a reason.");
        if (detail.payoutId)
            return wrongState(
                "ALREADY_IN_PAYOUT",
                "This visit is already in a payout.",
            );
        if (detail.earning.status !== "PENDING")
            return wrongState("NOT_PENDING", "This visit is not pending.");
        detail.earning.status = "DISPUTED";
        detail.dispute = {
            source: "ADMIN_HOLD",
            reference: "DSP-00013",
            reason,
            details: null,
            raisedByName: caller.fullName,
            raisedAt: now(),
            amountOnHold: detail.earning.net,
        };
        detail.history.unshift(
            mockActivity("DISPUTED", caller.fullName, now(), reason),
        );
        return detail;
    }),
    on("post", "/settlements/:id/resolve", async ({ id, request, caller }) => {
        const { decision, note } = await readJson<ResolveInput>(request);
        const detail = findEarning(id);
        if (!detail) return notFound();
        if (!decision || !note?.trim())
            return invalid("Choose a decision and enter a note.");
        if (detail.earning.status !== "DISPUTED")
            return wrongState("NOT_DISPUTED", "This visit is not disputed."); // ASSUMED: error code
        detail.earning.status = decision === "RELEASE" ? "PENDING" : "FAILED";
        detail.earning.failureReason =
            decision === "RELEASE" ? null : "REJECTED_BY_ADMIN";
        detail.dispute = null;
        detail.history.unshift(
            mockActivity(
                decision === "RELEASE" ? "RELEASED" : "REJECTED",
                caller.fullName,
                now(),
                note,
            ),
        );
        return detail;
    }),
];

// --- Payouts ---

const findPayout = (id: string) =>
    finance().payouts.find(({ payout }) => payout.id === id);
const payoutDetail = ({
    payout,
    visitIds,
    history,
}: MockPayout): PayoutDetail => ({
    payout,
    visits: finance()
        .earnings.map(({ earning }) => earning)
        .filter(({ visitId }) => visitId && visitIds.includes(visitId)),
    history,
});

/** Pays every pending visit up to `periodEnd`, one payout for each carer. */
function runPayouts(periodEnd: string, by: string): RunResult {
    const due = finance().earnings.filter(
        ({ earning, payoutId }) =>
            earning.status === "PENDING" &&
            !payoutId &&
            toIsoDate(earning.earnedAt ?? now()) <= periodEnd,
    );
    const carers = [...new Set(due.map(({ earning }) => earning.carerId))];
    const result: RunResult = {
        periodEnd,
        created: [],
        total: 0,
        skipped: [],
    };
    for (const carerId of carers) {
        const mine = due.filter(({ earning }) => earning.carerId === carerId);
        const { carerName } = mine[0].earning;
        const amount = sum(mine.map(({ earning }) => earning.net));
        const bank = MOCK_BANKS[carerId ?? ""];
        if (!bank) {
            result.skipped.push({
                carerId,
                carerName,
                amount,
                reason: "NO_BANK_ACCOUNT",
            });
            continue;
        }
        const payout: MockPayout["payout"] = {
            id: crypto.randomUUID(),
            reference: `PAY-2026-00${126 + finance().payouts.length}`,
            carerId,
            carerName,
            amount,
            status: "PENDING",
            frequency: "WEEKLY",
            periodStart: null,
            periodEnd,
            bankName: bank[0],
            accountMasked: bank[1],
            failureReason: null,
            initiatedAt: now(),
            processedAt: null,
        };
        finance().payouts.unshift({
            payout,
            visitIds: mine.flatMap(({ earning }) => earning.visitId ?? []),
            history: [mockActivity("PAYOUT_CREATED", by)],
        });
        for (const detail of mine)
            Object.assign(detail, {
                payoutId: payout.id,
                payoutReference: payout.reference,
                payoutStatus: "PENDING",
            });
        result.created.push(payout);
    }
    result.total = sum(result.created.map(({ amount }) => amount));
    return result;
}

const payoutHandlers = [
    on("get", "/payouts", ({ query }) =>
        pageOf(
            query,
            finance()
                .payouts.map(({ payout }) => payout)
                .filter(
                    row =>
                        fits(query, "status", row.status) &&
                        found(query, row.reference, row.carerName),
                ),
        ),
    ),
    on("get", "/payouts/summary", (): PayoutSummary => {
        const { earnings, payouts } = finance();
        const paid = (status: string) =>
            sum(
                payouts
                    .filter(({ payout }) => payout.status === status)
                    .map(({ payout }) => payout.amount),
            );
        const waiting = earnings.filter(
            ({ earning, payoutId }) =>
                earning.status === "PENDING" && !payoutId,
        );
        return {
            walletBalance: sum(waiting.map(({ earning }) => earning.net)),
            pending: paid("PENDING"),
            paid: paid("PROCESSED"),
            deductions: sum(
                earnings.map(({ earning }) => earning.totalDeductions),
            ),
            onHold: sum(
                earnings
                    .filter(({ earning }) => earning.status === "DISPUTED")
                    .map(({ earning }) => earning.net),
            ),
        };
    }),
    on("post", "/payouts/run", async ({ request, caller }) => {
        const { periodEnd = mockDay(-1) } = await readJson<{
            periodEnd: string;
        }>(request);
        if (periodEnd > mockDay(-1))
            return invalid("Choose yesterday or an earlier day.");
        return runPayouts(periodEnd, caller.fullName);
    }),
    on("get", "/payouts/:id", ({ id }) => {
        const payout = findPayout(id);
        return payout ? payoutDetail(payout) : notFound();
    }),
    on("post", "/payouts/:id/status", async ({ id, request, caller }) => {
        const { status, failureReason } =
            await readJson<PayoutStatusInput>(request);
        const found = findPayout(id);
        if (!found) return notFound();
        if (!status) return invalid("Choose a result.");
        if (status === "FAILED" && !failureReason?.trim())
            return invalid("Enter a reason.");
        if (found.payout.status !== "PENDING")
            return wrongState("NOT_PENDING", "This payout has a result."); // ASSUMED: error code
        const processed = status === "PROCESSED";
        Object.assign(found.payout, {
            status,
            failureReason: failureReason ?? null,
            processedAt: processed ? now() : null,
        });
        for (const detail of finance().earnings) {
            if (detail.payoutId !== id) continue;
            if (processed) {
                detail.earning.status = "SETTLED";
                detail.payoutStatus = status;
                detail.settledAt = now();
            } else
                Object.assign(detail, {
                    payoutId: null,
                    payoutReference: null,
                    payoutStatus: null,
                });
        }
        found.history.unshift(
            mockActivity(
                `PAYOUT_${status}`,
                caller.fullName,
                now(),
                failureReason ?? null,
            ),
        );
        return payoutDetail(found);
    }),
];

// --- Direct debit ---

const findMandate = (id: string) =>
    finance().mandates.find(({ mandate }) => mandate.id === id);
const findCollection = (id: string) => {
    for (const detail of finance().mandates) {
        const collection = detail.collections.find(c => c.id === id);
        if (collection) return { detail, collection };
    }
    return null;
};
/** STUB: due when its next debit day has come and nothing is pending for it. */
const eligible = (): EligibleList => {
    const mandates = finance()
        .mandates.filter(
            ({ mandate }) =>
                mandate.status === "ACTIVE" &&
                mandate.nextDebitOn !== null &&
                mandate.nextDebitOn <= mockDay(0),
        )
        .map(({ mandate }) => ({
            mandateId: mandate.id,
            reference: mandate.reference,
            patientId: mandate.patientId,
            patientName: mandate.patientName,
            amount: mandate.amount,
            dueOn: mandate.nextDebitOn,
        }));
    return { mandates, total: sum(mandates.map(({ amount }) => amount)) };
};
const follow = ({ mandate, collections }: MandateDetail) => {
    mandate.lastCollectionOn = collections[0]?.periodEnd ?? null;
    mandate.lastCollectionStatus = collections[0]?.status ?? null;
};

const mandateHandlers = [
    on("get", "/mandates", ({ query }) =>
        pageOf(
            query,
            finance()
                .mandates.map(({ mandate }) => mandate)
                .filter(
                    row =>
                        fits(query, "status", row.status) &&
                        found(query, row.reference, row.patientName),
                ),
        ),
    ),
    on("get", "/mandates/summary", (): MandateSummary => {
        const { mandates } = finance();
        const all = mandates.flatMap(({ collections }) => collections);
        const total = (status: string) =>
            sum(all.filter(c => c.status === status).map(c => c.amount));
        return {
            activeMandates: mandates.filter(
                ({ mandate }) => mandate.status === "ACTIVE",
            ).length,
            collected: total("SUCCESSFUL"),
            failed: total("FAILED"),
        };
    }),
    on("get", "/mandates/eligible", () => eligible()),
    on("post", "/mandates/run", ({ caller }): CollectionRun | Response => {
        const { mandates, total } = eligible();
        if (mandates.length === 0)
            return wrongState("NOTHING_DUE", "No mandate is due today.");
        for (const { mandateId } of mandates) {
            const detail = findMandate(mandateId ?? "");
            if (!detail) continue;
            detail.collections.unshift({
                id: crypto.randomUUID(),
                periodStart: mockDay(0),
                periodEnd: mockDay(29),
                amount: detail.mandate.amount,
                status: "PENDING",
                attempts: 1,
                failureReason: null,
                invoiceId: null,
                attemptedAt: now(),
                completedAt: null,
            });
            detail.mandate.nextDebitOn = mockDay(30);
            detail.history.unshift(
                mockActivity("COLLECTION_OPENED", caller.fullName),
            );
            follow(detail);
        }
        return { created: mandates.length, total };
    }),
    on("post", "/mandates", async ({ request, caller }) => {
        const input = await readJson<MandateInput>(request);
        if (!input.patientId || !/^\d{10}$/.test(input.accountNumber ?? ""))
            return invalid("Enter a 10 digit account number.");
        const taken = finance().mandates.some(
            ({ mandate }) =>
                mandate.patientId === input.patientId &&
                mandate.status !== "CANCELLED",
        );
        if (taken)
            return wrongState(
                "MANDATE_EXISTS",
                "This patient already has a mandate.",
            );
        const detail: MandateDetail = {
            mandate: {
                id: crypto.randomUUID(),
                reference: `DDM-00${143 + finance().mandates.length}`,
                patientId: input.patientId,
                patientName: patientName(input.patientId),
                amount: input.amount ?? null,
                frequency: input.frequency ?? null,
                bankName: input.bankName ?? null,
                accountName: input.accountName ?? null,
                accountMasked: `******${input.accountNumber?.slice(-4)}`,
                status: "PENDING",
                nextDebitOn: input.firstDebitOn ?? null,
                cancelReason: null,
                cancelledAt: null,
                registeredByName: caller.fullName,
                createdAt: now(),
                lastCollectionOn: null,
                lastCollectionStatus: null,
            },
            collections: [],
            history: [mockActivity("MANDATE_REGISTERED", caller.fullName)],
        };
        finance().mandates.unshift(detail);
        return HttpResponse.json(detail, { status: 201 });
    }),
    on("get", "/mandates/:id", ({ id }) => findMandate(id) ?? notFound()),
    on("post", "/mandates/:id/activate", ({ id, caller }) => {
        const detail = findMandate(id);
        if (!detail) return notFound();
        if (detail.mandate.status !== "PENDING")
            return wrongState("NOT_PENDING", "This mandate is not pending."); // ASSUMED: error code
        detail.mandate.status = "ACTIVE";
        detail.history.unshift(
            mockActivity("MANDATE_ACTIVATED", caller.fullName),
        );
        return detail;
    }),
    on("post", "/mandates/:id/cancel", async ({ id, request, caller }) => {
        const { reason } = await readJson<{ reason: string }>(request);
        const detail = findMandate(id);
        if (!detail) return notFound();
        if (!reason?.trim()) return invalid("Enter a reason.");
        if (detail.mandate.status === "CANCELLED")
            return wrongState("CANCELLED", "This mandate is cancelled."); // ASSUMED: error code
        Object.assign(detail.mandate, {
            status: "CANCELLED",
            cancelReason: reason,
            cancelledAt: now(),
            nextDebitOn: null,
        });
        detail.history.unshift(
            mockActivity("MANDATE_CANCELLED", caller.fullName, now(), reason),
        );
        return detail;
    }),
    on("post", "/collections/:id/result", async ({ id, request, caller }) => {
        const { status, failureReason } = await readJson<OutcomeInput>(request);
        const match = findCollection(id);
        if (!match) return notFound();
        const { detail, collection } = match;
        if (!status) return invalid("Choose a result.");
        if (status === "FAILED" && !failureReason?.trim())
            return invalid("Enter a reason.");
        if (collection.status !== "PENDING")
            return wrongState("NOT_PENDING", "This collection has a result."); // ASSUMED: error code
        Object.assign(collection, {
            status,
            failureReason: failureReason ?? null,
            completedAt: now(),
        });
        follow(detail);
        detail.history.unshift(
            mockActivity(
                `COLLECTION_${status}`,
                caller.fullName,
                now(),
                failureReason ?? null,
            ),
        );
        return detail;
    }),
    on("post", "/collections/:id/retry", ({ id, caller }) => {
        const match = findCollection(id);
        if (!match) return notFound();
        const { detail, collection } = match;
        if (collection.status !== "FAILED")
            return wrongState("NOT_FAILED", "This collection has not failed."); // ASSUMED: error code
        // ASSUMED: a retry waits for a new result.
        Object.assign(collection, {
            status: "PENDING",
            attempts: collection.attempts + 1,
            failureReason: null,
            attemptedAt: now(),
            completedAt: null,
        });
        follow(detail);
        detail.history.unshift(
            mockActivity("COLLECTION_RETRIED", caller.fullName),
        );
        return detail;
    }),
    on("post", "/collections/:id/invoice", ({ id, query, caller }) => {
        const match = findCollection(id);
        if (!match) return notFound();
        const { detail, collection } = match;
        if (collection.status !== "FAILED")
            return wrongState("NOT_FAILED", "This collection has not failed."); // ASSUMED: error code
        const saved = newInvoice(
            {
                patientId: detail.mandate.patientId ?? "",
                periodStart: collection.periodStart ?? mockDay(0),
                periodEnd: collection.periodEnd ?? mockDay(0),
                dueDate: query.get("dueDate") ?? mockDay(7),
                recipient: "PATIENT",
                services: [
                    {
                        type: "Direct debit collection",
                        quantity: 1,
                        unitRate: collection.amount ?? 0,
                    },
                ],
                send: true,
            },
            caller.fullName,
        );
        Object.assign(collection, {
            status: "MOVED_TO_INVOICE",
            invoiceId: saved.invoice.id,
        });
        follow(detail);
        detail.history.unshift(
            mockActivity("MOVED_TO_INVOICE", caller.fullName),
        );
        return detail;
    }),
];

// --- Invoices ---

const findInvoice = (id: string) =>
    finance().invoices.find(({ invoice }) => invoice.id === id);

/** What the form sends, as the record holds it. */
function invoiceParts(input: Partial<InvoiceInput>) {
    const person = getMockStore().patients.find(
        ({ detail }) => detail.id === input.patientId,
    );
    const registered =
        person?.family.filter(({ status }) => status === "REGISTERED") ?? [];
    const member =
        registered.find(({ id }) => id === input.familyMemberId) ??
        registered[0];
    const family = input.recipient === "FAMILY";
    const items = (input.services ?? []).map(
        ({ type = null, quantity = 0, unitRate = 0 }) => ({
            description: type,
            quantity,
            unitPrice: unitRate,
            amount: lineAmount(quantity, unitRate),
        }),
    );
    return {
        noFamily: family && !member,
        row: {
            patientId: input.patientId ?? null,
            patientName: person?.detail.fullName ?? null,
            periodStart: input.periodStart ?? null,
            periodEnd: input.periodEnd ?? null,
            dueDate: input.dueDate ?? null,
            total: sum(items.map(({ amount }) => amount)),
        },
        detail: {
            recipient: input.recipient ?? null,
            recipientName: family
                ? (member?.fullName ?? null)
                : (person?.detail.fullName ?? null),
            contactEmail: family ? (member?.email ?? null) : null,
            items,
        },
    };
}
function newInvoice(input: InvoiceInput, by: string): InvoiceDetail {
    const { row, detail } = invoiceParts(input);
    const saved: InvoiceDetail = {
        invoice: {
            id: crypto.randomUUID(),
            reference: `INV-2026-0${105 + finance().invoices.length}`,
            status: input.send ? "SENT" : "DRAFT",
            createdAt: now(),
            paidAt: null,
            ...row,
        },
        createdByName: by,
        ...detail,
        history: [mockActivity("INVOICE_CREATED", by)],
    };
    finance().invoices.unshift(saved);
    return saved;
}
const noFamilyMember = () =>
    wrongState("NO_FAMILY_MEMBER", "This patient has no family member.");
const notADraft = () =>
    wrongState("NOT_A_DRAFT", "This invoice is no longer a draft.");

const invoiceHandlers = [
    on("get", "/invoices", ({ query }) =>
        pageOf(
            query,
            finance()
                .invoices.map(({ invoice }) => invoice)
                .filter(
                    row =>
                        fits(query, "status", row.status) &&
                        inRange(query, row.createdAt) && // ASSUMED: the date it reads
                        found(query, row.reference, row.patientName),
                ),
        ),
    ),
    on("get", "/invoices/summary", (): InvoiceSummary => {
        const rows = finance().invoices.map(({ invoice }) => invoice);
        const of = (...statuses: string[]) =>
            rows.filter(({ status }) => statuses.includes(status));
        return {
            outstanding: sum(of("SENT", "OVERDUE").map(({ total }) => total)),
            overdue: sum(of("OVERDUE").map(({ total }) => total)),
            paid: sum(of("PAID").map(({ total }) => total)),
            sentCount: of("SENT").length,
            overdueCount: of("OVERDUE").length,
            paidCount: of("PAID").length,
            draftCount: of("DRAFT").length,
        };
    }),
    on("post", "/invoices", async ({ request, caller }) => {
        const input = (await readJson<InvoiceInput>(request)) as InvoiceInput;
        if (invoiceParts(input).noFamily) return noFamilyMember();
        return HttpResponse.json(newInvoice(input, caller.fullName), {
            status: 201,
        });
    }),
    on("get", "/invoices/:id", ({ id }) => findInvoice(id) ?? notFound()),
    on("put", "/invoices/:id", async ({ id, request, caller }) => {
        const saved = findInvoice(id);
        if (!saved) return notFound();
        if (saved.invoice.status !== "DRAFT") return notADraft();
        const input = await readJson<InvoiceInput>(request);
        const { noFamily, row, detail } = invoiceParts(input);
        if (noFamily) return noFamilyMember();
        Object.assign(saved.invoice, row);
        if (input.send) saved.invoice.status = "SENT";
        saved.history.unshift(mockActivity("INVOICE_EDITED", caller.fullName));
        return Object.assign(saved, detail);
    }),
    on("delete", "/invoices/:id", ({ id }) => {
        const saved = findInvoice(id);
        if (!saved) return notFound();
        if (saved.invoice.status !== "DRAFT") return notADraft();
        finance().invoices = finance().invoices.filter(i => i !== saved);
        return new HttpResponse(null, { status: 204 });
    }),
    on("post", "/invoices/:id/send", ({ id, caller }) => {
        const saved = findInvoice(id);
        if (!saved) return notFound();
        if (saved.invoice.status !== "DRAFT") return notADraft();
        saved.invoice.status = "SENT";
        saved.history.unshift(mockActivity("INVOICE_SENT", caller.fullName));
        return saved;
    }),
];

// --- Pay bands ---

const findPayBand = (id: string) =>
    finance().payBands.find(({ payBand }) => payBand.id === id);
const staffTypesOf = (ids: readonly string[]) =>
    getMockStore()
        .staff.types.filter(({ type }) => ids.includes(type.id))
        .map(({ type }) => ({ id: type.id, name: type.name }));
const nameTaken = (name: string | undefined, except?: string) =>
    finance().payBands.some(
        ({ payBand }) =>
            payBand.id !== except &&
            payBand.name.toLowerCase() === name?.trim().toLowerCase(),
    );
const nameInUse = () =>
    wrongState("NAME_IN_USE", "Another pay band has this name.");

const payBandHandlers = [
    on("get", "/pay-bands", ({ query }) =>
        pageOf(
            query,
            finance()
                .payBands.map(({ payBand }) => payBand)
                .filter(
                    row =>
                        fits(query, "status", row.status) &&
                        found(query, row.name),
                ),
        ),
    ),
    on("get", "/pay-bands/summary", (): PayBandSummary => {
        const bands = finance().payBands.map(({ payBand }) => payBand);
        const active = bands.filter(({ status }) => status === "ACTIVE");
        return {
            total: bands.length,
            active: active.length,
            staffTypesCovered: new Set(
                active.flatMap(({ staffTypes }) =>
                    staffTypes.map(({ id }) => id),
                ),
            ).size,
        };
    }),
    on("post", "/pay-bands", async ({ request, caller }) => {
        const input = await readJson<PayBandInput>(request);
        if (nameTaken(input.name)) return nameInUse();
        const effectiveDate = input.effectiveDate ?? mockDay(0);
        const detail: PayBandDetail = {
            payBand: {
                id: crypto.randomUUID(),
                name: input.name ?? "",
                hourlyRate: input.hourlyRate ?? null,
                effectiveDate,
                status: "ACTIVE",
                createdByName: caller.fullName,
                createdAt: now(),
                updatedAt: now(),
                staffAssigned: 0,
                staffTypes: staffTypesOf(input.staffTypeIds ?? []),
            },
            rateHistory: [
                {
                    hourlyRate: input.hourlyRate ?? null,
                    effectiveDate,
                    changedByName: caller.fullName,
                    changedAt: now(),
                    current: effectiveDate <= mockDay(0),
                },
            ],
            earningsPolicy: null,
        };
        finance().payBands.unshift(detail);
        return HttpResponse.json(detail, { status: 201 });
    }),
    on("get", "/pay-bands/:id", ({ id }) => findPayBand(id) ?? notFound()),
    on("put", "/pay-bands/:id", async ({ id, request, caller }) => {
        const input = await readJson<PayBandInput>(request);
        const detail = findPayBand(id);
        if (!detail) return notFound();
        if (nameTaken(input.name, id)) return nameInUse(); // ASSUMED: also when editing
        const { payBand, rateHistory } = detail;
        const current = rateHistory.find(rate => rate.current);
        payBand.name = input.name ?? payBand.name;
        payBand.updatedAt = now();
        if (input.staffTypeIds)
            payBand.staffTypes = staffTypesOf(input.staffTypeIds);
        if (input.hourlyRate !== current?.hourlyRate) {
            const effectiveDate = input.effectiveDate ?? mockDay(0);
            const starts = effectiveDate <= mockDay(0);
            if (starts) {
                if (current) current.current = false;
                payBand.hourlyRate = input.hourlyRate ?? null;
                payBand.effectiveDate = effectiveDate;
            }
            rateHistory.unshift({
                hourlyRate: input.hourlyRate ?? null,
                effectiveDate,
                changedByName: caller.fullName,
                changedAt: now(),
                current: starts,
            });
        }
        return detail;
    }),
    on("post", "/pay-bands/:id/archive", ({ id }) => {
        const detail = findPayBand(id);
        if (!detail) return notFound();
        detail.payBand.status = "ARCHIVED";
        return detail;
    }),
];

// --- Deductions ---

const findDeduction = (id: string) =>
    finance().deductions.find(({ deduction }) => deduction.id === id);
const toEntries = (input: Partial<DeductionInput>): Entry[] =>
    (input.entries ?? []).map(({ name = null, percent = null }) => ({
        name,
        percent,
    }));
const tooHigh = (entries: readonly Entry[]) =>
    sum(entries.map(({ percent }) => percent)) > 100
        ? apiError(
              400,
              "PERCENT_TOO_HIGH",
              "The percentages add up to more than 100%.",
          )
        : null;
/** The part of a set that the form sends. */
const deductionParts = (input: Partial<DeductionInput>, by: string) => ({
    staffTypeId: input.staffTypeId ?? null,
    staffTypeName:
        staffTypesOf(input.staffTypeId ? [input.staffTypeId] : [])[0]?.name ??
        null,
    effectiveDate: input.effectiveDate ?? null,
    entries: toEntries(input),
    status:
        (input.effectiveDate ?? "") > mockDay(0)
            ? ("SCHEDULED" as const)
            : ("ACTIVE" as const),
    modifiedByName: by,
    updatedAt: now(),
});

const deductionHandlers = [
    on("get", "/deductions", ({ query }) =>
        pageOf(
            query,
            finance()
                .deductions.map(({ deduction }) => deduction)
                .filter(
                    row =>
                        fits(query, "status", row.status) &&
                        found(query, row.staffTypeName),
                ),
        ),
    ),
    on("get", "/deductions/summary", (): DeductionSummary => {
        const sets = finance().deductions.map(({ deduction }) => deduction);
        const count = (status: string) =>
            sets.filter(set => set.status === status).length;
        return {
            staffTypesCovered: count("ACTIVE"),
            active: count("ACTIVE"),
            scheduled: count("SCHEDULED"),
            archived: count("ARCHIVED"),
        };
    }),
    on("post", "/deductions/preview", async ({ request }) => {
        const input = await readJson<PreviewInput>(request);
        const gross = input.gross ?? 0;
        const answer: FinancePreview = {
            gross,
            ...mockDeduct(
                gross,
                (input.entries ?? []).map(({ name = null, percent = 0 }) => ({
                    name,
                    percent,
                })),
            ),
        };
        return answer;
    }),
    on("post", "/deductions", async ({ request, caller }) => {
        const input = await readJson<DeductionInput>(request);
        const refused = tooHigh(toEntries(input));
        if (refused) return refused;
        const detail: DeductionDetail = {
            deduction: {
                id: crypto.randomUUID(),
                createdAt: now(),
                ...deductionParts(input, caller.fullName),
            },
            history: [mockActivity("DEDUCTION_CREATED", caller.fullName)],
        };
        finance().deductions.unshift(detail);
        return HttpResponse.json(detail, { status: 201 });
    }),
    on("get", "/deductions/:id", ({ id }) => findDeduction(id) ?? notFound()),
    on("put", "/deductions/:id", async ({ id, request, caller }) => {
        const input = await readJson<DeductionInput>(request);
        const detail = findDeduction(id);
        if (!detail) return notFound();
        const refused = tooHigh(toEntries(input));
        if (refused) return refused;
        Object.assign(detail.deduction, deductionParts(input, caller.fullName));
        detail.history.unshift(
            mockActivity("DEDUCTION_EDITED", caller.fullName),
        );
        return detail;
    }),
    on("post", "/deductions/:id/archive", ({ id, caller }) => {
        const detail = findDeduction(id);
        if (!detail) return notFound();
        detail.deduction.status = "ARCHIVED";
        detail.history.unshift(
            mockActivity("DEDUCTION_ARCHIVED", caller.fullName),
        );
        return detail;
    }),
];

// --- Financial reports ---

/** STUB: the whole range as one month, or no point without any rows. */
const oneMonth = (
    to: string,
    rows: readonly unknown[],
    first: number,
    second: number,
): FinancePoint[] =>
    rows.length > 0 ? [{ date: `${to.slice(0, 8)}01`, first, second }] : [];
const rangeOf = (query: URLSearchParams) => {
    const range = withMonth(query);
    return { range, from: range.get("from")!, to: range.get("to")! };
};
const forPatient = (query: URLSearchParams, id: string | null) =>
    fits(query, "patientId", id);

function revenueReport(query: URLSearchParams): RevenueReport {
    const { range, from, to } = rangeOf(query);
    const rows = finance()
        .invoices.map(({ invoice }) => invoice)
        .filter(
            row =>
                row.status !== "DRAFT" &&
                inRange(range, row.createdAt) &&
                forPatient(query, row.patientId),
        )
        .map(row => {
            const invoiced = row.total ?? 0;
            const collected = row.status === "PAID" ? invoiced : 0;
            return {
                patientId: row.patientId,
                patientName: row.patientName,
                invoices: 1,
                invoiced,
                collected,
                pending: invoiced - collected,
                realizationPercent: collected > 0 ? 100 : 0, // ASSUMED: 0 to 100
                status: collected > 0 ? ("PAID" as const) : ("UNPAID" as const),
            };
        });
    const invoiced = sum(rows.map(row => row.invoiced));
    const collected = sum(rows.map(row => row.collected));
    return {
        from,
        to,
        invoiced,
        collected,
        outstanding: invoiced - collected,
        chart: oneMonth(to, rows, invoiced, collected),
        rows,
    };
}

function earningsReport(query: URLSearchParams): EarningsReport {
    const { range, from, to } = rangeOf(query);
    const mine = finance()
        .earnings.map(({ earning }) => earning)
        .filter(
            row =>
                row.status !== "FAILED" &&
                inRange(range, row.earnedAt) &&
                forPatient(query, row.patientId),
        );
    const rows = [...new Set(mine.map(row => row.carerId))].map(carerId => {
        const visits = mine.filter(row => row.carerId === carerId);
        const settled = visits.filter(row => row.status === "SETTLED");
        return {
            carerId,
            carerName: visits[0].carerName,
            visits: visits.length,
            billableMinutes: visits.reduce(
                (total, row) => total + row.payableMinutes,
                0,
            ),
            gross: sum(visits.map(row => row.gross)),
            deductions: sum(visits.map(row => row.totalDeductions)),
            net: sum(visits.map(row => row.net)),
            paidOut: sum(settled.map(row => row.net)),
            payoutStatus:
                settled.length === 0
                    ? ("UNPAID" as const)
                    : settled.length < visits.length
                      ? ("PARTLY_PAID" as const)
                      : ("PAID" as const),
        };
    });
    const gross = sum(rows.map(row => row.gross));
    const net = sum(rows.map(row => row.net));
    return {
        from,
        to,
        gross,
        deductions: sum(rows.map(row => row.deductions)),
        net,
        chart: oneMonth(to, rows, gross, net),
        rows,
    };
}

function collectionReport(query: URLSearchParams): CollectionReport {
    const { range, from, to } = rangeOf(query);
    const rate = (part: number, whole: number) =>
        whole > 0 ? (part / whole) * 100 : null; // ASSUMED: 0 to 100
    const mine = finance()
        .mandates.filter(({ mandate }) => forPatient(query, mandate.patientId))
        .map(({ mandate, collections }) => ({
            mandate,
            tries: collections.filter(c => inRange(range, c.attemptedAt)),
        }))
        .filter(({ tries }) => tries.length > 0);
    const tries = mine.flatMap(row => row.tries);
    const count = (list: typeof tries, status: string) =>
        list.filter(c => c.status === status).length;
    const successful = count(tries, "SUCCESSFUL");
    const reasons = new Map<string | null, number>();
    for (const { status, failureReason } of tries)
        if (status === "FAILED")
            reasons.set(failureReason, (reasons.get(failureReason) ?? 0) + 1);
    return {
        from,
        to,
        attempts: tries.length,
        successful,
        failed: count(tries, "FAILED"),
        pending: count(tries, "PENDING"),
        successfulVolume: sum(
            tries
                .filter(({ status }) => status === "SUCCESSFUL")
                .map(({ amount }) => amount),
        ),
        successRate: rate(successful, tries.length),
        failureReasons: [...reasons].map(([reason, times]) => ({
            reason,
            count: times,
        })),
        rows: mine.map(({ mandate, tries: own }) => ({
            mandateId: mandate.id,
            reference: mandate.reference,
            patientName: mandate.patientName,
            attempts: own.length,
            successful: count(own, "SUCCESSFUL"),
            failed: count(own, "FAILED"),
            lastFailureReason:
                own.find(({ status }) => status === "FAILED")?.failureReason ??
                null,
            successRate: rate(count(own, "SUCCESSFUL"), own.length),
        })),
    };
}

const reportHandlers = [
    on("get", "/reports/revenue", ({ query }) => revenueReport(query)),
    on("get", "/reports/earnings", ({ query }) => earningsReport(query)),
    on("get", "/reports/collections", ({ query }) => collectionReport(query)),
    on("get", "/reports/:id/export", ({ id, query }) =>
        csv([
            ["Report", "From", "To"],
            [id, query.get("from"), query.get("to")],
        ]),
    ),
];

export const financeHandlers = [
    ...settlementHandlers,
    ...payoutHandlers,
    ...mandateHandlers,
    ...invoiceHandlers,
    ...payBandHandlers,
    ...deductionHandlers,
    ...reportHandlers,
];
