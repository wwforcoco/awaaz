import { defineCloudflareConfig } from "@opennextjs/cloudflare";
// import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";

const config = defineCloudflareConfig({
	// For best results consider enabling R2 caching
	// See https://opennext.js.org/cloudflare/caching for more details
	// incrementalCache: r2IncrementalCache
});

// `opennextjs-cloudflare build` invokes this command to build the Next.js app.
// It must point at `next build` directly — NOT at the `build` script, which is
// `opennextjs-cloudflare build` itself (that would recurse forever).
// See https://opennext.js.org/cloudflare/cli#build-command
config.buildCommand = "bun run build:next";

export default config;
