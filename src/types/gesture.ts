export type GestureKind =
  | 'move'
  | 'left_click'
  | 'drag'
  | 'right_click'
  | 'scroll'
  | 'fist';

export interface GestureConfig {
  CAMERA_INDEX: number;
  USE_DSHOW_ON_WINDOWS: boolean;
  MIRROR_CAMERA: boolean;
  SHOW_PREVIEW: boolean;
  PREVIEW_WIDTH: number;
  FRAME_MARGIN_X: number;
  FRAME_MARGIN_Y_TOP: number;
  FRAME_MARGIN_Y_BOTTOM: number;
  SENSITIVITY: number;
  SMOOTHING_MIN: number;
  SMOOTHING_MAX: number;
  PINCH_THRESHOLD: number;
  RIGHT_CLICK_THRESHOLD: number;
  PINCH_HOLD_SECONDS: number;
  CLICK_COOLDOWN_SECONDS: number;
  SCROLL_SENSITIVITY: number;
  INVERT_SCROLL: boolean;
  FIST_HOLD_SECONDS: number;
  USE_WIN32_BACKEND: boolean;
}

export const DEFAULT_CONFIG: GestureConfig = {
  CAMERA_INDEX: 0,
  USE_DSHOW_ON_WINDOWS: true,
  MIRROR_CAMERA: true,
  SHOW_PREVIEW: true,
  PREVIEW_WIDTH: 520,
  FRAME_MARGIN_X: 0.22,
  FRAME_MARGIN_Y_TOP: 0.16,
  FRAME_MARGIN_Y_BOTTOM: 0.28,
  SENSITIVITY: 1.08,
  SMOOTHING_MIN: 0.18,
  SMOOTHING_MAX: 0.58,
  PINCH_THRESHOLD: 0.34,
  RIGHT_CLICK_THRESHOLD: 0.34,
  PINCH_HOLD_SECONDS: 0.26,
  CLICK_COOLDOWN_SECONDS: 0.4,
  SCROLL_SENSITIVITY: 28,
  INVERT_SCROLL: false,
  FIST_HOLD_SECONDS: 0.55,
  USE_WIN32_BACKEND: true,
};

export interface GestureSpec {
  id: GestureKind;
  name: string;
  trigger: string;
  action: string;
  shortcutKey: string;
}

export const GESTURE_SPECS: GestureSpec[] = [
  {
    id: 'move',
    name: 'Move Cursor',
    trigger: 'Index finger extended',
    action: 'Adaptive smoothed cursor tracking inside center zone',
    shortcutKey: '1',
  },
  {
    id: 'left_click',
    name: 'Left Click',
    trigger: 'Quick pinch (Thumb + Index)',
    action: 'Single left click with cooldown lock',
    shortcutKey: '2',
  },
  {
    id: 'drag',
    name: 'Click & Drag',
    trigger: 'Pinch & hold > 0.26s, release to drop',
    action: 'Holds left mouse button until fingers separate',
    shortcutKey: '3',
  },
  {
    id: 'right_click',
    name: 'Right Click',
    trigger: 'Pinch (Thumb + Middle)',
    action: 'Opens context menu with cooldown protection',
    shortcutKey: '4',
  },
  {
    id: 'scroll',
    name: 'Vertical Scroll',
    trigger: 'Two fingers up, move up or down',
    action: 'Smooth vertical scrolling while locking cursor',
    shortcutKey: '5',
  },
  {
    id: 'fist',
    name: 'Pause / Resume',
    trigger: 'Closed fist held briefly',
    action: 'Freezes or resumes all mouse input safely',
    shortcutKey: '6',
  },
];
