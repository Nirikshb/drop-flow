import { Logger } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MailService } from './mail.service.js';

function service(nodeEnv: string, overrides: Record<string, string> = {}) {
  const values: Record<string, string | undefined> = {
    NODE_ENV: nodeEnv,
    ...overrides,
  };
  const config = {
    get: vi.fn((key: string) => values[key]),
    getOrThrow: vi.fn((key: string) => values[key] ?? 'http://127.0.0.1:3000'),
  };
  return new MailService(config as never);
}

const TOKEN = 'super-secret-verification-token';
const API_KEY = 'xkeysib-test-secret';
const LINK_PART = `/verify-email?token=${encodeURIComponent(TOKEN)}`;

const PROVIDER_ENV = {
  BREVO_API_KEY: API_KEY,
  EMAIL_FROM_ADDRESS: 'no-reply@dropflow.dev',
  EMAIL_FROM_NAME: 'Dropflow',
};

function okResponse(body: unknown = { messageId: 'msg-123' }) {
  return { ok: true, status: 201, json: async () => body };
}

function errorResponse(status: number) {
  return { ok: false, status, json: async () => ({ code: 'bad_request' }) };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('MailService token logging', () => {
  it('never writes a verification token to production logs', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    await service('production').sendVerificationEmail('user@example.com', TOKEN);

    expect(warn).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalled();
    expect(JSON.stringify(warn.mock.calls)).not.toContain(TOKEN);
    expect(JSON.stringify(error.mock.calls)).not.toContain(TOKEN);
  });

  it('prints the development link outside production', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    await service('development').sendVerificationEmail('user@example.com', TOKEN);

    expect(warn).toHaveBeenCalled();
    expect(JSON.stringify(warn.mock.calls)).toContain(TOKEN);
    expect(error).not.toHaveBeenCalled();
  });

  it('stays quiet in test environments', async () => {
    const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

    await service('test').sendPasswordResetEmail('user@example.com', TOKEN);

    expect(warn).not.toHaveBeenCalled();
  });

  it('does not call the provider when no key is configured', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await service('development').sendVerificationEmail('user@example.com', TOKEN);
    await service('production').sendPasswordResetEmail('user@example.com', TOKEN);

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('MailService Brevo delivery', () => {
  it('sends verification email through the Brevo HTTP API', async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal('fetch', fetchMock);
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    await service('production', PROVIDER_ENV).sendVerificationEmail('user@example.com', TOKEN);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>)['api-key']).toBe(API_KEY);
    expect(init.signal).toBeInstanceOf(AbortSignal);

    const body = JSON.parse(init.body as string) as {
      sender: { name: string; email: string };
      to: Array<{ email: string }>;
      subject: string;
      htmlContent: string;
      textContent: string;
    };
    expect(body.sender).toEqual({ name: 'Dropflow', email: 'no-reply@dropflow.dev' });
    expect(body.to).toEqual([{ email: 'user@example.com' }]);
    expect(body.subject).toContain('Verify your Dropflow email');
    expect(body.htmlContent).toContain(LINK_PART);
    expect(body.textContent).toContain(LINK_PART);

    expect(error).not.toHaveBeenCalled();
    expect(JSON.stringify(log.mock.calls)).toContain('email accepted');
    expect(JSON.stringify(log.mock.calls)).not.toContain('msg-123');
    expect(JSON.stringify(log.mock.calls)).not.toContain(TOKEN);
    expect(JSON.stringify(log.mock.calls)).not.toContain(API_KEY);
  });

  it('escapes quotes, ampersands and angle brackets in the HTML link', async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);

    await service('production', {
      ...PROVIDER_ENV,
      FRONTEND_URL: 'http://127.0.0.1:3000/?a=1&b=<x>"\'',
    }).sendVerificationEmail('user@example.com', TOKEN);

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(init.body as string) as { htmlContent: string; textContent: string };
    expect(body.htmlContent).toContain('a=1&amp;b=&lt;x&gt;&quot;&#39;');
    expect(body.htmlContent).not.toContain('a=1&b=<x>');
    // The plain-text part keeps the raw link.
    expect(body.textContent).toContain('a=1&b=<x>');
  });

  it('sends password reset email with a reset subject and link', async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);

    await service('production', PROVIDER_ENV).sendPasswordResetEmail('user@example.com', TOKEN);

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const body = JSON.parse(init.body as string) as { subject: string; textContent: string };
    expect(body.subject).toContain('Reset your Dropflow password');
    expect(body.textContent).toContain('/reset-password?token=');
  });

  it.each([400, 500])(
    'logs HTTP %s failures without throwing or leaking secrets',
    async (status) => {
      const fetchMock = vi.fn(async () => errorResponse(status));
      vi.stubGlobal('fetch', fetchMock);
      const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

      await expect(
        service('production', PROVIDER_ENV).sendVerificationEmail('user@example.com', TOKEN),
      ).resolves.toBeUndefined();

      expect(error).toHaveBeenCalledWith(
        expect.stringContaining(`HTTP ${status}`),
      );
      const logged = JSON.stringify(error.mock.calls);
      expect(logged).not.toContain(TOKEN);
      expect(logged).not.toContain(API_KEY);
      expect(logged).not.toContain(LINK_PART);
    },
  );

  it('resolves after a network failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('fetch failed'); }));
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    await expect(
      service('production', PROVIDER_ENV).sendPasswordResetEmail('user@example.com', TOKEN),
    ).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledWith(expect.stringContaining('failed (TypeError)'));
    expect(JSON.stringify(error.mock.calls)).not.toContain(TOKEN);
    expect(JSON.stringify(error.mock.calls)).not.toContain(API_KEY);
  });

  it('resolves after a timeout', async () => {
    const timeoutError = new Error('The operation timed out');
    timeoutError.name = 'TimeoutError';
    vi.stubGlobal('fetch', vi.fn(async () => { throw timeoutError; }));
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    await expect(
      service('production', PROVIDER_ENV).sendVerificationEmail('user@example.com', TOKEN),
    ).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledWith(expect.stringContaining('timed out (TimeoutError)'));
  });

  it('treats a success response without a messageId as a failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => okResponse({})));
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    await expect(
      service('production', PROVIDER_ENV).sendVerificationEmail('user@example.com', TOKEN),
    ).resolves.toBeUndefined();

    expect(error).toHaveBeenCalledWith(expect.stringContaining('unexpected response'));
    expect(JSON.stringify(error.mock.calls)).not.toContain(TOKEN);
  });

  it('does not deliver when the sender address is not configured', async () => {
    const fetchMock = vi.fn(async () => okResponse());
    vi.stubGlobal('fetch', fetchMock);
    const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);

    await expect(
      service('production', { BREVO_API_KEY: API_KEY }).sendVerificationEmail(
        'user@example.com',
        TOKEN,
      ),
    ).resolves.toBeUndefined();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith(expect.stringContaining('sender not configured'));
  });
});
