import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';
import type { ServerEvents } from './serverEvents';

/** Chat messages. */
export interface ChatHandlers {
  onMessageCreated?: (campaignId: string, message: ChatMessageDto, originClientId: string) => void;
  onMessageDeleted?: (campaignId: string, messageId: string, originClientId: string) => void;
}

export const chatEvents: ServerEvents<ChatHandlers> = {
  MessageCreated: true,
  MessageDeleted: true,
};
