import { describe, expect, it } from 'vitest'
import { createRedactor, REDACTED, replaceInStrings } from '../../src/lib/logs/redact'

describe('createRedactor', () => {
  const redact = createRedactor()

  it('treats credential-shaped names as sensitive, whatever their case or separator', () => {
    for (const name of [
      'Authorization',
      'proxy-authorization',
      'Cookie',
      'set-cookie',
      'x-api-key',
      'apiKey',
      'api_key',
      'X-Auth-Token',
      'access_token',
      'refreshToken',
      'client_secret',
      'password',
      'passwd',
      'passphrase',
      'sessionId',
      'x-amz-security-token',
      'credentials',
      'private_key',
      'pin',
      'otp',
    ]) {
      expect(redact.isSensitive(name), name).toBe(true)
    }
  })

  it('leaves ordinary names alone, including author and the auth challenge headers', () => {
    for (const name of [
      'content-type',
      'accept',
      'user-agent',
      'traceparent',
      'x-request-id',
      'x-mock-log-id',
      'customerId',
      'author',
      'authority',
      'www-authenticate',
      'proxy-authenticate',
      'keyboard',
      'pinned',
    ]) {
      expect(redact.isSensitive(name), name).toBe(false)
    }
  })

  it('adds configured names, matched whole and case-insensitively, without removing built-ins', () => {
    const custom = createRedactor(['X-Tenant-Key', 'card_number'])
    expect(custom.isSensitive('x-tenant-key')).toBe(true)
    expect(custom.isSensitive('CARD_NUMBER')).toBe(true)
    expect(custom.isSensitive('card_number_last4')).toBe(false)
    expect(custom.isSensitive('authorization')).toBe(true)
  })

  it('redacts header values by name and keeps the rest', () => {
    expect(
      redact.headers({ authorization: 'Bearer abc', 'x-api-key': 'k', 'content-type': 'application/json' }),
    ).toEqual({ authorization: REDACTED, 'x-api-key': REDACTED, 'content-type': 'application/json' })
  })

  it('redacts query values without re-encoding anything else', () => {
    expect(redact.query('?api_key=abc&q=a%20b&page=2')).toBe(`?api_key=${REDACTED}&q=a%20b&page=2`)
    expect(redact.query('access%5Ftoken=abc&x=1')).toBe(`access%5Ftoken=${REDACTED}&x=1`)
    expect(redact.query('?token&x=1')).toBe('?token&x=1')
    expect(redact.query('')).toBe('')
    expect(redact.query('?')).toBe('?')
  })

  it('redacts JSON values under sensitive keys at any depth, whatever their type', () => {
    expect(
      redact.json({
        user: 'u1',
        password: 'p',
        auth: { scheme: 'basic', user: 'u' },
        items: [{ id: 1, token: 'tk' }],
        sessionTimeout: 30,
      }),
    ).toEqual({
      user: 'u1',
      password: REDACTED,
      auth: REDACTED,
      items: [{ id: 1, token: REDACTED }],
      sessionTimeout: REDACTED,
    })
    expect(redact.json('plain')).toBe('plain')
    expect(redact.json(null)).toBeNull()
  })

  it('redacts placeholder values whose expression reads a sensitive name', () => {
    expect(
      redact.placeholders({
        '{{header:x-api-key}}': 'k',
        '{{$.password}}': 'p',
        "{{$['client-secret']}}": 's',
        '{{query:api_key | upper}}': 'K',
        '{{$.customerId}}': 'c1',
      }),
    ).toEqual({
      '{{header:x-api-key}}': REDACTED,
      '{{$.password}}': REDACTED,
      "{{$['client-secret']}}": REDACTED,
      '{{query:api_key | upper}}': REDACTED,
      '{{$.customerId}}': 'c1',
    })
  })
})

describe('replaceInStrings', () => {
  it('replaces inside every string at any depth and leaves other values alone', () => {
    expect(replaceInStrings({ a: 'x?k=1', b: ['?k=1'], c: 3, d: null }, '?k=1', '?k=R')).toEqual({
      a: 'x?k=R',
      b: ['?k=R'],
      c: 3,
      d: null,
    })
  })
})
