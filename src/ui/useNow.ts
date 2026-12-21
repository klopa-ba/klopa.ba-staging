import { useEffect, useState } from "react";

/** The time of the server, going on by itself. So a tablet with a wrong clock still counts right. */
export function useNow(server: number, every = 10_000): number {
  const [now, setNow] = useState(server), [from, setFrom] = useState(server);
  if (from !== server) { setFrom(server); setNow(server); }
  useEffect(() => {
    const start = Date.now(), timer = setInterval(() => setNow(server + Date.now() - start), every);
    return () => clearInterval(timer);
  }, [server, every]);
  return now;
}
