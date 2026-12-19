import type { Role } from '../../common/auth/actor.js';
import type { FileDto } from '../files/files.dto.js';
import type { ChatDto, ChatMemberDto, ItineraryItemDto, MessageDto } from './chat.dto.js';
import type { ChatRow, MessageRow } from './chat.repository.js';

export interface Viewer {
  profileId: string;
  role: Role;
}

const nameOf = (p: { displayName: string; vendor: { companyName: string } | null }) =>
  p.vendor?.companyName || p.displayName;

/** Users and vendors get aliases and masked text. The admin also gets the original and the real name. */
export function toMessage(m: MessageRow, viewer: Viewer, files: Map<string, FileDto>): MessageDto {
  const dto: MessageDto = {
    id: m.id,
    chatId: m.chatId,
    kind: m.kind,
    body: m.body,
    senderAlias: m.senderAlias,
    mine: m.senderId === viewer.profileId,
    wasMasked: m.wasMasked,
    files: m.fileIds.flatMap((id) => files.get(id) ?? []),
    clientId: m.senderId === viewer.profileId ? m.clientId : null,
    createdAt: m.createdAt,
  };
  if (viewer.role !== 'admin') return dto;
  return {
    ...dto,
    ...(m.bodyOriginal !== null && { bodyOriginal: m.bodyOriginal }),
    ...(m.sender && { senderName: nameOf(m.sender), senderRole: m.sender.role }),
  };
}

export const toItineraryItem = (i: ItineraryItemDto): ItineraryItemDto => ({
  id: i.id,
  startsAt: i.startsAt,
  endsAt: i.endsAt,
  title: i.title,
  details: i.details,
  kind: i.kind,
});

export function toChat(c: ChatRow, viewer: Viewer): ChatDto {
  const { booking } = c;
  return {
    id: c.id,
    bookingId: booking.id,
    requestId: booking.request.id,
    reference: booking.reference,
    destination: booking.request.destination?.name ?? '',
    timezone: booking.request.destination?.timezone ?? 'UTC',
    departAt: booking.request.departAt,
    nights: booking.request.nights,
    canWrite: booking.status !== 'cancelled',
    members: c.members.map((m): ChatMemberDto => ({
      alias: m.alias,
      me: m.profileId === viewer.profileId,
      ...(viewer.role === 'admin' && { name: nameOf(m.profile), role: m.profile.role }),
    })),
    itinerary: booking.itinerary.map(toItineraryItem),
  };
}
