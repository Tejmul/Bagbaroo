import { IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export const UPLOAD_PURPOSES = [
  'chat_attachment',
  'vendor_quotation_attachment',
  'catalogue_image',
  'template_logo',
] as const;
export const CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export class CreateUploadDto {
  @IsIn(UPLOAD_PURPOSES)
  purpose: 'chat_attachment' | 'vendor_quotation_attachment' | 'catalogue_image' | 'template_logo';
  @IsIn(CONTENT_TYPES, { message: 'Choose a JPEG, PNG, WebP or PDF file' })
  contentType: 'image/jpeg' | 'image/png' | 'image/webp' | 'application/pdf';
  @IsInt()
  @Min(1)
  @Max(MAX_FILE_BYTES, { message: 'Choose a file smaller than 10 MB' })
  size: number;
  /** The chat or request the file belongs to. */
  @IsOptional()
  @IsUUID()
  contextId?: string;
}

export class UploadSlotDto {
  fileId: string;
  uploadUrl: string;
  expiresAt: Date;
}

export class FileDto {
  id: string;
  contentType: string;
  size: number;
}
