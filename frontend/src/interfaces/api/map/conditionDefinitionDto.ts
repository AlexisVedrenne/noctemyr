export interface ConditionDefinitionDto {
  id: string;
  key: string;
  label: string;
  iconMdi: string;
  color: string;
  animationType: 'none' | 'pulse' | 'glow' | 'shake' | 'flash' | 'rotate';
  animationSpeed: 'slow' | 'normal' | 'fast';
  showAura: boolean;
  auraSize: 'small' | 'medium' | 'large';
  createdAt: string;
  updatedAt: string;
}
