import { moduleApi } from "@/lib/test/moduleApi";
import { MOCK_CARERS, MOCK_SUPERVISORS } from "@/mocks/fixtures/patients";
import { server } from "@/mocks/node";
import { getMockStore } from "@/mocks/store";

/** Breaks and watches the mocked staff calls. */
export const staffCalls = moduleApi("/staff");

/** May read and change staff, but not staff types. */
export const WRITER = "kyc@careconnect.test";

const [sarah, esther, sola, , grace] = MOCK_CARERS;
/** On a visit now. */
export const SARAH = sarah;
/** Has an upcoming visit, and no one running. */
export const ESTHER = esther;
/** Their bank account is still being checked. */
export const SOLA = sola;
/** No supervisor and no bank account. */
export const GRACE = grace;
/** A supervisor whose deactivation is scheduled for next week. */
export const NNEKA = MOCK_SUPERVISORS[MOCK_SUPERVISORS.length - 1];

/** The mock API's record of one person now. */
export function personNow(id: string) {
    const person = getMockStore().staff.people.find(
        ({ detail }) => detail.staff.id === id,
    );
    if (!person) throw new Error(`No staff member ${id}`);
    return person;
}
export const personNamed = (name: string) =>
    getMockStore().staff.people.find(
        ({ detail }) => detail.staff.fullName === name,
    );

/**
 * Every call to the list's own address, as "GET ?page=0" or "POST ".
 * `staffCalls` leaves that address out, because it has no path.
 */
export function recordListCalls() {
    const calls: string[] = [];
    server.events.on("request:start", ({ request }) => {
        const { pathname, search } = new URL(request.url);
        if (pathname.endsWith("/tenant/staff"))
            calls.push(`${request.method} ${search}`);
    });
    return calls;
}
