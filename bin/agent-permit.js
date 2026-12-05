#!/usr/bin/env node
import { main } from "../src/cli.js";

// A report piped into `head` closes stdout early. That is not an error.
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
  throw error;
});

main(process.argv.slice(2)).catch((error) => {
  console.error(`agent-permit: ${error.message}`);
  process.exitCode = 2;
});
