import { isIP } from 'node:net';
import { Errors } from '../common/errors.js';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata',
  'metadata.google.internal',
  'instance-data',
]);

/**
 * Validates a customer-supplied storage endpoint before it is persisted.
 *
 * The API makes outbound requests to this host when testing a connection and
 * when signing URLs, so a literal loopback/private/metadata address is refused.
 * DNS-based redirection is not resolved here; configuration is limited to
 * organization owners/admins, and the residual risk is documented.
 */
export function assertSafeStorageEndpoint(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw Errors.validation('Storage endpoint must be a valid URL');
  }

  if (url.protocol !== 'https:') {
    throw Errors.validation('Storage endpoints must use HTTPS');
  }
  if (url.username || url.password) {
    throw Errors.validation('Storage endpoint must not include credentials');
  }

  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith('.localhost')) {
    throw Errors.validation('Storage endpoint host is not allowed');
  }
  if (isPrivateAddress(hostname)) {
    throw Errors.validation('Storage endpoint host is not allowed');
  }

  return `${url.origin}${url.pathname.replace(/\/$/, '')}`;
}

function isPrivateAddress(hostname: string): boolean {
  const version = isIP(hostname);
  if (version === 4) return isPrivateIpv4(hostname);
  if (version === 6) return isPrivateIpv6(hostname);
  return false;
}

function isPrivateIpv4(address: string): boolean {
  const octets = address.split('.').map(Number);
  if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return false;
  }
  const [a, b] = octets as [number, number, number, number];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isPrivateIpv6(address: string): boolean {
  const normalized = address.toLowerCase();
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
  if (normalized.startsWith('fe8') || normalized.startsWith('fe9') ||
      normalized.startsWith('fea') || normalized.startsWith('feb')) return true;

  // IPv4-mapped/compatible forms. The WHATWG URL parser normalises
  // `::ffff:127.0.0.1` to `::ffff:7f00:1`, so both dotted and hex tails must be
  // understood or a loopback endpoint would slip through.
  const dotted = normalized.match(/^::(?:ffff:)?(\d+\.\d+\.\d+\.\d+)$/);
  if (dotted) return isPrivateIpv4(dotted[1]!);

  const mapped = normalized.match(/^::(?:ffff:)?([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (mapped) {
    const high = Number.parseInt(mapped[1]!, 16);
    const low = Number.parseInt(mapped[2]!, 16);
    if (Number.isFinite(high) && Number.isFinite(low)) {
      const ipv4 = [high >> 8, high & 0xff, low >> 8, low & 0xff].join('.');
      return isPrivateIpv4(ipv4);
    }
  }
  return false;
}
