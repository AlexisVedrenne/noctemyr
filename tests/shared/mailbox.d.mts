export declare class Mailbox {
  open(port?: number): Promise<void>;
  close(): void;
  /** HTML of the mails received by an address, oldest first. */
  to(email: string): string[];
  static signupLink(html: string | undefined): string | undefined;
}
