import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CameraOff,
  Check,
  Copy,
  ExternalLink,
  Mail,
  Phone,
  QrCode,
  RefreshCw,
  Upload,
  Wifi,
} from 'lucide-react';
import type { QrScanParsedResult } from '../../../types/everyday';
import { parseQrPayload } from '../../../utils/everydayEngines';

function decodeImageDataWithQrFallback(
  data: Uint8ClampedArray,
  width: number,
  height: number
): string | null {
  const normal = jsQR(data, width, height, { inversionAttempts: 'attemptBoth' });
  return normal ? normal.data : null;
}

export const QrCodeScannerTool: React.FC = () => {
  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [scannedResult, setScannedResult] = useState<QrScanParsedResult | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimerRef = useRef<number | null>(null);

  const stopCamera = useCallback(() => {
    if (scanTimerRef.current !== null) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      if (uploadedPreviewUrl) {
        URL.revokeObjectURL(uploadedPreviewUrl);
      }
    };
  }, [stopCamera, uploadedPreviewUrl]);

  const startCamera = useCallback(
    async (requestedFacing: 'environment' | 'user' = facingMode) => {
      stopCamera();
      setCameraError(null);
      setUploadError(null);

      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== 'function'
      ) {
        setCameraError(
          'Live camera access requires a secure browser context (HTTPS or localhost) with MediaDevices support. You can still upload a QR image below.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: requestedFacing },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);

        scanTimerRef.current = window.setInterval(() => {
          const video = videoRef.current;
          const canvas = scanCanvasRef.current;
          if (!video || !canvas || video.readyState < 2) return;
          const vw = video.videoWidth;
          const vh = video.videoHeight;
          if (!vw || !vh) return;
          canvas.width = vw;
          canvas.height = vh;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) return;
          ctx.drawImage(video, 0, 0, vw, vh);
          const imgData = ctx.getImageData(0, 0, vw, vh);
          const decoded = decodeImageDataWithQrFallback(imgData.data, vw, vh);
          if (decoded) {
            setScannedResult(parseQrPayload(decoded));
            stopCamera();
          }
        }, 180);
      } catch (err) {
        const msg =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Camera permission was denied. Allow camera access in your browser settings or upload a QR image instead.'
            : err instanceof Error && err.name === 'NotFoundError'
              ? 'No camera device was detected on this device. Upload a QR code image file instead.'
              : 'Unable to open camera. Try switching cameras or upload an image file below.';
        setCameraError(msg);
        stopCamera();
      }
    },
    [facingMode, stopCamera]
  );

  const handleToggleFacing = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraActive) {
      startCamera(next);
    }
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    setUploadError(null);
    setCameraError(null);
    if (uploadedPreviewUrl) {
      URL.revokeObjectURL(uploadedPreviewUrl);
    }
    const objUrl = URL.createObjectURL(file);
    setUploadedPreviewUrl(objUrl);

    const img = new Image();
    img.onload = () => {
      const maxDim = 1400;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const targetW = Math.max(1, Math.round(img.width * scale));
      const targetH = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        setUploadError('Could not initialize canvas reader in this browser.');
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);
      const imageData = ctx.getImageData(0, 0, targetW, targetH);
      const decoded = decodeImageDataWithQrFallback(imageData.data, targetW, targetH);
      if (!decoded) {
        setScannedResult(null);
        setUploadError(
          'No QR code was detected in this image. Ensure the QR code is clear, uncropped, and well-lit.'
        );
      } else {
        setScannedResult(parseQrPayload(decoded));
      }
    };
    img.onerror = () => {
      setUploadError('Could not read the selected image file.');
    };
    img.src = objUrl;
  };

  const copyValue = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12 items-start">
      {/* Scanner Inputs (Camera + Upload) */}
      <div className="lg:col-span-6 space-y-5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              1. Live Camera Scanner
            </h3>
            <div className="flex items-center gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-xs font-bold text-white transition"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Start Camera
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleToggleFacing}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Switch
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <CameraOff className="h-3.5 w-3.5" />
                    Stop
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
            />
            {!cameraActive && (
              <div className="p-6 text-center space-y-2">
                <QrCode className="h-10 w-10 text-slate-500 mx-auto" />
                <p className="text-xs text-slate-400">
                  Tap Start Camera and point at a QR code. Decodes automatically on-device.
                </p>
              </div>
            )}
            {cameraActive && (
              <div className="pointer-events-none absolute inset-6 rounded-xl border-2 border-blue-400/70" />
            )}
          </div>
          <canvas ref={scanCanvasRef} className="hidden" />

          {cameraError && (
            <div
              role="alert"
              className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-300"
            >
              {cameraError}
            </div>
          )}
        </div>

        {/* Upload QR Image */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            2. Upload QR Code Image
          </h3>

          <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-6 cursor-pointer hover:border-blue-500 transition text-center space-y-2">
            <Upload className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Choose PNG, JPG, WebP, or Screenshot containing a QR Code
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleFileUpload(e.target.files?.[0])}
              className="hidden"
            />
          </label>

          {uploadedPreviewUrl && (
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-2.5 bg-slate-50 dark:bg-slate-950">
              <img
                src={uploadedPreviewUrl}
                alt="Uploaded QR code preview"
                className="h-16 w-16 rounded-lg object-contain bg-white"
              />
              <span className="text-xs text-slate-600 dark:text-slate-300">
                Image scanned locally in browser
              </span>
            </div>
          )}

          {uploadError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300"
            >
              {uploadError}
            </div>
          )}
        </div>
      </div>

      {/* Decoded Output Card */}
      <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
            Decoded QR Content
          </h3>
          {scannedResult && (
            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wide">
              {scannedResult.kind === 'url'
                ? 'Web URL'
                : scannedResult.kind === 'wifi'
                  ? 'Wi-Fi Credentials'
                  : scannedResult.kind === 'email'
                    ? 'Email Address'
                    : scannedResult.kind === 'phone'
                      ? 'Phone Number'
                      : 'Plain Text'}
            </span>
          )}
        </div>

        {!scannedResult ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
            <QrCode className="h-8 w-8 text-slate-400 mx-auto" />
            <p>
              Scan a QR code with your camera or upload an image file. URLs are always previewed safely and never opened automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {scannedResult.unsafeSchemeWarning && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 p-3.5 text-xs text-rose-800 dark:text-rose-200"
              >
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{scannedResult.unsafeSchemeWarning}</span>
              </div>
            )}

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Raw Payload
              </div>
              <pre className="font-mono text-xs sm:text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-all">
                {scannedResult.raw}
              </pre>
              <button
                type="button"
                onClick={() => copyValue('raw', scannedResult.raw)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-xs font-bold text-white transition"
              >
                {copiedField === 'raw' ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedField === 'raw' ? 'Copied Result' : 'Copy Result'}
              </button>
            </div>

            {scannedResult.kind === 'url' && scannedResult.safeUrlHostname && (
              <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/30 p-4 space-y-3">
                <div className="text-xs text-slate-700 dark:text-slate-200">
                  Destination domain: <strong className="font-mono">{scannedResult.safeUrlHostname}</strong>
                  . Confirm you trust this domain before opening.
                </div>
                <a
                  href={scannedResult.raw}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-600 bg-white dark:bg-slate-900 px-4 py-2 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950 transition"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Link in New Tab
                </a>
              </div>
            )}

            {scannedResult.kind === 'wifi' && scannedResult.wifi && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-2 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
                  <Wifi className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span>Wi-Fi Network Details</span>
                </div>
                <div>
                  Network (SSID): <strong className="font-mono">{scannedResult.wifi.ssid}</strong>
                </div>
                <div>
                  Security: <strong className="font-mono">{scannedResult.wifi.security}</strong>
                </div>
                {scannedResult.wifi.password && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span>
                      Password: <strong className="font-mono">{scannedResult.wifi.password}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => copyValue('wifi-pass', scannedResult.wifi!.password)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold hover:border-blue-500"
                    >
                      {copiedField === 'wifi-pass' ? 'Copied' : 'Copy Password'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {scannedResult.kind === 'email' && scannedResult.emailAddress && (
              <a
                href={`mailto:${scannedResult.emailAddress}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500"
              >
                <Mail className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Compose Email to {scannedResult.emailAddress}
              </a>
            )}

            {scannedResult.kind === 'phone' && scannedResult.phoneNumber && (
              <a
                href={`tel:${scannedResult.phoneNumber}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 hover:border-blue-500"
              >
                <Phone className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                Call {scannedResult.phoneNumber}
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
