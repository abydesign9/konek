// Next 14 passes absent IPC settings to Node worker threads as strings.
// In an isolated build with no IPC server, keep the local incremental cache.
// Never modify a configured port/key pair or the main process.
const { isMainThread } = require("node:worker_threads");
if (!isMainThread && process.env.KONEK_BUILD_THREADS === "1" &&
    process.env.__NEXT_INCREMENTAL_CACHE_IPC_PORT === "undefined" &&
    process.env.__NEXT_INCREMENTAL_CACHE_IPC_KEY === "undefined") {
  delete process.env.__NEXT_INCREMENTAL_CACHE_IPC_PORT;
  delete process.env.__NEXT_INCREMENTAL_CACHE_IPC_KEY;
}
