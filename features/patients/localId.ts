let last = 0;

/** An id for a row that lives only in a form, until the server gives it one. */
export const localId = (prefix: string) => `${prefix}-${++last}`;
