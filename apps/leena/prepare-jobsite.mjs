import { cpSync } from "node:fs";

// Keep the generated site isolated from the console's fonts and Next assets.
cpSync("../leena-jobsite/public", "public/jobsite", { recursive: true });
