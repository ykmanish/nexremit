import { cookies } from "next/headers";
import { collections } from "@/lib/mongo";
import { SESSION_COOKIE, decrypt } from "@/lib/session";
import { ownerChannel, subscribe } from "@/lib/live";

const HEARTBEAT_MS = 20_000;

/**
 * GET /api/live — a Server-Sent Events stream. Sends `change` whenever data for
 * the signed-in owner (or the investor's owner) changes, so pages refresh live.
 */
export async function GET(request) {
  const session = await decrypt((await cookies()).get(SESSION_COOKIE)?.value);
  let ownerId = null;
  if (session?.userId) {
    ownerId = Number(session.userId);
  } else if (session?.memberId) {
    const { members } = await collections();
    const m = await members.findOne({ id: Number(session.memberId), has_login: true }, { projection: { _id: 0, owner_id: 1 } });
    ownerId = m?.owner_id ?? null;
  }
  if (!ownerId) return new Response("Log in first.", { status: 401 });

  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const write = (text) => {
        try {
          controller.enqueue(enc.encode(text));
        } catch {
          cleanup();
        }
      };
      const send = (event, data) => write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      write("retry: 3000\n\n");
      send("ready", { at: Date.now() });
      const unsubscribe = subscribe(ownerChannel(ownerId), (data) => send("change", data));
      // Keeps nginx and phones from dropping an idle connection.
      const heartbeat = setInterval(() => write(": ping\n\n"), HEARTBEAT_MS);
      cleanup = () => {
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {}
        cleanup = () => {};
      };
    },
    // Runs when the browser disconnects (tab closed, network gone).
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // nginx: pass events through straight away instead of buffering them.
      "X-Accel-Buffering": "no",
    },
  });
}
