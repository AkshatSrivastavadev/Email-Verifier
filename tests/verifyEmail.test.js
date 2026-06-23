import { jest } from '@jest/globals';

jest.unstable_mockModule('dns/promises', () => ({
  resolveMx: jest.fn()
}));

jest.unstable_mockModule('../src/smtpClient.js', () => ({
  smtpCheck: jest.fn()
}));

const dns = await import('dns/promises');
const smtpModule = await import('../src/smtpClient.js');
const { verifyEmail } = await import('../src/verifyEmail.js');

describe('verifyEmail', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('accepts valid email syntax and returns valid for SMTP 250', async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: 'mx.gmail.com', priority: 10 }]);
    smtpModule.smtpCheck.mockResolvedValue({
      result: 'valid',
      resultcode: 1,
      subresult: 'mailbox_exists',
      error: null
    });

    const result = await verifyEmail('user@gmail.com');
    expect(result.result).toBe('valid');
    expect(result.resultcode).toBe(1);
    expect(result.subresult).toBe('mailbox_exists');
    expect(result.domain).toBe('gmail.com');
    expect(result.mxRecords).toEqual(['mx.gmail.com']);
  });

  test('rejects missing @ symbol', async () => {
    const result = await verifyEmail('usergmail.com');
    expect(result.result).toBe('invalid');
    expect(result.subresult).toBe('multiple_or_missing_at');
  });

  test('rejects multiple @ symbols', async () => {
    const result = await verifyEmail('user@@gmail.com');
    expect(result.result).toBe('invalid');
    expect(result.subresult).toBe('multiple_or_missing_at');
  });

  test('rejects double dots', async () => {
    const result = await verifyEmail('user..name@gmail.com');
    expect(result.result).toBe('invalid');
    expect(result.subresult).toBe('double_dots');
  });

  test('handles empty string', async () => {
    const result = await verifyEmail('');
    expect(result.result).toBe('invalid');
    expect(result.subresult).toBe('empty_or_invalid_input');
  });

  test('handles null', async () => {
    const result = await verifyEmail(null);
    expect(result.result).toBe('invalid');
    expect(result.subresult).toBe('empty_or_invalid_input');
  });

  test('handles undefined', async () => {
    const result = await verifyEmail(undefined);
    expect(result.result).toBe('invalid');
    expect(result.subresult).toBe('empty_or_invalid_input');
  });

  test('rejects very long email', async () => {
    const longEmail = `${'a'.repeat(311)}@gmail.com`;
    const result = await verifyEmail(longEmail);
    expect(result.result).toBe('invalid');
    expect(result.subresult).toBe('email_too_long');
  });

  test('rejects invalid syntax (e.g., missing domain dot)', async () => {
    const result = await verifyEmail('user@gmail');
    expect(result.result).toBe('invalid');
    expect(result.subresult).toBe('invalid_syntax');
  });

  test('rejects invalid syntax (leading @)', async () => {
    const result = await verifyEmail('@gmail.com');
    expect(result.result).toBe('invalid');
    expect(result.subresult).toBe('invalid_syntax');
  });

  test('detects gmial.com typo and marks invalid', async () => {
    const result = await verifyEmail('user@gmial.com');
    expect(result.result).toBe('invalid');
    expect(result.subresult).toBe('typo_detected');
    expect(result.didyoumean).toBe('user@gmail.com');
    expect(result.domain).toBe('gmial.com');
  });

  test('detects hotmial.com typo', async () => {
    const result = await verifyEmail('user@hotmial.com');
    expect(result.subresult).toBe('typo_detected');
    expect(result.didyoumean).toBe('user@hotmail.com');
  });

  test('returns invalid for SMTP 550', async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: 'mx.test.com', priority: 10 }]);
    smtpModule.smtpCheck.mockResolvedValue({
      result: 'invalid',
      resultcode: 6,
      subresult: 'mailbox_does_not_exist',
      error: '550 User unknown'
    });

    const result = await verifyEmail('user@test.com');
    expect(result.result).toBe('invalid');
    expect(result.resultcode).toBe(6);
    expect(result.subresult).toBe('mailbox_does_not_exist');
  });

  test('returns unknown for SMTP 450 greylisting', async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: 'mx.test.com', priority: 10 }]);
    smtpModule.smtpCheck.mockResolvedValue({
      result: 'unknown',
      resultcode: 3,
      subresult: 'greylisted',
      error: '450 Mailbox unavailable'
    });

    const result = await verifyEmail('user@test.com');
    expect(result.result).toBe('unknown');
    expect(result.subresult).toBe('greylisted');
  });

  test('returns unknown for connection timeout', async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: 'mx.test.com', priority: 10 }]);
    smtpModule.smtpCheck.mockResolvedValue({
      result: 'unknown',
      resultcode: 3,
      subresult: 'connection_timeout',
      error: 'SMTP connection timed out'
    });

    const result = await verifyEmail('user@test.com');
    expect(result.result).toBe('unknown');
    expect(result.subresult).toBe('connection_timeout');
  });

  test('handles MX lookup failure', async () => {
    dns.resolveMx.mockRejectedValue(new Error('ENOTFOUND'));
    const result = await verifyEmail('user@nonexistent-domain.com');
    expect(result.result).toBe('invalid');
    expect(result.subresult).toBe('mx_lookup_failed');
  });

  test('handles no MX records', async () => {
    dns.resolveMx.mockResolvedValue([]);
    const result = await verifyEmail('user@example.com');
    expect(result.result).toBe('invalid');
    expect(result.subresult).toBe('no_mx_records');
  });

  test('includes execution time and timestamp', async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: 'mx.gmail.com', priority: 10 }]);
    smtpModule.smtpCheck.mockResolvedValue({
      result: 'valid',
      resultcode: 1,
      subresult: 'mailbox_exists',
      error: null
    });

    const result = await verifyEmail('user@gmail.com');
    expect(typeof result.executiontime).toBe('number');
    expect(result.timestamp).toBeDefined();
  });

  test('returns structured response fields', async () => {
    dns.resolveMx.mockResolvedValue([{ exchange: 'mx.gmail.com', priority: 10 }]);
    smtpModule.smtpCheck.mockResolvedValue({
      result: 'valid',
      resultcode: 1,
      subresult: 'mailbox_exists',
      error: null
    });

    const result = await verifyEmail('user@gmail.com');
    for (const key of [
      'email',
      'result',
      'resultcode',
      'subresult',
      'domain',
      'mxRecords',
      'executiontime',
      'error',
      'timestamp',
      'didyoumean'
    ]) {
      expect(result).toHaveProperty(key);
    }
  });
});

