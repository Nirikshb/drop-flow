import { describe, expect, it } from 'vitest';
import { assertSafeStorageEndpoint } from './endpoint-policy.js';

describe('assertSafeStorageEndpoint', () => {
  it('accepts public HTTPS endpoints and trims a trailing slash', () => {
    expect(assertSafeStorageEndpoint('https://s3.us-east-1.amazonaws.com/'))
      .toBe('https://s3.us-east-1.amazonaws.com');
    expect(assertSafeStorageEndpoint('https://account.r2.cloudflarestorage.com'))
      .toBe('https://account.r2.cloudflarestorage.com');
    expect(assertSafeStorageEndpoint('https://gateway.example.com/s3'))
      .toBe('https://gateway.example.com/s3');
  });

  it('rejects non-HTTPS endpoints', () => {
    expect(() => assertSafeStorageEndpoint('http://example.com')).toThrow();
    expect(() => assertSafeStorageEndpoint('ftp://example.com')).toThrow();
  });

  it('rejects embedded credentials', () => {
    expect(() => assertSafeStorageEndpoint('https://user:pass@example.com')).toThrow();
  });

  it('rejects loopback, private, link-local and metadata addresses', () => {
    const hosts = [
      'localhost',
      'app.localhost',
      '127.0.0.1',
      '10.1.2.3',
      '172.16.0.1',
      '192.168.1.10',
      '169.254.169.254',
      '[::1]',
      '[fd00::1]',
      '[::ffff:127.0.0.1]',
      '[::ffff:7f00:1]',
      '[::ffff:a00:1]',
    ];
    for (const host of hosts) {
      expect(() => assertSafeStorageEndpoint(`https://${host}`), host).toThrow();
    }
  });

  it('rejects malformed URLs', () => {
    expect(() => assertSafeStorageEndpoint('not a url')).toThrow();
    expect(() => assertSafeStorageEndpoint('')).toThrow();
  });
});
