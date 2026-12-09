import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ConfereConfig } from "./config.js";
import { CONFIG_FILE } from "./init.js";
import { TEXTS } from "./texts.js";

const CONFIG_FILES = [CONFIG_FILE, "confere.config.mjs", "confere.config.js"] as const;

/** The default export of `--config`, or of the first `confere.config.*` in `cwd`; `{}` when there is none. */
export async function loadConfig(path: string | undefined, cwd: string): Promise<ConfereConfig> {
  const file = path === undefined ? CONFIG_FILES.map((name) => join(cwd, name)).find(existsSync) : resolve(cwd, path);
  if (file === undefined) {
    return {};
  }

  try {
    const module = (await import(pathToFileURL(file).href)) as { default?: ConfereConfig };
    return module.default ?? {};
  } catch (cause) {
    throw new Error(TEXTS.configNotLoaded(file, cause instanceof Error ? cause.message : String(cause)), { cause });
  }
}
