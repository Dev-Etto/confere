#!/usr/bin/env node
import { run } from "./run.js";

/** A reader that stops early, such as `| head`, closes the pipe: that is not an error. */
const PIPE_CLOSED = "EPIPE";

process.stdout.on("error", (error: NodeJS.ErrnoException) => {
  if (error.code !== PIPE_CLOSED) {
    throw error;
  }

  process.exit();
});

void run(process.argv.slice(2), {
  cwd: process.cwd(),
  stdout: (text) => process.stdout.write(`${text}\n`),
  stderr: (text) => process.stderr.write(`${text}\n`),
}).then((code) => {
  process.exitCode = code;
});
