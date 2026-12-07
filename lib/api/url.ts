import { apiConfig } from "@/lib/api/config";

/**
 * The full URL for an API path: the base URL plus the path, with exactly one
 * slash between them (spec 0006 AC-1). MSW handlers build their URLs with it.
 */
export function apiUrl(path: string, baseUrl: string = apiConfig.baseUrl) {
    return `${baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}
