import { describe, expect, it } from "vitest";

import { cn } from "./utils";

describe("cn", () => {
    it("joins truthy classes and drops falsy ones", () => {
        expect(cn("a", false && "b", undefined, null, "c")).toBe("a c");
    });

    it("lets a later Tailwind class win over a conflicting earlier one", () => {
        expect(cn("px-3 h-10", "px-4")).toBe("h-10 px-4");
    });

    it("accepts object and array forms", () => {
        expect(cn(["a", { b: true, c: false }])).toBe("a b");
    });
});
