# Email Verification Module (Node.js + SMTP)

## Setup

```bash
cd email-verifier
npm install
npm test
```

## Usage

```js
import { verifyEmail } from './src/verifyEmail.js';

const result = await verifyEmail('user@gmial.com');
console.log(result);
```

## Output shape

`verifyEmail(email)` returns:

- `result`: `"valid" | "invalid" | "unknown"`
- `resultcode`: `1` (valid), `6` (invalid), `3` (unknown)
- `subresult`: detailed reason (e.g. `mailbox_exists`, `typo_detected`, `mx_lookup_failed`, `greylisted`, ...)

