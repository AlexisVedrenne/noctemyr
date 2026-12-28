// A mail server for the tests: keeps what the API sends (Smtp__Port=2525, Smtp__UseSsl=false), sends nothing out.
import net from 'node:net';

const header = (head, name) => new RegExp(`^${name}:\\s*(.*(?:\\r\\n[ \\t].*)*)`, 'im').exec(head)?.[1].replace(/\r\n[ \t]/g, ' ') ?? '';

function decode(body, encoding) {
  if (/base64/i.test(encoding)) return Buffer.from(body, 'base64');
  if (/quoted-printable/i.test(encoding)) {
    const bytes = body.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
    return Buffer.from(bytes, 'latin1');
  }
  return Buffer.from(body, 'latin1');
}

/** Every part of a mail, the ones inside other parts included: { type, id, content }. */
function partsOf(raw) {
  const cut = raw.indexOf('\r\n\r\n');
  const head = raw.slice(0, cut), body = raw.slice(cut + 4);
  const type = header(head, 'content-type');
  const boundary = /boundary="?([^";]+)"?/i.exec(type)?.[1];
  if (boundary) return body.split(`--${boundary}`).slice(1, -1).flatMap((part) => partsOf(part.replace(/^\r\n/, '')));
  return [{ type: type.split(';')[0].toLowerCase(), id: header(head, 'content-id').replace(/[<>]/g, ''), content: decode(body, header(head, 'content-transfer-encoding')) }];
}

export class Mailbox {
  #inbox = [];
  #server = net.createServer((socket) => this.#serve(socket));

  open(port = Number(process.env.NOCTARIS_SMTP_PORT ?? 2525)) {
    return new Promise((resolve, reject) => {
      this.#server.once('error', reject);
      this.#server.listen(port, '127.0.0.1', () => resolve());
    });
  }

  close() { this.#server.close(); }

  /** HTML of the mails received by an address, oldest first. */
  to(email) { return this.mails(email).map((m) => m.html); }

  /** Mails received by an address, oldest first: { html, text, parts }. */
  mails(email) { return this.#inbox.filter((m) => m.to === email); }

  /** The sign-up link of a mail, if it has one. */
  static signupLink(html) {
    return /href="([^"]*\/register\?[^"]*)"/.exec(html ?? '')?.[1].replaceAll('&amp;', '&');
  }

  #serve(socket) {
    socket.setEncoding('latin1');
    socket.on('error', () => {});
    let buffer = '', data = false, to = null;
    socket.write('220 test\r\n');
    socket.on('data', (chunk) => {
      buffer += chunk;
      for (;;) {
        const end = data ? buffer.indexOf('\r\n.\r\n') : buffer.indexOf('\r\n');
        if (end < 0) return;
        const part = buffer.slice(0, end);
        buffer = buffer.slice(end + (data ? 5 : 2));
        if (data) {
          const parts = partsOf(part.replace(/\r\n\.\./g, '\r\n.'));
          const read = (type) => parts.find((p) => p.type === type)?.content.toString('utf8') ?? '';
          this.#inbox.push({ to, html: read('text/html'), text: read('text/plain'), parts });
          data = false;
          socket.write('250 kept\r\n');
        } else if (/^RCPT TO:/i.test(part)) { to = /<(.*)>/.exec(part)[1]; socket.write('250 ok\r\n'); }
        else if (/^DATA/i.test(part)) { data = true; socket.write('354 go\r\n'); }
        else if (/^QUIT/i.test(part)) { socket.end('221 bye\r\n'); return; }
        else socket.write('250 ok\r\n');
      }
    });
  }
}
