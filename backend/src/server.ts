import "dotenv/config";
import { createServer } from "node:http";
import { once } from "node:events";
import { app } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./config/database.js";
import { requiredEnv } from "./config/env.js";

async function startServer() {
  requiredEnv("STRIPE_SECRET_KEY");
  await connectDatabase();
  const server = createServer(app);
  const port = process.env.PORT || 5000;
  server.listen(port);
  await once(server, "listening");
  console.log(`Server started on port: ${port}`);

  let closing = false;
  function shutdown() {
    if (closing) return;
    closing = true;
    server.close(async () => {
      try {
        await disconnectDatabase();
      } catch (error) {
        console.error("Failed to disconnect database", error);
        process.exitCode = 1;
      }
    });
  }
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
}

startServer().catch(async (error: unknown) => {
  process.exitCode = 1;
  console.error("Failed to start server", error);
  await disconnectDatabase();
});
