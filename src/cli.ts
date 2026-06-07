#!/usr/bin/env node
import { InterfaceSearchService } from "./service.js";

const [command, ...args] = process.argv.slice(2);
const service = new InterfaceSearchService();
await service.initialize();

if (command === "refresh") {
  console.log(JSON.stringify(await service.refreshIndex(true), null, 2));
} else if (command === "search") {
  const query = args.join(" ");
  console.log(JSON.stringify(service.search({ query }), null, 2));
} else {
  console.log("Usage:");
  console.log("  npm run refresh");
  console.log("  npm run search -- <query>");
}
