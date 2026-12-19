import { Injectable } from '@nestjs/common';
import { Subject } from 'rxjs';

export type RealtimeEvent =
  | { kind: 'profile'; profileId: string; event: string; payload: unknown }
  | { kind: 'end-sessions'; profileId: string; sessionId?: string };

/** Services announce here; the socket gateway listens. Keeps services unaware of sockets. */
@Injectable()
export class Realtime {
  readonly events = new Subject<RealtimeEvent>();

  toProfile(profileId: string, event: string, payload: unknown) {
    this.events.next({ kind: 'profile', profileId, event, payload });
  }
  endSessions(profileId: string, sessionId?: string) {
    this.events.next({ kind: 'end-sessions', profileId, sessionId });
  }
}
