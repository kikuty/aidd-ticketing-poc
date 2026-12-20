import { serve } from "@hono/node-server";
import { createApp } from "./app.js";

const port = Number(process.env.PORT ?? "3000");

serve({ fetch: createApp().fetch, port }, (info) => {
  console.log(
    JSON.stringify({ time: new Date().toISOString(), level: "info", message: "server started", port: info.port }),
  );
});
