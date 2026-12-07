import { setupWorker } from "msw/browser";

import { mockedHandlers } from "@/mocks/handlers";

/**
 * The browser worker, with the handlers of every mocked group. Loaded only
 * by a dynamic import in `MockGate`, so a build with every group real never
 * ships MSW.
 */
export const worker = setupWorker(...mockedHandlers());
