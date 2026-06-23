import * as dns from 'dns/promises';
import { smtpCheck } from './smtpClient.js';
import { getDidYouMean } from './didYouMean.js';

const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

export async function verifyEmail(email) {
  const start = Date.now();

  const response = {
    email,
    result: 'unknown',
    resultcode: 3,
    subresult: null,
    domain: null,
    mxRecords: [],
    executiontime: 0,
    error: null,
    timestamp: new Date().toISOString(),
    didyoumean: null
  };

  try {
    if (!email || typeof email !== 'string') {
      response.result = 'invalid';
      response.resultcode = 6;
      response.subresult = 'empty_or_invalid_input';
      response.error = 'Email must be a non-empty string';
      return finalize(response, start);
    }

    if (email.length > 320) {
      response.result = 'invalid';
      response.resultcode = 6;
      response.subresult = 'email_too_long';
      response.error = 'Email exceeds maximum length';
      return finalize(response, start);
    }

    const atCount = (email.match(/@/g) || []).length;
    if (atCount !== 1) {
      response.result = 'invalid';
      response.resultcode = 6;
      response.subresult = 'multiple_or_missing_at';
      response.error = 'Email must contain exactly one @ symbol';
      return finalize(response, start);
    }

    const [, domain] = email.split('@');
    response.domain = domain || null;

    if (email.includes('..')) {
      response.result = 'invalid';
      response.resultcode = 6;
      response.subresult = 'double_dots';
      response.error = 'Email contains consecutive dots';
      return finalize(response, start);
    }

    if (!EMAIL_REGEX.test(email)) {
      response.result = 'invalid';
      response.resultcode = 6;
      response.subresult = 'invalid_syntax';
      response.error = 'Email format is invalid';

      const suggestion = getDidYouMean(email);
      if (suggestion) {
        response.didyoumean = suggestion;
        response.subresult = 'typo_detected';
      }

      return finalize(response, start);
    }

    const suggestion = getDidYouMean(email);
    if (suggestion) {
      response.didyoumean = suggestion;
      response.result = 'invalid';
      response.resultcode = 6;
      response.subresult = 'typo_detected';
      response.error = 'Possible domain typo detected';
      return finalize(response, start);
    }

    let mxRecords;
    try {
      mxRecords = await dns.resolveMx(domain);
    } catch (err) {
      response.result = 'invalid';
      response.resultcode = 6;
      response.subresult = 'mx_lookup_failed';
      response.error = err?.message ?? 'MX lookup failed';
      return finalize(response, start);
    }

    if (!mxRecords || mxRecords.length === 0) {
      response.result = 'invalid';
      response.resultcode = 6;
      response.subresult = 'no_mx_records';
      response.error = 'No MX records found';
      return finalize(response, start);
    }

    mxRecords.sort((a, b) => a.priority - b.priority);
    response.mxRecords = mxRecords.map((record) => record.exchange);

    const smtpResult = await smtpCheck(response.mxRecords[0], email);
    response.result = smtpResult.result;
    response.resultcode = smtpResult.resultcode;
    response.subresult = smtpResult.subresult;
    response.error = smtpResult.error;

    return finalize(response, start);
  } catch (err) {
    response.result = 'unknown';
    response.resultcode = 3;
    response.subresult = 'unexpected_error';
    response.error = err?.message ?? 'Unexpected error';
    return finalize(response, start);
  }
}

function finalize(response, start) {
  response.executiontime = Number(((Date.now() - start) / 1000).toFixed(2));
  return response;
}

