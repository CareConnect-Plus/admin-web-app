import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FieldHelperProps, FieldMetaProps } from "formik";
import { useFormik } from "formik";
import { afterEach, describe, expect, it, vi } from "vitest";

import { UploadField } from "@/features/training/components/courses/UploadField";
import {
    uploadProblem,
    type Upload,
} from "@/features/training/hooks/useCourseFormController";

// covers: spec 0031 AC-3 (the proof of address upload)

const upload = (status: Upload["status"]): Upload => ({
    name: "bill.pdf",
    sizeBytes: 1000,
    minutes: null,
    status,
    progress: status === "done" ? 100 : 0,
});

function Proof({ file = null }: { file?: Upload | null }) {
    const formik = useFormik<{ proof: Upload | null }>({
        initialValues: { proof: file },
        onSubmit: () => {},
    });
    return (
        <UploadField
            label="Proof"
            formats={["pdf", "png"]}
            maxMegabytes={1}
            area={{
                title: "Upload bill",
                text: "PNG or PDF",
                above: <p>Accepted documents</p>,
            }}
            field={formik.getFieldProps("proof")}
            meta={formik.getFieldMeta("proof") as FieldMetaProps<Upload | null>}
            helpers={
                formik.getFieldHelpers(
                    "proof",
                ) as FieldHelperProps<Upload | null>
            }
        />
    );
}

const picker = () => screen.getByLabelText<HTMLInputElement>(/^Proof: /);
const pdf = (name: string, size = 10) =>
    new File([new Uint8Array(size)], name, { type: "application/pdf" });

afterEach(() => vi.restoreAllMocks());

describe("UploadField with the tall area", () => {
    it("keeps the area once a file is there, so another can replace it", async () => {
        const user = userEvent.setup();
        render(<Proof file={upload("done")} />);
        expect(screen.getByText("Accepted documents")).toBeVisible();
        expect(screen.getByText("Complete")).toBeVisible();

        await user.upload(picker(), pdf("new.pdf"));
        expect(screen.getByRole("group", { name: "Proof" })).toHaveTextContent(
            "new.pdf",
        );
        expect(screen.queryByText("bill.pdf")).not.toBeInTheDocument();
        expect(await screen.findByText("Complete")).toBeVisible();
    });

    it("keeps the old file when the new one is refused", async () => {
        const user = userEvent.setup();
        render(<Proof file={upload("done")} />);
        await user.upload(picker(), pdf("big.pdf", 1_000_001));
        expect(screen.getByText("big.pdf is larger than 1MB")).toBeVisible();
        expect(screen.getByText("bill.pdf")).toBeVisible();
        expect(picker()).toBeInvalid();
    });

    it("takes a dropped file, and refuses a dropped one of the wrong type", () => {
        render(<Proof />);
        const drop = (name: string) =>
            fireEvent.drop(picker(), { dataTransfer: { files: [pdf(name)] } });
        drop("notes.txt");
        expect(
            screen.getByText("notes.txt is not a PDF, PNG file"),
        ).toBeVisible();
        drop("bill.pdf");
        expect(screen.getByText("Uploading bill.pdf")).toBeInTheDocument();
        expect(screen.queryByText(/is not a/)).not.toBeInTheDocument();
    });

    it("lets the same file be chosen again after it is removed", async () => {
        const user = userEvent.setup();
        render(<Proof />);
        const file = pdf("bill.pdf");
        await user.upload(picker(), file);
        await user.click(
            screen.getByRole("button", { name: "Remove bill.pdf" }),
        );
        expect(picker()).toHaveFocus();
        // A browser fires no change event while the old value is still there.
        expect(picker().value).toBe("");
        await user.upload(picker(), file);
        expect(screen.getByText("bill.pdf")).toBeVisible();
    });

    it("offers to try again when the connection drops", async () => {
        const online = vi
            .spyOn(navigator, "onLine", "get")
            .mockReturnValue(false);
        const user = userEvent.setup();
        render(<Proof />);
        await user.upload(picker(), pdf("bill.pdf"));
        const again = await screen.findByRole("button", { name: "Try again" });
        online.mockReturnValue(true);
        await user.click(again);
        expect(
            await screen.findByText("Complete", {}, { timeout: 3000 }),
        ).toBeVisible();
    });
});

describe("uploadProblem", () => {
    it.each([
        [null, "Add a bill"],
        [upload("uploading"), "Wait for the upload to finish"],
        [upload("failed"), "The upload failed. Try again or remove the file"],
        [upload("done"), null],
    ])("says what is still wrong: %#", (file, problem) => {
        expect(uploadProblem(file, "Add a bill")).toBe(problem);
    });
});
