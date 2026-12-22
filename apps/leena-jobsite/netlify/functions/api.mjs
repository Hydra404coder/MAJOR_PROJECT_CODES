import { handle } from "../../api.js";
export default async function api(request) {
  return handle(request);
}
export const config = {
  path: "/api/*",
  method: "POST",
  rateLimit: {
    windowLimit: 35,
    windowSize: 60,
    aggregateBy: ["ip", "domain"],
    action: "rate_limit",
  },
};
