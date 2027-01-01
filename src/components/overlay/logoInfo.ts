import { useMemo } from "react";
import { buildMyStatus, type MyStatus } from "@/lib/overlay-moments";
import { computeTablePositions } from "./panels";
import type { LogoInfo } from "./tiles";
import { displayName, type EventOverlayState, type StreamerOverlayPayload } from "./types";

/** Eigener Stand des Streamers im Turnier, null = er spielt nicht mit. */
export function streamerStatus(state: EventOverlayState, positions?: ReturnType<typeof computeTablePositions>): MyStatus | null {
  const users = new Map(state.participants.map(p => [p.userId, p.user]));
  const me = state.streamer && users.has(state.streamer.id) ? state.streamer.id : null;
  if (!me) return null;
  const table = positions ?? computeTablePositions(state.matches, state.participants, state.format, state.statFields, state.avgDirection, state.eventPointsByUser, state.avgPlacement);
  return buildMyStatus(state, me, id => displayName(id ? users.get(id) : undefined), table.get(me) ?? null);
}

/** Was „Logo & Kanal“ zeigen soll – in Spiel, Pause und Kamera gleich. Beides lässt sich in den Einstellungen abschalten. */
export function useLogoInfo(payload: StreamerOverlayPayload): LogoInfo {
  const event = payload.mode === "event" && payload.statusHint !== false ? payload.event : null;
  const status = useMemo(() => (event ? streamerStatus(event) : null), [event]);
  return { sub: payload.frames?.nameSub ?? null, together: payload.togetherHint ? payload.together : null, status };
}
