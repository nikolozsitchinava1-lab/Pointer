import { GestureConfig } from '../types/gesture';

function pyBool(val: boolean): string {
  return val ? 'True' : 'False';
}

function pyNum(val: number, decimals = 2): string {
  return Number.isInteger(val) && decimals === 0 ? String(val) : val.toFixed(decimals);
}

/**
 * Replaces the CONFIG dictionary values inside gesture_control.py with the user's live settings.
 */
export function applyConfigToPython(template: string, cfg: GestureConfig): string {
  const replacements: Array<[string, string]> = [
    ['"TARGET_MODE"', `"${cfg.TARGET_MODE}"`],
    ['"REMOTE_MAC_HOST"', `"${cfg.REMOTE_MAC_HOST.replace(/"/g, '')}"`],
    ['"REMOTE_MAC_PORT"', String(Math.round(cfg.REMOTE_MAC_PORT))],
    ['"CAMERA_INDEX"', String(Math.round(cfg.CAMERA_INDEX))],
    ['"MIRROR_CAMERA"', pyBool(cfg.MIRROR_CAMERA)],
    ['"SHOW_PREVIEW"', pyBool(cfg.SHOW_PREVIEW)],
    ['"PREVIEW_WIDTH"', String(Math.round(cfg.PREVIEW_WIDTH))],
    ['"FRAME_MARGIN_X"', pyNum(cfg.FRAME_MARGIN_X, 2)],
    ['"FRAME_MARGIN_Y_TOP"', pyNum(cfg.FRAME_MARGIN_Y_TOP, 2)],
    ['"FRAME_MARGIN_Y_BOTTOM"', pyNum(cfg.FRAME_MARGIN_Y_BOTTOM, 2)],
    ['"SENSITIVITY"', pyNum(cfg.SENSITIVITY, 2)],
    ['"SMOOTHING_MIN"', pyNum(cfg.SMOOTHING_MIN, 2)],
    ['"SMOOTHING_MAX"', pyNum(cfg.SMOOTHING_MAX, 2)],
    ['"PINCH_THRESHOLD"', pyNum(cfg.PINCH_THRESHOLD, 2)],
    ['"RIGHT_CLICK_THRESHOLD"', pyNum(cfg.RIGHT_CLICK_THRESHOLD, 2)],
    ['"PINCH_HOLD_SECONDS"', pyNum(cfg.PINCH_HOLD_SECONDS, 2)],
    ['"CLICK_COOLDOWN_SECONDS"', pyNum(cfg.CLICK_COOLDOWN_SECONDS, 2)],
    ['"SCROLL_SENSITIVITY"', pyNum(cfg.SCROLL_SENSITIVITY, 1)],
    ['"NATURAL_SCROLL"', pyBool(cfg.NATURAL_SCROLL)],
    ['"FIST_HOLD_SECONDS"', pyNum(cfg.FIST_HOLD_SECONDS, 2)],
    ['"USE_QUARTZ_ON_MAC"', pyBool(cfg.USE_QUARTZ_ON_MAC)],
  ];

  let result = template;
  for (const [key, value] of replacements) {
    const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escapedKey}:\\s*)([^,#\\n]+)`, 'g');
    result = result.replace(regex, `$1${value}`);
  }
  return result;
}
