import { studies, guards } from "./data.js";
import { topics } from "./public/local.js";
export { localAnswer } from "./public/local.js";
export const facts = [
  ...topics.map(([, text]) => text),
  ...studies.map(({ ref, columns, rows, note }) =>
    JSON.stringify({ ref, columns, rows, note }),
  ),
  ...guards.map((row) => row.join(" ")),
  "Pages: Overview, Prototypes, Workspace, Engineering, Research, Team. Never invent readings, trials, specifications or individual duties. Identify the report section for numerical claims where given. Browser session logs and uploaded routes are unavailable to you.",
].join("\n");
