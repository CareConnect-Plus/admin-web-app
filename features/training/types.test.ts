import { describe, expectTypeOf, it } from "vitest";

import type {
    CourseDetail,
    CourseRow,
    CourseSummary,
    Material,
    MatrixDetail,
    MatrixRow,
    MatrixSummary,
    Question,
    StaffTypeRef,
    Transcript,
} from "@/features/training/types";
import type { components } from "@/lib/api/openapi";
import type { Schema } from "@/lib/api/types";

// covers: spec 0005 AC-6 (wire keys) for Training & LMS (spec 0030)

type SameKeys<T, Name extends keyof components["schemas"]> = [
    keyof T,
    keyof Schema<Name>,
] extends [keyof Schema<Name>, keyof T]
    ? true
    : false;

describe("training domain types", () => {
    it("keep every wire key", () => {
        expectTypeOf<
            [
                SameKeys<CourseDetail, "CourseDetail">,
                SameKeys<CourseRow, "CourseRow">,
                SameKeys<CourseSummary, "CourseSummary">,
                SameKeys<Material, "Material">,
                SameKeys<MatrixDetail, "MatrixDetail">,
                SameKeys<MatrixRow, "MatrixRow">,
                SameKeys<MatrixSummary, "MatrixSummary">,
                SameKeys<Question, "Question">,
                SameKeys<StaffTypeRef, "TrainingTypeRef">,
                SameKeys<Transcript, "Transcript">,
            ]
        >().toEqualTypeOf<
            [true, true, true, true, true, true, true, true, true, true]
        >();
    });
});
