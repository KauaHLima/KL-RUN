import { createLogger } from '@/lib/logger';

export interface EmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly template: string;
}

export interface EmailProvider {
  send(message: EmailMessage): Promise<{ simulated: true }>;
}

/**
 * Driver simulado de e-mail (integração real fora do escopo deste bloco).
 */
export const simulatedEmailProvider: EmailProvider = {
  async send(message) {
    createLogger().info('email.simulated', {
      template: message.template,
      subjectLength: message.subject.length,
    });
    return { simulated: true };
  },
};
