/**
 * Lets a plain `node` script import the app's TypeScript modules from lib/.
 *
 * Node can strip TypeScript types itself, but it won't resolve the two things
 * the app's imports rely on — the `@/` path alias from tsconfig.json and
 * extensionless relative imports ("./chroma") — and its default strip-only mode
 * refuses the few constructs that need code generated (lib/audio/hpss.ts uses a
 * parameter property). So: a resolve hook for the first two, and a load hook
 * that runs Node's own `stripTypeScriptTypes` in transform mode. No new
 * dependency.
 *
 *   import "./register-ts.mjs"
 *   const { something } = await import("../lib/…/module.ts")
 *
 * Import it before the first TypeScript import, and import those dynamically:
 * static imports are resolved before this module's body has run.
 */

import { existsSync, readFileSync, statSync } from "node:fs"
import { registerHooks, stripTypeScriptTypes } from "node:module"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = fileURLToPath(new URL("..", import.meta.url))

function existingFile(candidate) {
  for (const option of [
    candidate,
    `${candidate}.ts`,
    `${candidate}.tsx`,
    path.join(candidate, "index.ts"),
  ]) {
    if (existsSync(option) && statSync(option).isFile()) {
      return option
    }
  }
  return null
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    let candidate = null

    if (specifier.startsWith("@/")) {
      candidate = path.join(ROOT, specifier.slice(2))
    } else if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL?.endsWith(".ts")
    ) {
      candidate = fileURLToPath(new URL(specifier, context.parentURL))
    }

    const file = candidate ? existingFile(candidate) : null

    return file
      ? nextResolve(pathToFileURL(file).href, context)
      : nextResolve(specifier, context)
  },
  load(url, context, nextLoad) {
    if (!url.startsWith("file:") || !/\.tsx?$/.test(url)) {
      return nextLoad(url, context)
    }

    const source = readFileSync(fileURLToPath(url), "utf8")

    return {
      format: "module",
      source: stripTypeScriptTypes(source, { mode: "transform", sourceUrl: url }),
      shortCircuit: true,
    }
  },
})
