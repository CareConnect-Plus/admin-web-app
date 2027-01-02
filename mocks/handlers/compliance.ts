import { HttpResponse } from "msw/http";

import { latestReportEnd } from "@/features/compliance/rules";
import {
    REPORT_SCOPE_KEYS,
    type ConsentSummary,
    type ReportInput,
    type ReportRun,
} from "@/features/compliance/types";
import { toIsoDate } from "@/lib/format";
import { mockReportId } from "@/mocks/fixtures/compliance";
import { readJson } from "@/mocks/respond";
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
 * The mock `compliance` group (spec 0013), backed by the mock store. Every line
 * here fakes a backend rule (`STUB:`). The API docs name no errors for these
 * endpoints, so every status, code and message is ASSUMED:.
 */

const on = tenantGroup("/api/v1/admin/tenant/compliance", "COMPLIANCE");
const compliance = () => getMockStore().compliance;

const consentRows = (query: URLSearchParams) =>
    compliance()
        .consents.map(({ event }) => event)
        .filter(
            row =>
                fits(query, "event", row.event) &&
                fits(query, "code", row.code) &&
                fits(query, "method", row.method) &&
                inRange(query, row.at) &&
                // ASSUMED: the fields a search looks in.
                found(
                    query,
                    row.reference,
                    row.patientName,
                    row.patientCode,
                    row.by,
                ),
        );

const cell = (value: string | null) =>
    `"${(value ?? "").replaceAll('"', '""')}"`;
const csv = (rows: (string | null)[][]) =>
    new HttpResponse(rows.map(row => row.map(cell).join(",")).join("\r\n"), {
        headers: { "Content-Type": "text/csv" },
    });

/** A one page PDF with one line of plain text. */
function pdf(text: string) {
    const draw = `BT /F1 14 Tf 60 760 Td (${text}) Tj ET`;
    const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ];
    let body = "%PDF-1.4\n";
    const offsets = objects.map((object, index) => {
        const offset = body.length;
        body += `${index + 1} 0 obj\n${object}\nendobj\n`;
        return `${String(offset).padStart(10, "0")} 00000 n \n`;
    });
    const size = objects.length + 1;
    const xref = `xref\n0 ${size}\n0000000000 65535 f \n${offsets.join("")}trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${body.length}\n%%EOF`;
    return new HttpResponse(body + xref, {
        headers: { "Content-Type": "application/pdf" },
    });
}

/** Why a report cannot be made, or null. */
function problemWith({ scopes, format, from, to }: Partial<ReportInput>) {
    if (!scopes?.length || !scopes.every(s => REPORT_SCOPE_KEYS.includes(s)))
        return "Select at least one report scope.";
    if (format !== "CSV" && format !== "PDF") return "Choose CSV or PDF.";
    if (!from || !to || from > to || to > toIsoDate(new Date()))
        return "Choose a valid period.";
    if (to > latestReportEnd(from)) return "The period can be at most 2 years.";
    return null;
}

export const complianceHandlers = [
    on("get", "/consents", ({ query }) => pageOf(query, consentRows(query))),
    // Before `/:id`, which would also match them.
    on("get", "/consents/summary", (): ConsentSummary => {
        const rows = compliance().consents.map(({ event }) => event);
        return {
            totalEvents: rows.length,
            // ASSUMED: consents that are active now.
            activeGrants: rows.filter(
                row => row.event === "GRANTED" && row.status === "ACTIVE",
            ).length,
            withdrawals: rows.filter(row => row.event === "WITHDRAWN").length,
        };
    }),
    on("get", "/consents/export", ({ query }) =>
        csv([
            ["Reference", "Patient", "Timestamp", "Consent type", "Event"],
            ...consentRows(query).map(row => [
                row.reference,
                row.patientName,
                row.at,
                row.category,
                row.event,
            ]),
        ]),
    ),
    on(
        "get",
        "/consents/:id",
        ({ id }) =>
            compliance().consents.find(({ event }) => event.id === id) ??
            notFound(),
    ),

    on("get", "/reports", ({ query }) => pageOf(query, compliance().reports)),
    on("post", "/reports", async ({ request, caller }) => {
        const input = await readJson<ReportInput>(request);
        const problem = problemWith(input);
        if (problem) return invalid(problem);
        const { reports } = compliance();
        const run: ReportRun = {
            id: mockReportId(reports.length + 1),
            generatedAt: new Date().toISOString(),
            generatedByName: caller.fullName,
            scopes: input.scopes!,
            periodStart: input.from!,
            periodEnd: input.to!,
            format: input.format!,
        };
        reports.unshift(run);
        return HttpResponse.json(run, { status: 201 });
    }),
    on("get", "/reports/:id/download", ({ id }) => {
        const run = compliance().reports.find(report => report.id === id);
        if (!run) return notFound();
        const title = `NDPR report ${run.periodStart} to ${run.periodEnd}`;
        return run.format === "PDF"
            ? pdf(title)
            : csv([[title], ["Scope"], ...run.scopes.map(scope => [scope])]);
    }),
];
