import { describe, expect, it } from "vitest";

import { sortableFieldsOf, type DataTableColumn } from "./columns";

// covers: AC-11 (sorting is opt in per column)

type Row = { name: string };

describe("sortableFieldsOf", () => {
    it("returns only the ids of columns that opt in, in order", () => {
        const columns: DataTableColumn<Row>[] = [
            {
                id: "name",
                header: "Name",
                cell: r => r.name,
                enableSorting: true,
            },
            { id: "email", header: "Email", cell: () => null },
            {
                id: "lastActivity",
                header: "Last activity",
                cell: () => null,
                enableSorting: true,
            },
            {
                id: "role",
                header: "Role",
                cell: () => null,
                enableSorting: false,
            },
        ];
        expect(sortableFieldsOf(columns)).toEqual(["name", "lastActivity"]);
    });

    it("returns an empty list when nothing is sortable", () => {
        expect(sortableFieldsOf<Row>([])).toEqual([]);
    });
});
