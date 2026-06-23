import net from 'net';

function parseSmtpCode(text) {
  const code = Number.parseInt(text.slice(0, 3), 10);
  return Number.isFinite(code) ? code : null;
}

export async function smtpCheck(mxHost, email, timeout = 8000) {
  return new Promise((resolve) => {
    const socket = net.createConnection(25, mxHost);

    let step = 0;
    let finished = false;

    const closeWith = (result) => {
      if (finished) return;
      finished = true;
      try {
        socket.destroy();
      } catch {
        // ignore
      }
      resolve(result);
    };

    socket.setTimeout(timeout);

    socket.on('timeout', () => {
      closeWith({
        result: 'unknown',
        resultcode: 3,
        subresult: 'connection_timeout',
        error: 'SMTP connection timed out'
      });
    });

    socket.on('error', (err) => {
      closeWith({
        result: 'unknown',
        resultcode: 3,
        subresult: 'connection_error',
        error: err?.message ?? 'SMTP connection error'
      });
    });

    socket.on('data', (buffer) => {
      const response = buffer.toString('utf8');
      const code = parseSmtpCode(response);
      if (!code) return;

      if (step === 0 && code === 220) {
        socket.write('HELO localhost\r\n');
        step = 1;
        return;
      }

      if (step === 1 && code === 250) {
        socket.write('MAIL FROM:<verify@example.com>\r\n');
        step = 2;
        return;
      }

      if (step === 2 && code === 250) {
        socket.write(`RCPT TO:<${email}>\r\n`);
        step = 3;
        return;
      }

      if (step === 3) {
        if (code === 250) {
          closeWith({
            result: 'valid',
            resultcode: 1,
            subresult: 'mailbox_exists',
            error: null
          });
          return;
        }

        if (code === 550 || code === 551 || code === 553) {
          closeWith({
            result: 'invalid',
            resultcode: 6,
            subresult: 'mailbox_does_not_exist',
            error: response.trim()
          });
          return;
        }

        if (code === 450 || code === 451 || code === 452) {
          closeWith({
            result: 'unknown',
            resultcode: 3,
            subresult: 'greylisted',
            error: response.trim()
          });
          return;
        }

        closeWith({
          result: 'unknown',
          resultcode: 3,
          subresult: 'smtp_unhandled_response',
          error: response.trim()
        });
      }
    });
  });
}

