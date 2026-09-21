import { defineStore, acceptHMRUpdate } from 'pinia';
import type { ChatMessageDto } from 'src/interfaces/api/world/chatMessageDto';
import notify from 'src/plugin/notify';
import { t } from 'src/plugin/i18n';
import { api } from 'src/boot/axios';
import axios from 'axios';

const baseUrl = 'chat';

export const ChatStore = defineStore('chat', {
  state: () => ({
    messages: [] as ChatMessageDto[],
    loading: false,
  }),

  getters: {
    getMessages: (state) => state.messages,
  },

  actions: {
    async fetchByCampaign(campaignId: string) {
      this.loading = true;
      try {
        const { data } = await api.get(`${baseUrl}/campaign/${campaignId}`);
        this.messages = data as ChatMessageDto[];
      } catch (error: unknown) {
        handleApiError(error);
      } finally {
        this.loading = false;
      }
    },

    async sendMessage(content: string, campaignId: string, authorId?: string | null, targetUserId?: string | null): Promise<ChatMessageDto | null> {
      try {
        const { data } = await api.post(`${baseUrl}`, { content, authorId: authorId ?? null, campaignId, targetUserId: targetUserId ?? null });
        if (data?.dto) {
          const dto = data.dto as ChatMessageDto;
          this.addMessage(dto);
          return dto;
        }
      } catch (error: unknown) {
        handleApiError(error);
      }
      return null;
    },

    async deleteMessage(id: string) {
      try {
        await api.delete(`${baseUrl}/${id}`);
      } catch (error: unknown) {
        handleApiError(error);
      }
    },

    addMessage(message: ChatMessageDto) {
      if (!this.messages.find((m) => m.id === message.id)) {
        this.messages.push(message);
      }
    },

    removeMessage(messageId: string) {
      this.messages = this.messages.filter((m) => m.id !== messageId);
    },

    clear() {
      this.messages = [];
    },
  },
});

function handleApiError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const response = error.response?.data;
    if (response?.message) {
      notify.errorNotify(response.message);
      return;
    }
    if (response?.errors) {
      const messages = Object.entries(response.errors)
        .map(([field, msgs]) => `${field}: ${(msgs as string[]).join(', ')}`)
        .join('\n');
      notify.errorNotify(messages);
      return;
    }
    notify.errorNotify(t('errors.http', { status: error.response?.status || '' }));
  } else if (error instanceof Error) {
    notify.errorNotify(error.message);
  } else {
    notify.errorNotify(t('errors.unknown'));
  }
}

if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(ChatStore, import.meta.hot));
}
