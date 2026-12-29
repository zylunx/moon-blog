// Local development must not connect to account-level AI resources.
process.env.MOON_OFFLINE = "1";
process.argv[1] = "astro";
await import("../node_modules/astro/bin/astro.mjs");
