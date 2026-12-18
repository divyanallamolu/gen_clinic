import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const rootDir = process.cwd();

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      const base = path.join(rootDir, specifier.slice(2));
      const candidates = [
        base,
        `${base}.ts`,
        `${base}.tsx`,
        path.join(base, "index.ts"),
        path.join(base, "index.tsx"),
      ];
      for (const candidate of candidates) {
        if (existsSync(candidate)) {
          return nextResolve(pathToFileURL(candidate).href, context);
        }
      }
    }
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      context.parentURL &&
      context.parentURL.startsWith("file://")
    ) {
      const parentPath = new URL(context.parentURL);
      const parentFile = decodeURIComponent(parentPath.pathname).replace(/^\/([A-Za-z]:)/, "$1");
      const base = path.resolve(path.dirname(parentFile), specifier);
      if (!existsSync(base)) {
        for (const ext of [".ts", ".tsx"]) {
          if (existsSync(`${base}${ext}`)) {
            return nextResolve(pathToFileURL(`${base}${ext}`).href, context);
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});
