import { setupServer } from "msw/node";

import { mockedHandlers } from "@/mocks/handlers";

/** The Node server for Vitest. App code never imports this file. */
export const server = setupServer(...mockedHandlers());
