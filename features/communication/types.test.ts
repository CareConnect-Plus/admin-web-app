import { describe, expect, expectTypeOf, it } from "vitest";

import type { Schema } from "@/lib/api/types";

import type { Chat, ChatMessage } from "./types";

// covers: spec 0005 AC-6 (wire keys) for chats

describe("chat domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<keyof Chat>().toEqualTypeOf<keyof Schema<"Chat">>();
        expectTypeOf<keyof ChatMessage>().toEqualTypeOf<
            keyof Schema<"ChatMessage">
        >();
        expect(true).toBe(true);
    });
});
