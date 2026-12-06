import { defineCloudflareConfig } from "@opennextjs/cloudflare";
// import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";

const config = defineCloudflareConfig({
	// For best results consider enabling R2 caching
	// See https://opennext.js.org/cloudflare/caching for more details
	// incrementalCache: r2IncrementalCache
});

// `opennextjs-cloudflare build` invokes the package "build" script by default,
// which would recurse now that "build" is the OpenNext build. Point it at plain next build.
config.buildCommand = "bun run build:next";

export default config;
