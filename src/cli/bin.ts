#!/usr/bin/env node
// Executable entry point for the CLI (`bun run cli` / the package `bin`).
//
// Kept separate from ./index.ts on purpose: a `require.main === module` guard
// does not survive bundling to ESM (it compiles to `undefined == undefined`,
// which is always true), so the library bundle would run the CLI against the
// importing program's argv.
import { CommanderError } from "commander";
import cli from "./cli";

cli(process.argv).catch((err: unknown) => {
  if (err instanceof CommanderError) {
    // Commander has already printed the usage error / help text.
    process.exitCode = err.exitCode;
    return;
  }
  console.error(err instanceof Error ? err.message : err);
  process.exitCode = 1;
});
