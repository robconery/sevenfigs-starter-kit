/** One email. `text` is the plain version for clients that do not show HTML. */
export type Mail = { to: string; subject: string; html: string; text: string };

/** Sends email. Resolves true only when the provider accepted the message. */
export interface Mailer {
  send(mail: Mail): Promise<boolean>;
}
