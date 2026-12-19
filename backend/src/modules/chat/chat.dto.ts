import { ArrayMaxSize, IsArray, IsIn, IsOptional, IsUUID } from 'class-validator';
import { Text } from '../../common/dto/validators.js';
import { FileDto } from '../files/files.dto.js';

export class ItineraryItemDto {
  id: string;
  startsAt: Date;
  endsAt: Date | null;
  title: string;
  details: string;
  kind: 'transfer' | 'stay' | 'activity' | 'meal' | 'other';
}

export class MessageDto {
  id: string;
  chatId: string;
  kind: 'text' | 'file' | 'system' | 'itinerary';
  body: string;
  senderAlias: string;
  mine: boolean;
  wasMasked: boolean;
  files: FileDto[];
  clientId: string | null;
  createdAt: Date;
  /** Present for the admin only: the text before contact details were hidden. */
  bodyOriginal?: string;
  /** Present for the admin only. */
  senderName?: string;
  /** Present for the admin only. */
  senderRole?: 'user' | 'vendor' | 'admin';
}

export class MessageListDto {
  items: MessageDto[];
  nextCursor: string | null;
}

export class ChatMemberDto {
  alias: string;
  me: boolean;
  /** Present for the admin only. */
  name?: string;
  /** Present for the admin only. */
  role?: 'user' | 'vendor' | 'admin';
}

export class ChatRowDto {
  id: string;
  destination: string;
  reference: string;
  departAt: Date | null;
  timezone: string;
  lastMessage: string;
  lastMessageAt: Date | null;
  unread: number;
  /** Present for the admin only. */
  travellerName?: string;
}

export class ChatListDto {
  items: ChatRowDto[];
}

export class ChatDto {
  id: string;
  bookingId: string;
  requestId: string;
  reference: string;
  destination: string;
  timezone: string;
  departAt: Date | null;
  nights: number | null;
  canWrite: boolean;
  members: ChatMemberDto[];
  itinerary: ItineraryItemDto[];
}

export class SendMessageDto {
  @Text(4000, 0)
  body: string;
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsUUID(undefined, { each: true })
  fileIds?: string[];
  /** Made by the sender, so a retry never posts twice. */
  @IsUUID()
  clientId: string;
}

export class SocketSendDto extends SendMessageDto {
  @IsUUID()
  chatId: string;
}

export class AlertsQuery {
  @IsOptional()
  @IsIn(['true', 'false'])
  resolved?: 'true' | 'false';
}

export class ChatAlertDto {
  id: string;
  kind: 'phone' | 'email' | 'link' | 'handle';
  chatId: string;
  reference: string;
  senderName: string;
  senderRole: 'user' | 'vendor' | 'admin';
  text: string;
  createdAt: Date;
  resolvedAt: Date | null;
}

export class ChatAlertListDto {
  items: ChatAlertDto[];
}
