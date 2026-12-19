export interface UploadSlot {
  url: string;
  expiresAt: Date;
}

/** Private files are only ever reachable through short-lived signed links. */
export abstract class StorageProvider {
  abstract createUploadUrl(key: string, contentType: string, size: number): Promise<UploadSlot>;
  abstract createDownloadUrl(key: string, options: { filename?: string; contentType: string }): Promise<string>;
  abstract get(key: string, maxBytes: number): Promise<Buffer | null>;
  abstract put(key: string, body: Buffer, contentType: string, isPublic: boolean): Promise<void>;
  abstract delete(key: string): Promise<void>;
  abstract publicUrl(key: string): string;
}

export const LINK_SECONDS = 5 * 60;
