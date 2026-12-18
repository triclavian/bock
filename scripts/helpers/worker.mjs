import worker from "../../build/worker.js";
// Protocol fixtures deliberately change the remote response between calls.
export default {
  fetch(req, env = {}, ctx) {
    return worker.fetch(req, { ...env, PROFILE_CACHE_TTL_SECONDS: 0 }, ctx);
  },
};
