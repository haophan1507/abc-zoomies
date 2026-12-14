// Server-sent events: every open page hears every published message.
import type { ServerResponse } from "node:http";
import { route } from "./http.ts";

const clients = new Set<ServerResponse>();

export function publish(topic: string, data: unknown): void {
  const msg = `event: ${topic}\ndata: ${JSON.stringify(data ?? null)}\n\n`;
  for (const res of clients) res.write(msg);
}

route("GET", "/api/events", () => ({
  stream(res) {
    res.writeHead(200, {
      "content-type": "text/event-stream; charset=utf-8",
      "cache-control": "no-store",
      connection: "keep-alive",
    });
    res.write(": connected\n\n");
    clients.add(res);
    // A comment line every 20 seconds keeps the connection from going idle.
    const ping = setInterval(() => res.write(": ping\n\n"), 20_000);
    res.on("close", () => {
      clearInterval(ping);
      clients.delete(res);
    });
  },
}));
