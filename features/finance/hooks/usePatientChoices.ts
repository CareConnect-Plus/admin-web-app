"use client";

import { useQuery } from "@tanstack/react-query";

import { pickersQueries } from "@/features/pickers/api/pickersQueries";
import type { PickerOption } from "@/features/pickers/types";

/** The patients to choose from, and always the saved one. */
export function usePatientChoices(saved?: {
    patientId: string | null;
    patientName: string | null;
}) {
    const patients = useQuery(pickersQueries.options("patients"));
    const active = patients.data ?? [];
    const savedOption: PickerOption[] =
        saved?.patientId && !active.some(({ id }) => id === saved.patientId)
            ? [
                  {
                      id: saved.patientId,
                      name: saved.patientName ?? "",
                      detail: null,
                  },
              ]
            : [];
    return {
        options: [...savedOption, ...active],
        placeholder: patients.isPending
            ? "Loading patients…"
            : "Select patient",
        hint: patients.isError
            ? "We could not load the patients. Reload the page to try again."
            : undefined,
    };
}
