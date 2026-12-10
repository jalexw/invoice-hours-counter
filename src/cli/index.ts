// Library entry point: importing this module must never run the CLI.
// The executable entry point lives in ./bin.ts.
import cli from "./cli";

export default cli;
export * from "./cli";
export type * from "./cli";
