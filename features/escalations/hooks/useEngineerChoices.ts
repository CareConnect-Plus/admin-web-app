"use client";

import { useQuery } from "@tanstack/react-query";

import { adminName } from "@/features/admins/adminStatus";
import { adminsQueries } from "@/features/admins/api/adminsQueries";
import { selectUser } from "@/features/auth/reducer/authSlice";
import type { Engineer } from "@/features/escalations/types";
import { useAppSelector } from "@/redux/hook";

/**
 * The active platform admins a ticket can go to. An admin whose role may not
 * list the others can still choose themselves.
 */
export function useEngineerChoices() {
    const admins = useQuery(adminsQueries.active());
    const user = useAppSelector(selectUser);
    const me: Engineer[] = user
        ? [{ id: user.id, name: user.fullName || user.email }]
        : [];
    const engineers: Engineer[] =
        admins.data?.map(admin => ({ id: admin.id, name: adminName(admin) })) ??
        (admins.isError ? me : []);
    return {
        engineers,
        isPending: admins.isPending,
        hint:
            admins.isError && !admins.data
                ? "We could not load the other agents, so only you are listed."
                : undefined,
    };
}
