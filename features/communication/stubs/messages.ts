/*
 * STUB: internal messaging until the communication endpoints exist (spec
 * 0015). Shapes follow the Figma Internal Messaging and New Message frames;
 * replace this module with the conversation queries.
 */

export type MessagePerson = {
    id: string;
    name: string;
    /** "Senior carer", "Patient", "Supervisor". */
    role: string;
    email: string;
    avatarUrl: string | null;
    /** Presence: the green dot when online, grey when away. */
    online: boolean;
};

export type ChatMessage = {
    id: string;
    /** "me" is the signed in admin. */
    from: "me" | "them";
    text: string;
    at: string;
};

export type Conversation = {
    id: string;
    person: MessagePerson;
    unread: boolean;
    archived: boolean;
    /** The other person is typing (the Figma loading dots). */
    typing: boolean;
    /** Oldest first. */
    messages: ChatMessage[];
};

/**
 * STUB: message times are set relative to when the page loads, so "2 hrs
 * ago", "Just now" and the day dividers read as in the Figma and stay right
 * when a message is sent. The conversations query returns real times.
 */
const LOADED_AT = Date.now(); // STUB:
const ago = (minutes: number) =>
    new Date(LOADED_AT - minutes * 60_000).toISOString();

export const MESSAGE_MAX = 2000; // ASSUMED: the longest message accepted

// prettier-ignore
export const MESSAGE_PEOPLE: MessagePerson[] = [
    { id: "regina", name: "Regina Nwosu", role: "Supervisor", email: "regina.nwosu@brightcare.ng", avatarUrl: null, online: true }, // STUB:
    { id: "sola", name: "Sola Aderomoye", role: "Patient", email: "sola.aderomoye@mail.ng", avatarUrl: "/stub/avatars/carer-4.jpg", online: true }, // STUB:
    { id: "grace", name: "Grace Okonkwo", role: "Senior carer", email: "grace.okonkwo@brightcare.ng", avatarUrl: "/stub/avatars/carer-2.jpg", online: false }, // STUB:
    { id: "esther", name: "Esther Taiwo", role: "Carer", email: "esther.taiwo@brightcare.ng", avatarUrl: "/stub/avatars/carer-1.jpg", online: true }, // STUB:
    { id: "musa", name: "Musa Ibrahim", role: "Patient", email: "musa.ibrahim@mail.ng", avatarUrl: null, online: false }, // STUB:
    { id: "janet", name: "Janet Adewale", role: "Supervisor", email: "janet.adewale@brightcare.ng", avatarUrl: null, online: false }, // STUB:
    { id: "kemi", name: "Kemi Bankole", role: "Carer", email: "kemi.bankole@brightcare.ng", avatarUrl: "/stub/avatars/carer-3.jpg", online: true }, // STUB:
];

const person = (id: string) => MESSAGE_PEOPLE.find(p => p.id === id)!;

/** The first three people, as the Figma New Message panel suggests them. */
export const SUGGESTED_RECIPIENTS = MESSAGE_PEOPLE.slice(0, 3); // STUB: becomes the suggestions query

type MessageSeed = [from: "me" | "them", text: string, at: string];

function conversation(
    id: string,
    personId: string,
    flags: { unread?: boolean; archived?: boolean; typing?: boolean },
    seeds: MessageSeed[],
): Conversation {
    return {
        id,
        person: person(personId),
        unread: flags.unread ?? false,
        archived: flags.archived ?? false,
        typing: flags.typing ?? false,
        messages: seeds.map(([from, text, at], index) => ({
            id: `${id}-${index + 1}`,
            from,
            text,
            at,
        })),
    };
}

// prettier-ignore
export const CONVERSATIONS_STUB: Conversation[] = [
    conversation("c-grace", "grace", { typing: true }, [
        ["them", "Hi, I need assistance arranging cover for an evening visit. The assigned carer has reported that they won’t be available.", ago(214)], // STUB:
        ["me", "Hello Grace. Please share the patient ID and scheduled visit time so we can look into the replacement.", ago(129)], // STUB:
        ["them", "Patient ID: PAT-00128. The visit is scheduled for 6:00 PM today.", ago(126)], // STUB:
        ["me", "Received. The operations team is checking available carers with the required competencies. We’ll update you once cover is confirmed.", ago(124)], // STUB:
    ]),
    conversation("c-sola", "sola", { unread: true }, [
        ["me", "Good afternoon. Grace will arrive for your evening visit at 6:00 PM.", ago(260)], // STUB:
        ["them", "Thank you. I’ll be ready when Grace arrives.", ago(248)], // STUB:
    ]),
    conversation("c-regina", "regina", {}, [
        ["me", "Can you confirm the patient for tonight’s cover visit?", ago(270)], // STUB:
        ["them", "Patient ID: PAT-00128. The visit is scheduled for 6:00 PM today.", ago(255)], // STUB:
    ]),
    conversation("c-esther", "esther", { unread: true }, [
        ["them", "Good morning, Dr. I’m at the patient’s location, but the check-in isn’t working. It says I’m outside the permitted area.", ago(29 * 60)], // STUB:
    ]),
    conversation("c-janet", "janet", {}, [
        ["them", "The weekly supervision notes for my team are uploaded.", ago(45 * 60 + 18)], // STUB:
        ["me", "Thank you, Janet. I’ll review them this afternoon.", ago(45 * 60)], // STUB:
    ]),
    conversation("c-musa", "musa", { archived: true }, [
        ["them", "Please could my visit on Friday start an hour later?", ago(7 * 24 * 60 + 25)], // STUB:
        ["me", "Done. Your Friday visit now starts at 10:00.", ago(7 * 24 * 60)], // STUB:
    ]),
];

/** The latest message, which the list shows and sorts by. */
export const lastMessage = (c: Conversation) =>
    c.messages[c.messages.length - 1];

/** Newest conversation first. */
export const byLatest = (a: Conversation, b: Conversation) =>
    (lastMessage(b)?.at ?? "").localeCompare(lastMessage(a)?.at ?? "");

/** True when `query` matches the name, role, email or latest message. */
export function matchesConversation(c: Conversation, query: string) {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [
        c.person.name,
        c.person.role,
        c.person.email,
        lastMessage(c)?.text ?? "",
    ].some(value => value.toLowerCase().includes(q));
}

/** True when `query` matches a recipient's name or email. */
export function matchesPerson(p: MessagePerson, query: string) {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
        p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)
    );
}
