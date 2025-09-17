'use client';
import { useCamera } from '@/hooks/useCamera';
import { Button } from '@/components/ui/Button';
import { useCallback, useEffect, useRef, useState } from 'react';
type CameraCaptureProps = {
  onCapture: (dataUrl: string) => void | Promise<void>;
  disabled?: boolean;
  className?: string;
  /** When true, continuously captures frames at the specified FPS while the camera is active. */
  continuous?: boolean;
  /** Frames per second to capture when in continuous mode. Defaults to 1. */
  fps?: number;
  /** Show a tiny UI toggle to switch between manual and continuous capture. Default: false. */
  showContinuousToggle?: boolean;
  /** Show a small FPS input when the toggle is shown. Default: false. */
  showFpsControl?: boolean;
};
/**
 * CameraCapture
 * - Start/stop camera and show a live preview.
 * - Capture sends the current frame via onCapture, but does not auto-stop the camera.
 * - Shows the last captured photo preview.
 */
export function CameraCapture({
  onCapture,
  disabled = false,
  className = '',
  continuous = false,
  fps = 1,
  showContinuousToggle = false,
  showFpsControl = false,
}: CameraCaptureProps) {
  const {
    videoRef,
    isActive,
    isCapturing,
    lastPhoto,
    error,
    start,
    stop,
    capture,
  } = useCamera();
  const intervalRef = useRef<number | null>(null);
  // Allow local override when toggle is shown; default to prop values.
  const [localContinuous, setLocalContinuous] = useState(continuous);
  const [localFps, setLocalFps] = useState(fps);
  const effectiveContinuous = showContinuousToggle
    ? localContinuous
    : continuous;
  const effectiveFps = showFpsControl ? localFps : fps;
  const handleCapture = useCallback(async () => {
    try {
      const dataUrl = await capture();
      await onCapture(dataUrl);
    } catch (e) {
      console.error('Capture failed', e);
    }
  }, [capture, onCapture]);

  // Auto-capture at the provided FPS while active and in continuous mode.
  useEffect(() => {
    // Clear any existing interval.
    if (intervalRef.current) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (!effectiveContinuous || !isActive) return;

    const intervalMs = Math.max(
      250,
      Math.round(1000 / Math.max(0.1, effectiveFps)),
    );
    intervalRef.current = window.setInterval(async () => {
      // Avoid overlapping captures.
      if (isCapturing) return;
      try {
        const dataUrl = await capture();
        await onCapture(dataUrl);
      } catch (e) {
        // Ignore transient failures but log for debugging.
        console.error('Continuous capture failed.', e);
      }
    }, intervalMs);

    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [
    effectiveContinuous,
    isActive,
    effectiveFps,
    isCapturing,
    capture,
    onCapture,
  ]);

  // Keep local state in sync if parent props change (when not actively edited).
  useEffect(() => {
    setLocalContinuous(continuous);
  }, [continuous]);
  useEffect(() => {
    setLocalFps(fps);
  }, [fps]);
  return (
    <div
      className={
        'flex flex-col items-end gap-2 p-2 rounded-md ' + (className ?? '')
      }
    >
      {/* Always render the video so the ref is ready when start() is called */}
      <video
        ref={videoRef}
        className={
          'w-56 h-auto rounded-md border border-gray-300 shadow bg-black ' +
          (isActive ? 'block' : 'hidden')
        }
        muted
        autoPlay
      />
      {error && (
        <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-2 py-1">
          {error}
        </div>
      )}
      {isActive ? (
        <div className="flex gap-2">
          <Button
            onClick={handleCapture}
            variant="primary"
            disabled={disabled || isCapturing}
          >
            {isCapturing ? 'Capturing…' : 'Capture'}
          </Button>
          <Button onClick={stop} variant="outline">
            Stop Camera
          </Button>
        </div>
      ) : (
        <Button onClick={start} variant="primary" disabled={disabled}>
          Start Camera
        </Button>
      )}
      {showContinuousToggle && (
        <div className="flex items-center gap-2 text-xs text-gray-800 bg-white/70 backdrop-blur rounded border border-gray-200 px-2 py-1 shadow-sm">
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              className="accent-blue-600"
              checked={localContinuous}
              onChange={(e) => setLocalContinuous(e.target.checked)}
              disabled={disabled}
            />
            Continuous
          </label>
          {showFpsControl && (
            <label className="flex items-center gap-1">
              FPS
              <input
                type="number"
                min={0.1}
                step={0.1}
                value={Number.isFinite(localFps) ? localFps : 1}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setLocalFps(!Number.isFinite(v) || v <= 0 ? 1 : v);
                }}
                className="w-14 px-1 py-0.5 border border-gray-300 rounded"
                disabled={disabled}
              />
            </label>
          )}
          <span className="ml-1 text-gray-600">
            {effectiveContinuous
              ? `Continuous @ ${effectiveFps} fps`
              : 'Manual'}
          </span>
        </div>
      )}
      {lastPhoto && (
        <img
          src={lastPhoto}
          alt="Last captured photo"
          className="w-40 h-auto rounded-md border border-gray-300 shadow-md bg-white"
        />
      )}
    </div>
  );
}
