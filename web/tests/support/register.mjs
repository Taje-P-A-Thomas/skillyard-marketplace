// Lets `node --test` import the app's TypeScript/TSX source directly:
// extensionless relative and `@/` imports resolve to .ts/.tsx, and the source is transpiled
// with the project's own TypeScript.
import { register } from "node:module";

register("./loader.mjs", import.meta.url);
