// A mail server for the tests: keeps what the API sends (Smtp__Port=2525, Smtp__UseSsl=false), sends nothing out.
import net from 'node:net';

function decode(raw) {
  const [head, ...rest] = raw.split('\r\n\r\n');
  const body = rest.join('\r\n\r\n');
  const encoding = /content-transfer-encoding:\s*(\S+)/i.exec(head)?.[1].toLowerCase();
  if (encoding === 'base64') return Buffer.from(body, 'base64').toString('utf8');
  if (encoding === 'quoted-printable') {
    const bytes = body.replace(/=\r\n/g, '').replace(/=([0-9A-F]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
    return Buffer.from(bytes, 'latin1').toString('utf8');
  }
  return Buffer.from(body, 'latin1').toString('utf8');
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
  to(email) { return this.#inbox.filter((m) => m.to === email).map((m) => m.html); }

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
          this.#inbox.push({ to, html: decode(part.replace(/\r\n\.\./g, '\r\n.')) });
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
