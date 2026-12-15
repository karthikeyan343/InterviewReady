import type React from "react";

export type AvatarStatus = "Listening" | "Thinking" | "Speaking";

export interface InteractiveAvatarProps {
  status: AvatarStatus;
  audioLevel?: number;
  audioLevelRef?: React.RefObject<number>;
  modelUrl?: string;
}
