import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';

const URL = 'https://script.google.com/macros/s/abc/exec';
const service = (env: Record<string, string>) => new MailService(new ConfigService(env));

describe('MailService', () => {
  const fetchMock = jest.spyOn(global, 'fetch');
  afterAll(() => fetchMock.mockRestore());

  it('sends through the Gmail script', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{"ok":true}'));
    const mail = service({ MAIL_SCRIPT_URL: URL, MAIL_SCRIPT_KEY: 'secret' });
    expect(mail.isAvailable()).toBe(true);
    await mail.send('me@example.test', 'Code', '12345678');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(URL);
    expect(JSON.parse(String(init?.body))).toEqual({
      key: 'secret', to: 'me@example.test', subject: 'Code', text: '12345678',
    });
  });

  it.each([
    ['the script refuses', '{"ok":false,"error":"Wrong key"}', /Wrong key/],
    ['the script is deployed for signed-in people only', '<html>Sign in</html>', /unexpected answer/],
  ])('fails when %s', async (_name, body, message) => {
    fetchMock.mockResolvedValueOnce(new Response(body));
    const mail = service({ MAIL_SCRIPT_URL: URL, MAIL_SCRIPT_KEY: 'secret' });
    await expect(mail.send('me@example.test', 'Code', 'x')).rejects.toThrow(message);
  });

  it('is unavailable in production without settings', () => {
    expect(service({ NODE_ENV: 'production', MAIL_SCRIPT_URL: '' }).isAvailable()).toBe(false);
  });
});
