import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import sharp from 'sharp';
import type { Actor } from '../../common/auth/actor.js';
import { found, invalid, notFound } from '../../common/errors/app-error.js';
import { RateLimiter } from '../../common/rate-limit/rate-limiter.js';
import { StorageProvider } from '../../integrations/storage/storage.provider.js';
import type { FilePurpose } from '../../generated/prisma/enums.js';
import { MAX_FILE_BYTES, type CreateUploadDto, type FileDto, type UploadSlotDto } from './files.dto.js';
import { FilesRepository } from './files.repository.js';

const IMAGE_ONLY: FilePurpose[] = ['catalogue_image', 'template_logo'];
const MAX_PIXELS = 50_000_000;

/** The real type, from the first bytes. The name and the declared type are not trusted. */
export function sniff(bytes: Buffer): string | null {
  if (bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP')
    return 'image/webp';
  if (bytes.subarray(0, 5).toString('latin1') === '%PDF-') return 'application/pdf';
  return null;
}

@Injectable()
export class FilesService {
  constructor(
    private readonly repo: FilesRepository,
    private readonly storage: StorageProvider,
    private readonly limiter: RateLimiter,
  ) {}

  async createUpload(actor: Actor, body: CreateUploadDto): Promise<UploadSlotDto> {
    await this.assertMayUpload(actor, body);
    if (IMAGE_ONLY.includes(body.purpose) && body.contentType === 'application/pdf')
      throw invalid({ contentType: 'Choose an image.' });
    await this.limiter.hit(`upload:${actor.profileId}`, { max: 30, seconds: 3600 });
    const key = `incoming/${randomUUID()}`;
    const slot = await this.storage.createUploadUrl(key, body.contentType, body.size);
    const contextId = IMAGE_ONLY.includes(body.purpose) ? null : body.contextId;
    const file = await this.repo.create(actor, {
      purpose: body.purpose,
      contextId,
      storageKey: key,
      contentType: body.contentType,
      size: body.size,
    });
    return { fileId: file.id, uploadUrl: slot.url, expiresAt: slot.expiresAt };
  }

  private async assertMayUpload(actor: Actor, { purpose, contextId }: CreateUploadDto) {
    if (IMAGE_ONLY.includes(purpose)) {
      if (actor.role !== 'admin') throw notFound();
      return;
    }
    if (!contextId) throw invalid({ contextId: 'This is required.' });
    if (purpose === 'chat_attachment') found(await this.repo.isChatMember(actor, contextId));
    else {
      if (actor.role !== 'vendor') throw notFound();
      found(await this.repo.isInvited(actor, contextId));
    }
  }

  /**
   * Checks the uploaded bytes and stores a fresh copy under a new key. The upload link still
   * works for a few minutes, so the original key is never the one that gets served.
   */
  async complete(actor: Actor, id: string): Promise<FileDto> {
    const file = found(await this.repo.findOwnPending(actor, id));
    const bytes = await this.storage.get(file.storageKey, MAX_FILE_BYTES);
    const clean = bytes && (await this.clean(bytes, file.contentType, file.purpose));
    if (!clean) {
      await this.repo.finish(actor, id, { status: 'rejected' });
      await this.storage.delete(file.storageKey);
      throw invalid({ file: 'This file could not be read. Choose a JPEG, PNG, WebP or PDF file.' });
    }
    const isPublic = file.purpose === 'catalogue_image';
    const key = `${isPublic ? 'public' : 'private'}/${randomUUID()}`;
    await this.storage.put(key, clean.body, clean.contentType, isPublic);
    const claimed = await this.repo.finish(actor, id, {
      status: 'ready',
      storageKey: key,
      contentType: clean.contentType,
      size: clean.body.length,
      public: isPublic,
    });
    if (!claimed) throw notFound();
    await this.storage.delete(file.storageKey);
    return { id, contentType: clean.contentType, size: clean.body.length };
  }

  private async clean(
    bytes: Buffer,
    declared: string,
    purpose: FilePurpose,
  ): Promise<{ body: Buffer; contentType: string } | null> {
    const actual = sniff(bytes);
    if (!actual || actual !== declared) return null;
    if (actual === 'application/pdf') return { body: bytes, contentType: actual };
    try {
      // Re-encoding drops location data and anything hidden after the image.
      const image = sharp(bytes, { limitInputPixels: MAX_PIXELS })
        .rotate()
        .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true });
      return purpose === 'template_logo'
        ? { body: await image.png().toBuffer(), contentType: 'image/png' }
        : { body: await image.webp({ quality: 82 }).toBuffer(), contentType: 'image/webp' };
    } catch {
      return null;
    }
  }

  async url(actor: Actor, id: string) {
    const file = found(await this.repo.findReachable(actor, id));
    if (file.public) return this.storage.publicUrl(file.storageKey);
    return this.link(file);
  }

  /** A five-minute link. Callers must already have checked access. */
  link(file: { storageKey: string; contentType: string }, filename = 'document.pdf') {
    return this.storage.createDownloadUrl(file.storageKey, {
      contentType: file.contentType,
      filename: file.contentType === 'application/pdf' ? filename : undefined,
    });
  }

  /** For documents the backend makes itself, such as quotation PDFs. */
  async store(body: Buffer, contentType: string, purpose: FilePurpose, contextId: string | null) {
    const key = `private/${randomUUID()}`;
    await this.storage.put(key, body, contentType, false);
    return this.repo.create(null, {
      purpose,
      contextId,
      storageKey: key,
      contentType,
      size: body.length,
      status: 'ready',
    });
  }

  /** A preview nobody keeps. Left `pending`, so the clean-up job removes it and no id can open it. */
  async preview(body: Buffer, contentType: string): Promise<string> {
    const key = `private/${randomUUID()}`;
    await this.storage.put(key, body, contentType, false);
    await this.repo.create(null, { purpose: 'quotation_pdf', storageKey: key, contentType, size: body.length });
    return this.link({ storageKey: key, contentType }, 'preview.pdf');
  }

  async attachable(actor: Actor, ids: string[], purpose: FilePurpose, contextId: string | null) {
    const unique = [...new Set(ids)];
    const files = await this.repo.findOwnReady(actor, unique, purpose, contextId);
    if (files.length !== unique.length) throw invalid({ fileIds: 'One of these files is not available.' });
    return files;
  }

  async describe(ids: string[]): Promise<Map<string, FileDto>> {
    if (!ids.length) return new Map();
    return new Map(
      (await this.repo.byIds(ids)).map((f) => [f.id, { id: f.id, contentType: f.contentType, size: f.size }]),
    );
  }

  /** Public addresses of catalogue images. Anything not public is left out. */
  async publicUrls(ids: string[]): Promise<Map<string, string>> {
    if (!ids.length) return new Map();
    return new Map(
      (await this.repo.byIds(ids)).filter((f) => f.public).map((f) => [f.id, this.storage.publicUrl(f.storageKey)]),
    );
  }

  async bytes(id: string): Promise<{ body: Buffer; contentType: string } | null> {
    const [file] = await this.repo.byIds([id]);
    const body = file && (await this.storage.get(file.storageKey, MAX_FILE_BYTES));
    return body ? { body, contentType: file.contentType } : null;
  }

  async removeStale(before: Date) {
    for (const file of await this.repo.stalePending(before)) {
      await this.storage.delete(file.storageKey);
      await this.repo.remove(file.id);
    }
  }
}
