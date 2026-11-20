/** SignalR TokenUpdated payload (delta, not the full TokenDto). Mirror of DTOs/Token/TokenUpdatedPayload.cs. */
export interface TokenUpdatedPayload {
  id: string;
  positionX: number;
  positionY: number;
  rotation: number;
}
