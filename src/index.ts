#!/usr/bin/env node
import { startMcpServer } from "./mcpServer.js";

startMcpServer().catch((error) => {
  console.error(error);
  process.exit(1);
});
