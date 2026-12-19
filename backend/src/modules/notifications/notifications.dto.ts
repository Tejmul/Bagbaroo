import { ArrayMaxSize, IsArray, IsBoolean, IsOptional, IsUUID } from 'class-validator';

export class NotificationTargetDto {
  kind: 'request' | 'booking' | 'chat' | 'vendor' | 'application' | 'alert';
  id: string;
}

export class NotificationDto {
  id: string;
  type: string;
  title: string;
  body: string;
  target: NotificationTargetDto | null;
  readAt: Date | null;
  createdAt: Date;
}

export class NotificationListDto {
  items: NotificationDto[];
  nextCursor: string | null;
  unread: number;
}

export class ReadNotificationsDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  ids?: string[];
  @IsOptional()
  @IsBoolean()
  all?: boolean;
}
