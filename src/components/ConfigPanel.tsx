import React from 'react';
import { RotateCcw } from 'lucide-react';
import { DEFAULT_CONFIG, GestureConfig } from '../types/gesture';

interface ConfigPanelProps {
  config: GestureConfig;
  onChange: (next: GestureConfig) => void;
}

interface SliderRowProps {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (val: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  hint,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-baseline justify-between gap-2">
      <label className="text-xs font-medium text-slate-800">{label}</label>
      <span className="font-mono text-xs tabular-nums text-slate-600">
        {step >= 1 ? Math.round(value) : value.toFixed(2)}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-slate-900"
    />
    <p className="text-[11px] text-slate-500">{hint}</p>
  </div>
);

export const ConfigPanel: React.FC<ConfigPanelProps> = ({ config, onChange }) => {
  const update = <K extends keyof GestureConfig>(key: K, value: GestureConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  return (
    <aside className="rounded-xl border border-slate-200 bg-white p-5 space-y-6">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Python CONFIG Settings</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Changes update the sandbox and exported Windows script immediately.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_CONFIG)}
          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3 w-3" />
          <span>Defaults</span>
        </button>
      </div>

      {/* Comfort Zone & Smoothing */}
      <div className="space-y-4">
        <span className="block text-xs font-semibold text-slate-900">Comfort Zone & Smoothing</span>

        <SliderRow
          label="Horizontal Margin (FRAME_MARGIN_X)"
          hint="Larger margin = smaller hand sweep covers full width"
          value={config.FRAME_MARGIN_X}
          min={0.08}
          max={0.36}
          step={0.02}
          onChange={(v) => update('FRAME_MARGIN_X', v)}
        />

        <SliderRow
          label="Top Margin (FRAME_MARGIN_Y_TOP)"
          hint="Inset from top of camera frame"
          value={config.FRAME_MARGIN_Y_TOP}
          min={0.05}
          max={0.32}
          step={0.02}
          onChange={(v) => update('FRAME_MARGIN_Y_TOP', v)}
        />

        <SliderRow
          label="Bottom Margin (FRAME_MARGIN_Y_BOTTOM)"
          hint="Keeps your arm at a comfortable resting height"
          value={config.FRAME_MARGIN_Y_BOTTOM}
          min={0.10}
          max={0.40}
          step={0.02}
          onChange={(v) => update('FRAME_MARGIN_Y_BOTTOM', v)}
        />

        <SliderRow
          label="Cursor Sensitivity (SENSITIVITY)"
          hint="1.0 maps exact active box; higher reaches corners faster"
          value={config.SENSITIVITY}
          min={0.75}
          max={1.60}
          step={0.02}
          unit="×"
          onChange={(v) => update('SENSITIVITY', v)}
        />

        <SliderRow
          label="Precision Smoothing (SMOOTHING_MIN)"
          hint="Lower = steadier cursor when hovering small buttons"
          value={config.SMOOTHING_MIN}
          min={0.06}
          max={0.45}
          step={0.02}
          onChange={(v) => update('SMOOTHING_MIN', v)}
        />

        <SliderRow
          label="Fast Sweep Smoothing (SMOOTHING_MAX)"
          hint="Higher = less lag during quick sweeps across the screen"
          value={config.SMOOTHING_MAX}
          min={0.25}
          max={0.90}
          step={0.02}
          onChange={(v) => update('SMOOTHING_MAX', v)}
        />
      </div>

      {/* Pinch & Scroll */}
      <div className="space-y-4 border-t border-slate-100 pt-4">
        <span className="block text-xs font-semibold text-slate-900">Pinch, Cooldown & Scroll</span>

        <SliderRow
          label="Pinch Distance Ratio (PINCH_THRESHOLD)"
          hint="Thumb-to-index ratio relative to palm size"
          value={config.PINCH_THRESHOLD}
          min={0.20}
          max={0.50}
          step={0.02}
          onChange={(v) => update('PINCH_THRESHOLD', v)}
        />

        <SliderRow
          label="Hold-to-Drag Delay (PINCH_HOLD_SECONDS)"
          hint="Hold longer than this to drag instead of clicking"
          value={config.PINCH_HOLD_SECONDS}
          min={0.15}
          max={0.55}
          step={0.02}
          unit="s"
          onChange={(v) => update('PINCH_HOLD_SECONDS', v)}
        />

        <SliderRow
          label="Click Cooldown (CLICK_COOLDOWN_SECONDS)"
          hint="Prevents accidental double-clicks"
          value={config.CLICK_COOLDOWN_SECONDS}
          min={0.15}
          max={0.85}
          step={0.05}
          unit="s"
          onChange={(v) => update('CLICK_COOLDOWN_SECONDS', v)}
        />

        <SliderRow
          label="Scroll Speed (SCROLL_SENSITIVITY)"
          hint="Vertical scroll multiplier for two-finger gesture"
          value={config.SCROLL_SENSITIVITY}
          min={10}
          max={60}
          step={2}
          onChange={(v) => update('SCROLL_SENSITIVITY', v)}
        />
      </div>

      {/* Windows & Camera Toggles */}
      <div className="space-y-2.5 border-t border-slate-100 pt-4 text-xs">
        <span className="block text-xs font-semibold text-slate-900 mb-1">Windows Camera & Input</span>

        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-slate-700">Mirror camera horizontally</span>
          <input
            type="checkbox"
            checked={config.MIRROR_CAMERA}
            onChange={(e) => update('MIRROR_CAMERA', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-slate-900"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-slate-700">Fast DirectShow webcam (CAP_DSHOW)</span>
          <input
            type="checkbox"
            checked={config.USE_DSHOW_ON_WINDOWS}
            onChange={(e) => update('USE_DSHOW_ON_WINDOWS', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-slate-900"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-slate-700">Native Win32 DPI-aware mouse backend</span>
          <input
            type="checkbox"
            checked={config.USE_WIN32_BACKEND}
            onChange={(e) => update('USE_WIN32_BACKEND', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-slate-900"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-slate-700">Invert scroll direction</span>
          <input
            type="checkbox"
            checked={config.INVERT_SCROLL}
            onChange={(e) => update('INVERT_SCROLL', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-slate-900"
          />
        </label>

        <label className="flex items-center justify-between cursor-pointer">
          <span className="text-slate-700">Show OpenCV preview window</span>
          <input
            type="checkbox"
            checked={config.SHOW_PREVIEW}
            onChange={(e) => update('SHOW_PREVIEW', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-slate-900"
          />
        </label>
      </div>
    </aside>
  );
};
