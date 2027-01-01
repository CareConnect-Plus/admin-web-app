/**
 * Builds a CSV from rows and starts a download in the browser. Used by the
 * finance "Export" buttons while the export endpoints do not exist: it exports
 * the rows the screen holds (the stub), so the button already does something
 * real. Values are quoted, quotes doubled, and a leading `=`, `+`, `-` or `@`
 * is prefixed with `'` so a spreadsheet never runs a cell as a formula.
 */
export type CsvColumn<Row> = {
    header: string;
    value: (row: Row) => string | number | null | undefined;
};

function escapeCell(value: string | number | null | undefined) {
    if (value === null || value === undefined) return '""';
    let text = String(value);
    if (/^[=+\-@]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv<Row>(
    columns: readonly CsvColumn<Row>[],
    rows: readonly Row[],
) {
    const header = columns.map(column => escapeCell(column.header)).join(",");
    const lines = rows.map(row =>
        columns.map(column => escapeCell(column.value(row))).join(","),
    );
    return [header, ...lines].join("\r\n");
}

export function downloadCsv<Row>(
    filename: string,
    columns: readonly CsvColumn<Row>[],
    rows: readonly Row[],
) {
    downloadBlob(
        filename,
        new Blob([toCsv(columns, rows)], { type: "text/csv;charset=utf-8" }),
    );
}

/** Starts a browser download of a file the app holds, such as an export. */
export function downloadBlob(filename: string, blob: Blob) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}
