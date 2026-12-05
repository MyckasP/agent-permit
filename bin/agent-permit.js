#!/usr/bin/env node
import { main } from "../src/cli.js";

main(process.argv.slice(2)).catch((error) => {
  console.error(`agent-permit: ${error.message}`);
  process.exitCode = 2;
});
