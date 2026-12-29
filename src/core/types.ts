export type CameraMode = 'chase' | 'cockpit';
export type SurfaceType = 'DIRT' | 'MUD' | 'WATER' | 'GRASS' | 'ROCK';

export interface InputState {
  throttle: number;   // 0..1
  brake: number;      // 0..1
  steer: number;      // -1..1 (left negative, right positive)
  handbrake: boolean;
}

export interface WheelTelemetry {
  worldPos: { x: number; y: number; z: number };
  suspensionLength: number;
  grounded: boolean;
  rotation: number;
  steerAngle: number;
}

export interface VehicleTelemetry {
  speedKmh: number;
  gear: string;
  rpm: number;
  fuel: number;
  surface: SurfaceType;
  isRolledOver: boolean;
  steerAngle: number;
  wheels: WheelTelemetry[];
}
