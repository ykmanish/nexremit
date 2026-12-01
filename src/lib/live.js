import "server-only";
import { EventEmitter } from "node:events";

/*
 * Live updates. Every change publishes an event on its owner's channel; the owner
 * and their investors keep a stream open (/api/live) and refresh their page as
 * soon as one arrives. One server process (pm2), so an in-memory bus is enough;
 * it lives on globalThis so route handlers and Server Actions share it.
 */

const g = globalThis;
if (!g.__remitLive) {
  g.__remitLive = new EventEmitter();
  g.__remitLive.setMaxListeners(0);
}
const bus = g.__remitLive;

export const ownerChannel = (ownerId) => `owner:${Number(ownerId)}`;

/** Tells everyone watching this owner's data that something changed. */
export function notifyChange(ownerId, topic = "data") {
  if (!ownerId) return;
  bus.emit(ownerChannel(ownerId), { topic, at: Date.now() });
}

/** Calls `fn` for each change on the channel. Returns the unsubscribe function. */
export function subscribe(channel, fn) {
  bus.on(channel, fn);
  return () => bus.off(channel, fn);
}
