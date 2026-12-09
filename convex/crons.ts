import { cronJobs } from "convex/server";

import { internal } from "./_generated/api";

const crons = cronJobs();

/** Close rooms with no presence for 5 minutes (waiting / playing / finished). */
crons.interval(
  "sweep idle rooms",
  { minutes: 1 },
  internal.rooms.sweepIdleRoomsJob,
);

export default crons;
