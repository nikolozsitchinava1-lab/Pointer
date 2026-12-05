import React, { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, Hand, Pause, Play, RotateCcw } from 'lucide-react';
import { GestureConfig, GestureKind, GESTURE_SPECS } from '../types/gesture';

interface GestureSandboxProps {
  config: GestureConfig;
}

interface Point2D {
  x: number;
  y: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Generates 21 MediaPipe-style normalized hand landmarks centered around an anchor
 * so the simulated OpenCV preview accurately visualizes each gesture pose.
 */
function buildSimulatedLandmarks(
  anchorX: number,
  anchorY: number,
  gesture: GestureKind,
  scrollOffset: number
): Point2D[] {
  const wrist: Point2D = { x: anchorX, y: anchorY + 0.16 };
  const scale = 0.22;

  const isFist = gesture === 'fist';
  const isLeftPinch = gesture === 'left_click' || gesture === 'drag';
  const isRightPinch = gesture === 'right_click';
  const isScroll = gesture === 'scroll';

  const scrollDy = isScroll ? Math.sin(scrollOffset * 0.25) * 0.02 : 0;

  // Base knuckle (MCP) positions
  const thumbCmc = { x: wrist.x - 0.16 * scale, y: wrist.y - 0.14 * scale };
  const thumbMcp = { x: wrist.x - 0.28 * scale, y: wrist.y - 0.34 * scale };
  const indexMcp = { x: wrist.x - 0.14 * scale, y: wrist.y - 0.62 * scale };
  const middleMcp = { x: wrist.x + 0.01 * scale, y: wrist.y - 0.66 * scale };
  const ringMcp = { x: wrist.x + 0.15 * scale, y: wrist.y - 0.61 * scale };
  const pinkyMcp = { x: wrist.x + 0.28 * scale, y: wrist.y - 0.53 * scale };

  // Index tip sits at anchorX, anchorY when pointing
  const indexTip = isFist
    ? { x: indexMcp.x + 0.02 * scale, y: indexMcp.y + 0.16 * scale }
    : isLeftPinch
      ? { x: anchorX - 0.01, y: anchorY + 0.01 }
      : { x: anchorX, y: anchorY + scrollDy };

  const indexPip = {
    x: (indexMcp.x + indexTip.x) * 0.5,
    y: (indexMcp.y + indexTip.y) * 0.5 - 0.02 * scale,
  };
  const indexDip = {
    x: indexMcp.x + (indexTip.x - indexMcp.x) * 0.78,
    y: indexMcp.y + (indexTip.y - indexMcp.y) * 0.78,
  };

  // Middle finger
  const middleUp = isScroll;
  const middleTip = isFist
    ? { x: middleMcp.x, y: middleMcp.y + 0.18 * scale }
    : isRightPinch
      ? { x: anchorX - 0.015, y: anchorY + 0.02 }
      : middleUp
        ? { x: anchorX + 0.22 * scale, y: anchorY - 0.02 + scrollDy }
        : { x: middleMcp.x + 0.02 * scale, y: middleMcp.y + 0.14 * scale };

  const middlePip = {
    x: (middleMcp.x + middleTip.x) * 0.5,
    y: (middleMcp.y + middleTip.y) * 0.5 - (middleUp ? 0.01 : -0.02) * scale,
  };
  const middleDip = {
    x: middleMcp.x + (middleTip.x - middleMcp.x) * 0.76,
    y: middleMcp.y + (middleTip.y - middleMcp.y) * 0.76,
  };

  // Ring & Pinky (curled in all mouse poses)
  const ringPip = { x: ringMcp.x + 0.01 * scale, y: ringMcp.y + 0.04 * scale };
  const ringDip = { x: ringMcp.x + 0.01 * scale, y: ringMcp.y + 0.12 * scale };
  const ringTip = { x: ringMcp.x, y: ringMcp.y + 0.18 * scale };

  const pinkyPip = { x: pinkyMcp.x, y: pinkyMcp.y + 0.04 * scale };
  const pinkyDip = { x: pinkyMcp.x - 0.01 * scale, y: pinkyMcp.y + 0.11 * scale };
  const pinkyTip = { x: pinkyMcp.x - 0.02 * scale, y: pinkyMcp.y + 0.16 * scale };

  // Thumb
  const thumbTip = isLeftPinch
    ? { x: indexTip.x - 0.008, y: indexTip.y + 0.006 }
    : isRightPinch
      ? { x: middleTip.x - 0.008, y: middleTip.y + 0.006 }
      : isFist
        ? { x: indexMcp.x + 0.05 * scale, y: indexMcp.y + 0.06 * scale }
        : { x: thumbMcp.x - 0.12 * scale, y: thumbMcp.y - 0.16 * scale };

  const thumbIp = {
    x: (thumbMcp.x + thumbTip.x) * 0.52,
    y: (thumbMcp.y + thumbTip.y) * 0.52,
  };

  return [
    wrist,
    thumbCmc,
    thumbMcp,
    thumbIp,
    thumbTip,
    indexMcp,
    indexPip,
    indexDip,
    indexTip,
    middleMcp,
    middlePip,
    middleDip,
    middleTip,
    ringMcp,
    ringPip,
    ringDip,
    ringTip,
    pinkyMcp,
    pinkyPip,
    pinkyDip,
    pinkyTip,
  ];
}

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

const SCROLL_ITEMS = [
  'Finder — Macintosh HD',
  'System Settings — Privacy & Accessibility',
  'Terminal — mac_receiver.py',
  'Safari — Release Notes',
  'Notes — Gesture Calibration',
  'Activity Monitor — CPU & GPU',
  'Photos — Camera Roll',
  'Music — Studio Mix',
  'Calendar — Engineering Sync',
  'Mail — Inbox (3)',
  'Preview — Architecture Diagram',
  'Xcode — CoreGraphics Test',
];

export const GestureSandbox: React.FC<GestureSandboxProps> = ({ config }) => {
  const [activeGesture, setActiveGesture] = useState<GestureKind>('move');
  const [paused, setPaused] = useState(false);
  const [webcamActive, setWebcamActive] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);

  // Raw hand coordinates in camera frame [0..1]
  const [rawHand, setRawHand] = useState<Point2D>({ x: 0.5, y: 0.45 });
  // Smoothed cursor coordinates in target screen [0..1]
  const [cursorPos, setCursorPos] = useState<Point2D>({ x: 0.5, y: 0.5 });

  // Interactive Mac desktop sandbox state
  const [clickCount, setClickCount] = useState(0);
  const [lastEventLabel, setLastEventLabel] = useState('Ready — move pointer over camera frame');
  const [cardPos, setCardPos] = useState<Point2D>({ x: 52, y: 48 });
  const [isDraggingCard, setIsDraggingCard] = useState(false);
  const [contextMenuOpen, setContextMenuOpen] = useState<Point2D | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [cooldownActive, setCooldownActive] = useState(false);
  const [scrollTick, setScrollTick] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const smoothRef = useRef<Point2D>({ x: 0.5, y: 0.5 });
  const prevRawRef = useRef<Point2D>({ x: 0.5, y: 0.45 });
  const lastClickRef = useRef<number>(0);
  const dragOffsetRef = useRef<Point2D>({ x: 0, y: 0 });
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Stop webcam stream on unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const toggleWebcam = async () => {
    if (webcamActive) {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setWebcamActive(false);
      setWebcamError(null);
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setWebcamError('Camera API is unavailable in this browser context.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setWebcamActive(true);
      setWebcamError(null);
    } catch {
      setWebcamError('Camera permission denied or no webcam detected. Use the interactive hand rig below.');
    }
  };

  // Run adaptive smoothing loop matching Python's GestureController._update_cursor
  useEffect(() => {
    let rafId = 0;

    const tick = () => {
      if (!paused && activeGesture !== 'fist' && activeGesture !== 'scroll') {
        const mx = config.FRAME_MARGIN_X;
        const myTop = config.FRAME_MARGIN_Y_TOP;
        const myBot = config.FRAME_MARGIN_Y_BOTTOM;

        let rx = (rawHand.x - mx) / Math.max(0.05, 1 - 2 * mx);
        let ry = (rawHand.y - myTop) / Math.max(0.05, 1 - myTop - myBot);

        rx = 0.5 + (rx - 0.5) * config.SENSITIVITY;
        ry = 0.5 + (ry - 0.5) * config.SENSITIVITY;
        rx = clamp(rx, 0, 1);
        ry = clamp(ry, 0, 1);

        const speed = Math.hypot(
          rawHand.x - prevRawRef.current.x,
          rawHand.y - prevRawRef.current.y
        );
        prevRawRef.current = rawHand;

        const velFactor = clamp(speed / 0.035, 0, 1);
        const alpha =
          config.SMOOTHING_MIN +
          velFactor * (config.SMOOTHING_MAX - config.SMOOTHING_MIN);

        smoothRef.current = {
          x: smoothRef.current.x + alpha * (rx - smoothRef.current.x),
          y: smoothRef.current.y + alpha * (ry - smoothRef.current.y),
        };

        setCursorPos({ ...smoothRef.current });

        if (isDraggingCard) {
          setCardPos({
            x: clamp(smoothRef.current.x * 100 - dragOffsetRef.current.x, 4, 62),
            y: clamp(smoothRef.current.y * 100 - dragOffsetRef.current.y, 12, 70),
          });
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [rawHand, config, paused, activeGesture, isDraggingCard]);

  const fireLeftClick = (cx: number, cy: number) => {
    if (paused) return;
    const now = performance.now() / 1000;
    if (now - lastClickRef.current < config.CLICK_COOLDOWN_SECONDS) {
      setLastEventLabel(`Cooldown blocked double-click (${config.CLICK_COOLDOWN_SECONDS.toFixed(2)}s)`);
      return;
    }
    lastClickRef.current = now;
    setCooldownActive(true);
    setTimeout(() => setCooldownActive(false), config.CLICK_COOLDOWN_SECONDS * 1000);
    setContextMenuOpen(null);
    setClickCount((c) => c + 1);
    setLastEventLabel(`Left Click at (${Math.round(cx * 1440)}, ${Math.round(cy * 900)})`);
  };

  const fireRightClick = (cx: number, cy: number) => {
    if (paused) return;
    const now = performance.now() / 1000;
    if (now - lastClickRef.current < config.CLICK_COOLDOWN_SECONDS) return;
    lastClickRef.current = now;
    setCooldownActive(true);
    setTimeout(() => setCooldownActive(false), config.CLICK_COOLDOWN_SECONDS * 1000);
    setContextMenuOpen({
      x: clamp(cx * 100, 8, 66),
      y: clamp(cy * 100, 14, 64),
    });
    setLastEventLabel(`Right Click context menu opened`);
  };

  const handleSelectGesture = (gesture: GestureKind) => {
    setActiveGesture(gesture);
    if (gesture === 'fist') {
      const nextPaused = !paused;
      setPaused(nextPaused);
      setIsDraggingCard(false);
      setLastEventLabel(nextPaused ? 'Tracking paused via Closed Fist' : 'Tracking resumed via Closed Fist');
      return;
    }

    if (paused) {
      setLastEventLabel('Ignored while paused — trigger Closed Fist to resume');
      return;
    }

    if (gesture === 'left_click') {
      setIsDraggingCard(false);
      fireLeftClick(cursorPos.x, cursorPos.y);
    } else if (gesture === 'right_click') {
      setIsDraggingCard(false);
      fireRightClick(cursorPos.x, cursorPos.y);
    } else if (gesture === 'drag') {
      setIsDraggingCard(true);
      dragOffsetRef.current = { x: 14, y: 12 };
      setLastEventLabel('Pinch held — dragging active object');
    } else if (gesture === 'scroll') {
      setIsDraggingCard(false);
      setLastEventLabel('Two-finger scroll active — move vertically in camera frame');
    } else {
      if (isDraggingCard) {
        setIsDraggingCard(false);
        setLastEventLabel('Pinch released — object dropped');
      } else {
        setLastEventLabel('Cursor moving smoothly inside comfort zone');
      }
    }
  };

  const handleCameraPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = clamp((e.clientX - rect.left) / rect.width, 0.04, 0.96);
    const ny = clamp((e.clientY - rect.top) / rect.height, 0.06, 0.94);

    if (activeGesture === 'scroll' && !paused) {
      const dy = ny - rawHand.y;
      if (Math.abs(dy) > 0.004) {
        const dir = config.NATURAL_SCROLL ? -1 : 1;
        const deltaPx = dy * config.SCROLL_SENSITIVITY * 14 * dir;
        setScrollTop((prev) => {
          const next = clamp(prev + deltaPx, 0, 260);
          if (scrollContainerRef.current) {
            scrollContainerRef.current.scrollTop = next;
          }
          return next;
        });
        setScrollTick((t) => t + 1);
      }
    }

    setRawHand({ x: nx, y: ny });
  };

  const handleCameraPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 2) {
      e.preventDefault();
      handleSelectGesture('right_click');
      return;
    }
    if (activeGesture === 'move') {
      setActiveGesture('drag');
      if (!paused) {
        setIsDraggingCard(true);
        dragOffsetRef.current = { x: 14, y: 12 };
        setLastEventLabel('Pinch held — dragging card');
      }
    }
  };

  const handleCameraPointerUp = () => {
    if (activeGesture === 'drag') {
      setIsDraggingCard(false);
      setActiveGesture('move');
      setLastEventLabel('Pinch released — dropped');
    }
  };

  const landmarks = buildSimulatedLandmarks(rawHand.x, rawHand.y, activeGesture, scrollTick);

  const roiLeft = config.FRAME_MARGIN_X * 100;
  const roiWidth = (1 - 2 * config.FRAME_MARGIN_X) * 100;
  const roiTop = config.FRAME_MARGIN_Y_TOP * 100;
  const roiHeight = (1 - config.FRAME_MARGIN_Y_TOP - config.FRAME_MARGIN_Y_BOTTOM) * 100;

  const currentGestureSpec = GESTURE_SPECS.find((g) => g.id === activeGesture)!;

  return (
    <div className="space-y-5">
      {/* Gesture Trigger Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {GESTURE_SPECS.map((spec) => {
            const active = activeGesture === spec.id;
            return (
              <button
                key={spec.id}
                type="button"
                onClick={() => handleSelectGesture(spec.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span className="font-mono text-[11px] opacity-65">{spec.shortcutKey}</span>
                <span>{spec.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !paused;
              setPaused(next);
              setIsDraggingCard(false);
              setLastEventLabel(next ? 'Paused manually' : 'Resumed tracking');
            }}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              paused
                ? 'border-amber-300 bg-amber-50 text-amber-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={toggleWebcam}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              webcamActive
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {webcamActive ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
            <span>{webcamActive ? 'Stop Webcam' : 'Preview Webcam'}</span>
          </button>
        </div>
      </div>

      {webcamError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
          {webcamError}
        </div>
      )}

      {/* Main Split: Camera Tracking Preview + Simulated Mac Desktop */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 items-stretch">
        {/* Left: OpenCV Preview Window Simulation */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 bg-slate-50">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Hand className="h-3.5 w-3.5 text-slate-500" />
              <span className="font-medium text-slate-900">OpenCV Camera Preview</span>
              <span aria-hidden="true">·</span>
              <span>{config.MIRROR_CAMERA ? 'Mirrored' : 'Unmirrored'}</span>
            </div>
            <span className="font-mono text-[11px] text-slate-500 tabular-nums">
              {config.PREVIEW_WIDTH}px · Q to quit
            </span>
          </div>

          <div
            onPointerMove={handleCameraPointerMove}
            onPointerDown={handleCameraPointerDown}
            onPointerUp={handleCameraPointerUp}
            onContextMenu={(e) => e.preventDefault()}
            className="relative aspect-[16/10] w-full select-none overflow-hidden bg-slate-900 cursor-crosshair"
          >
            {/* Optional live webcam feed */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-200 ${
                webcamActive ? 'opacity-70' : 'opacity-0 pointer-events-none'
              } ${config.MIRROR_CAMERA ? '-scale-x-100' : ''}`}
            />

            {/* Subtle calibration grid */}
            <div
              className="absolute inset-0 opacity-20 pointer-events-none"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)',
                backgroundSize: '40px 40px',
              }}
            />

            {/* OpenCV Top Banner */}
            <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-slate-950/80 px-3.5 py-2 text-xs text-slate-100 backdrop-blur-xs">
              <span className="font-medium truncate">
                Gesture: {paused ? 'Paused (Make Fist to Resume)' : currentGestureSpec.name}
              </span>
              <span className="font-mono text-[11px] text-slate-400 shrink-0">
                [{config.TARGET_MODE === 'remote_mac' ? 'MAC REMOTE' : 'LOCAL'}] Q: Quit
              </span>
            </div>

            {/* Active Comfort Zone ROI Box */}
            <div
              className={`absolute border-2 transition-colors pointer-events-none ${
                paused
                  ? 'border-slate-500/60 bg-slate-800/10'
                  : 'border-amber-400/90 bg-amber-400/5'
              }`}
              style={{
                left: `${roiLeft}%`,
                top: `${roiTop}%`,
                width: `${roiWidth}%`,
                height: `${roiHeight}%`,
              }}
            >
              <span className="absolute -top-5 left-0 font-mono text-[10px] text-amber-300">
                Active Comfort Zone ({Math.round(roiWidth)}% × {Math.round(roiHeight)}%)
              </span>
            </div>

            {/* 21-Landmark Hand Skeleton SVG */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 h-full w-full pointer-events-none"
            >
              {HAND_CONNECTIONS.map(([a, b], idx) => (
                <line
                  key={idx}
                  x1={landmarks[a].x * 100}
                  y1={landmarks[a].y * 100}
                  x2={landmarks[b].x * 100}
                  y2={landmarks[b].y * 100}
                  stroke={paused ? '#64748b' : '#38bdf8'}
                  strokeWidth="0.65"
                  strokeLinecap="round"
                />
              ))}
              {landmarks.map((pt, idx) => {
                const isTip = idx === 4 || idx === 8 || idx === 12;
                return (
                  <circle
                    key={idx}
                    cx={pt.x * 100}
                    cy={pt.y * 100}
                    r={isTip ? 1.25 : 0.75}
                    fill={
                      paused
                        ? '#94a3b8'
                        : idx === 8
                          ? '#f59e0b'
                          : idx === 4
                            ? '#10b981'
                            : '#f8fafc'
                    }
                  />
                );
              })}
            </svg>

            <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] text-slate-300 pointer-events-none">
              <span>Move mouse inside frame to test ROI & smoothing · Drag to pinch</span>
              <span className="font-mono tabular-nums text-slate-400">
                ({rawHand.x.toFixed(2)}, {rawHand.y.toFixed(2)})
              </span>
            </div>
          </div>
        </div>

        {/* Right: Simulated Mac Target Desktop */}
        <div className="flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 bg-slate-50">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span className="font-medium text-slate-900">Target Mac Screen</span>
              <span aria-hidden="true">·</span>
              <span>{config.TARGET_MODE === 'remote_mac' ? `UDP -> ${config.REMOTE_MAC_HOST}` : 'Local Quartz / PyAutoGUI'}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setCardPos({ x: 52, y: 48 });
                setClickCount(0);
                setContextMenuOpen(null);
                setScrollTop(0);
                if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
              }}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          </div>

          <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 select-none">
            {/* Simulated macOS Menu Bar */}
            <div className="flex items-center justify-between bg-white/90 border-b border-slate-200 px-3.5 py-1.5 text-[11px] text-slate-700">
              <div className="flex items-center gap-3 font-medium">
                <span>Finder</span>
                <span className="text-slate-400">File</span>
                <span className="text-slate-400">Edit</span>
                <span className="text-slate-400">View</span>
              </div>
              <span className="font-mono tabular-nums text-slate-500">
                Cursor {Math.round(cursorPos.x * 1440)}, {Math.round(cursorPos.y * 900)}
              </span>
            </div>

            {/* Click Target Button */}
            <div className="absolute left-4 top-11 w-[44%] rounded-lg border border-slate-200 bg-white p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-900">Click & Cooldown Test</span>
                <span className="font-mono text-xs tabular-nums text-slate-500">{clickCount} clicks</span>
              </div>
              <button
                type="button"
                onClick={() => fireLeftClick(cursorPos.x, cursorPos.y)}
                className="w-full rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {cooldownActive ? 'Cooldown Active...' : 'Trigger Quick Pinch'}
              </button>
            </div>

            {/* Scrollable List Target */}
            <div className="absolute left-4 bottom-4 top-[148px] w-[44%] rounded-lg border border-slate-200 bg-white overflow-hidden flex flex-col">
              <div className="flex items-center justify-between border-b border-slate-100 px-3 py-1.5 text-[11px] font-medium text-slate-600">
                <span>Two-Finger Scroll Zone</span>
                <span className="font-mono tabular-nums text-slate-400">{Math.round(scrollTop)}px</span>
              </div>
              <div
                ref={scrollContainerRef}
                className="flex-1 overflow-y-auto divide-y divide-slate-100 text-xs"
              >
                {SCROLL_ITEMS.map((item, i) => (
                  <div key={i} className="px-3 py-1.5 text-slate-700 truncate">
                    {item}
                  </div>
                ))}
              </div>
            </div>

            {/* Draggable Window Card */}
            <div
              className={`absolute w-[38%] rounded-lg border bg-white p-3 transition-shadow ${
                isDraggingCard
                  ? 'border-blue-500 shadow-lg ring-2 ring-blue-500/20'
                  : 'border-slate-200 shadow-sm'
              }`}
              style={{
                left: `${cardPos.x}%`,
                top: `${cardPos.y}%`,
              }}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-900">Draggable Window</span>
                <span className="font-mono text-[10px] text-slate-500">
                  {isDraggingCard ? 'Dragging' : 'Pinch & Hold'}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-500">
                Select &ldquo;Click & Drag&rdquo; or press and hold on the camera frame to move this window.
              </p>
            </div>

            {/* Right-Click Context Menu */}
            {contextMenuOpen && (
              <div
                className="absolute z-20 w-40 rounded-lg border border-slate-200 bg-white py-1 shadow-md text-xs text-slate-700"
                style={{ left: `${contextMenuOpen.x}%`, top: `${contextMenuOpen.y}%` }}
              >
                <button
                  type="button"
                  onClick={() => setContextMenuOpen(null)}
                  className="w-full px-3 py-1.5 text-left hover:bg-slate-100 cursor-pointer"
                >
                  New Folder
                </button>
                <button
                  type="button"
                  onClick={() => setContextMenuOpen(null)}
                  className="w-full px-3 py-1.5 text-left hover:bg-slate-100 cursor-pointer"
                >
                  Get Info
                </button>
                <button
                  type="button"
                  onClick={() => setContextMenuOpen(null)}
                  className="w-full px-3 py-1.5 text-left text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  Close Menu
                </button>
              </div>
            )}

            {/* Simulated Mac Cursor Pointer */}
            <div
              className="pointer-events-none absolute z-30 -translate-x-1 -translate-y-1"
              style={{
                left: `${cursorPos.x * 100}%`,
                top: `${cursorPos.y * 100}%`,
                opacity: paused ? 0.4 : 1,
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" className="drop-shadow-sm">
                <path
                  d="M4 2L20 11L12.5 13.5L9.5 21L4 2Z"
                  fill={isDraggingCard ? '#2563eb' : '#0f172a'}
                  stroke="#ffffff"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Paused Scrim */}
            {paused && (
              <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-slate-900/15">
                <div className="rounded-lg border border-slate-300 bg-white/95 px-4 py-2 text-xs font-medium text-slate-900 shadow-sm">
                  Tracking Paused — Trigger Closed Fist to Resume
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live Event Readout Strip */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs">
        <div className="flex items-center gap-2 text-slate-700">
          <span className="font-medium text-slate-900">Last Gesture Event:</span>
          <span>{lastEventLabel}</span>
        </div>
        <div className="flex items-center gap-4 font-mono tabular-nums text-slate-500">
          <span>Smoothing: {config.SMOOTHING_MIN.toFixed(2)}–{config.SMOOTHING_MAX.toFixed(2)}</span>
          <span>Pinch Ratio: {config.PINCH_THRESHOLD.toFixed(2)}</span>
          <span>Cooldown: {config.CLICK_COOLDOWN_SECONDS.toFixed(2)}s</span>
        </div>
      </div>
    </div>
  );
};
