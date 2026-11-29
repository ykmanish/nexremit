// App-wide switches read from the environment.

/** New accounts can only be created when ALLOW_SIGNUPS=true. Off by default. */
export const SIGNUPS_OPEN = process.env.ALLOW_SIGNUPS === "true";
