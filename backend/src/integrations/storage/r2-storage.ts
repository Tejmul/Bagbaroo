import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { LINK_SECONDS, StorageProvider } from './storage.provider.js';

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  privateBucket: string;
  publicBucket: string;
  publicBaseUrl: string;
}

/** Cloudflare R2 through its S3-compatible API. Uploads always land in the private bucket first. */
export class R2Storage extends StorageProvider {
  private readonly s3: S3Client;
  constructor(private readonly config: R2Config) {
    super();
    this.s3 = new S3Client({
      region: 'auto',
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }

  async createUploadUrl(key: string, contentType: string, size: number) {
    const command = new PutObjectCommand({
      Bucket: this.config.privateBucket,
      Key: key,
      ContentType: contentType,
      ContentLength: size,
    });
    const url = await getSignedUrl(this.s3, command, {
      expiresIn: LINK_SECONDS,
      signableHeaders: new Set(['content-type', 'content-length']),
    });
    return { url, expiresAt: new Date(Date.now() + LINK_SECONDS * 1000) };
  }

  createDownloadUrl(key: string, options: { filename?: string; contentType: string }) {
    return getSignedUrl(
      this.s3,
      new GetObjectCommand({
        Bucket: this.config.privateBucket,
        Key: key,
        ResponseContentType: options.contentType,
        ...(options.filename && { ResponseContentDisposition: `attachment; filename="${options.filename}"` }),
      }),
      { expiresIn: LINK_SECONDS },
    );
  }

  async get(key: string, maxBytes: number) {
    try {
      const object = await this.s3.send(new GetObjectCommand({ Bucket: this.config.privateBucket, Key: key }));
      if (!object.Body || (object.ContentLength ?? Infinity) > maxBytes) return null;
      return Buffer.from(await object.Body.transformToByteArray());
    } catch (e) {
      if ((e as { name?: string }).name === 'NoSuchKey') return null;
      throw e;
    }
  }

  async put(key: string, body: Buffer, contentType: string, isPublic: boolean) {
    await this.s3.send(
      new PutObjectCommand({
        Bucket: isPublic ? this.config.publicBucket : this.config.privateBucket,
        Key: key,
        Body: body,
        ContentType: contentType,
      }),
    );
  }

  async delete(key: string) {
    await this.s3.send(new DeleteObjectCommand({ Bucket: this.config.privateBucket, Key: key }));
  }

  publicUrl = (key: string) => `${this.config.publicBaseUrl}/${key}`;
}
