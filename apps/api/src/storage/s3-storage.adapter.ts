import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AwsClient } from 'aws4fetch';
import type { ObjectMetadata, ObjectStorage, PutObjectInput } from './object-storage.interface';

const TIMEOUT_MS = 30_000;

/** Stores files in a private bucket of any S3-compatible service, such as Cloudflare R2. */
@Injectable()
export class S3StorageAdapter implements ObjectStorage {
  private readonly client: AwsClient;
  private readonly bucketUrl: string;

  constructor(config: ConfigService) {
    this.client = new AwsClient({
      accessKeyId: config.getOrThrow<string>('S3_ACCESS_KEY_ID'),
      secretAccessKey: config.getOrThrow<string>('S3_SECRET_ACCESS_KEY'),
      service: 's3',
      region: config.get<string>('S3_REGION') || 'auto',
      retries: 3,
    });
    const endpoint = config.getOrThrow<string>('S3_ENDPOINT').replace(/\/+$/, '');
    this.bucketUrl = `${endpoint}/${config.getOrThrow<string>('S3_BUCKET')}`;
  }

  async putObject({ key, body, contentType }: PutObjectInput): Promise<void> {
    await this.request('PUT', key, { body: new Uint8Array(body), headers: { 'Content-Type': contentType } });
  }

  async getObject(key: string): Promise<Buffer | null> {
    const response = await this.request('GET', key);
    return response && Buffer.from(await response.arrayBuffer());
  }

  async deleteObject(key: string): Promise<void> {
    await this.request('DELETE', key);
  }

  async getMetadata(key: string): Promise<ObjectMetadata | null> {
    const response = await this.request('HEAD', key);
    return (
      response && {
        key,
        size: Number(response.headers.get('content-length') ?? 0),
        contentType: response.headers.get('content-type') ?? 'application/octet-stream',
        createdAt: new Date(response.headers.get('last-modified') ?? 0),
      }
    );
  }

  /** Returns null if the object does not exist. */
  private async request(method: string, key: string, init: RequestInit = {}): Promise<Response | null> {
    // URL would resolve these and leave the bucket
    if (key.split('/').some((part) => part === '' || part === '.' || part === '..')) {
      throw new Error(`Invalid storage key: ${key}`);
    }
    const url = `${this.bucketUrl}/${key.split('/').map(encodeURIComponent).join('/')}`;
    const response = await this.client.fetch(url, { ...init, method, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.ok) return response;

    const detail = (await response.text()).slice(0, 300);
    // A wrong bucket name is also a 404, but it must not look like a missing file
    if (response.status === 404 && method !== 'PUT' && !detail.includes('NoSuchBucket')) return null;
    throw new Error(`File storage answered ${response.status} to ${method}: ${detail}`);
  }
}
