import { ConfigService } from '@nestjs/config';
import { createServer, type Server } from 'http';
import type { AddressInfo } from 'net';
import { S3StorageAdapter } from './s3-storage.adapter';

/** A minimal S3 server, so signing and requests are tested for real. */
describe('S3StorageAdapter', () => {
  const files = new Map<string, { body: Buffer; type: string }>();
  let server: Server;
  let endpoint: string;

  const adapter = (bucket = 'files') =>
    new S3StorageAdapter(
      new ConfigService({
        S3_ENDPOINT: `${endpoint}/`,
        S3_BUCKET: bucket,
        S3_ACCESS_KEY_ID: 'id',
        S3_SECRET_ACCESS_KEY: 'secret',
      }),
    );

  beforeAll((done) => {
    server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk: Buffer) => chunks.push(chunk));
      req.on('end', () => {
        const path = req.url ?? '';
        const reply = (status: number, body?: string | Buffer, type = 'application/xml') =>
          res.writeHead(status, { 'content-type': type, 'last-modified': new Date(0).toUTCString() }).end(body);
        if (!/^AWS4-HMAC-SHA256 Credential=id\/\d{8}\/auto\/s3\//.test(req.headers.authorization ?? '')) return reply(403);
        if (!path.startsWith('/files/')) return reply(404, '<Code>NoSuchBucket</Code>');
        if (req.method === 'PUT') {
          files.set(path, { body: Buffer.concat(chunks), type: req.headers['content-type'] ?? '' });
          return reply(200);
        }
        if (req.method === 'DELETE') {
          files.delete(path);
          return reply(204);
        }
        const file = files.get(path);
        return file ? reply(200, file.body, file.type) : reply(404, '<Code>NoSuchKey</Code>');
      });
    }).listen(0, '127.0.0.1', () => {
      endpoint = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      done();
    });
  });
  afterAll((done) => {
    server.closeAllConnections();
    server.close(done);
  });

  it('stores, reads, describes and deletes a file', async () => {
    const storage = adapter();
    const body = Buffer.from([0, 255, 137, 80, 10]);
    await storage.putObject({ key: 'user/import/a b.png', body, contentType: 'image/png' });

    expect([...files.keys()]).toEqual(['/files/user/import/a%20b.png']);
    expect(await storage.getObject('user/import/a b.png')).toEqual(body);
    expect(await storage.getMetadata('user/import/a b.png')).toMatchObject({ contentType: 'image/png' });

    await storage.deleteObject('user/import/a b.png');
    expect(await storage.getObject('user/import/a b.png')).toBeNull();
    expect(await storage.getMetadata('user/import/a b.png')).toBeNull();
    await expect(storage.deleteObject('user/import/a b.png')).resolves.toBeUndefined();
  });

  it('reports a wrong bucket instead of a missing file', async () => {
    await expect(adapter('wrong').getObject('a')).rejects.toThrow('NoSuchBucket');
    await expect(adapter('wrong').putObject({ key: 'a', body: Buffer.from('x'), contentType: 'text/plain' })).rejects.toThrow('404');
  });

  it.each(['../other/a', 'user/../../a', '/a', 'user//a'])('refuses the key %s', async (key) => {
    await expect(adapter().getObject(key)).rejects.toThrow('Invalid storage key');
  });
});
