import { serve } from "@hono/node-server";
import { createApiApp } from "./app.js";

const port = Number.parseInt(process.env.API_PORT ?? "4000", 10);
const app = createApiApp();

serve({ fetch: app.fetch, port }, (info) => {
  console.log(
    JSON.stringify({
      level: "info",
      service: "@stem/api",
      message: `Listening on http://localhost:${info.port}/v1`,
    }),
  );
});
