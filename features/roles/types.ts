import type { Domain, Input, Schema } from "@/lib/api/types";

/*
 * Role Management domain types, built from the wire schemas (spec 0005). The
 * platform (`/sys`) and tenant routes share these schemas. Module keys stay
 * `string` here, so a module the UI does not know still round trips.
 */

export const ROLE_STATUSES = ["ACTIVE", "INACTIVE"] as const;

export type RoleStatus = (typeof ROLE_STATUSES)[number];

export type Person = Domain<Schema<"Person">, "avatarUrl">;

export type AdminsAssigned = Domain<
    Schema<"AdminsAssigned">,
    never,
    { preview: Person[] }
>;

export type ModifiedBy = Domain<Schema<"ModifiedBy">>;

export type ModulePermission = Domain<Schema<"ModulePermission">>;

/** The wire's `Module`: a module the role editor can list. */
export type PermissionModule = Domain<Schema<"Module">>;

export type RoleCard = Domain<
    Schema<"RoleCard">,
    never,
    {
        status: RoleStatus;
        adminsAssigned: AdminsAssigned;
        lastModifiedBy: ModifiedBy | null;
    }
>;

export type RoleDetail = Domain<
    Schema<"RoleDetail">,
    never,
    {
        status: RoleStatus;
        adminsAssigned: AdminsAssigned;
        lastModifiedBy: ModifiedBy | null;
        permissions: ModulePermission[];
    }
>;

export type PermissionInput = Input<Schema<"PermissionInput">>;

export type RoleInput = Input<
    Schema<"RoleInput">,
    { status?: RoleStatus; permissions?: PermissionInput[] }
>;

export type RoleStatusInput = Input<
    Schema<"StatusRequest">,
    { status?: RoleStatus }
>;

/** One admin holding a role, from `GET /roles/{roleId}/users`. */
export type AssignedUser = Domain<Schema<"AssignedUser">, "avatarUrl">;

/**
 * The three stat cards on the roles list. ASSUMED: hand written field names,
 * because the snapshot points `/roles/summary` at the sessions `Summary`
 * schema (spec 0007 follow up). Any field may be missing until that is fixed.
 */
export type RoleSummary = {
    totalRoles?: number;
    assignedUsers?: number;
    activeRoles?: number;
};

/** One module's three flags in the role editor. */
export type MatrixFlags = { read: boolean; write: boolean; configure: boolean };

/** Every module's flags, keyed by module key. */
export type MatrixValues = Record<string, MatrixFlags>;

/**
 * The create and edit form (spec 0007 data model). `matrix` has an entry for
 * every module from `/roles/modules`.
 */
export type RoleFormValues = {
    name: string;
    description: string;
    active: boolean;
    matrix: MatrixValues;
};
