import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  Check,
  Copy,
  Download,
  ImagePlus,
  QrCode,
  RotateCcw,
  ScanLine,
  Upload,
} from 'lucide-react';
import { downloadBlob, downloadText, readImageAsLogoDataUrl } from './businessUi';
import { getAppBaseUrl } from '../../../utils/shareUtils';

type QrMode = 'url' | 'text' | 'email' | 'phone' | 'whatsapp' | 'wifi' | 'vcard';

export const QrCodeStudioTool: React.FC = () => {
  const defaultAppUrl = useMemo(() => getAppBaseUrl(), []);
  const [activeTab, setActiveTab] = useState<'generate' | 'scan'>('generate');
  const [mode, setMode] = useState<QrMode>('url');

  // Payload fields
  const [urlVal, setUrlVal] = useState(() => getAppBaseUrl());
  const [textVal, setTextVal] = useState('Welcome to LifeHub Business Studio');
  const [emailTo, setEmailTo] = useState('');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [phoneNum, setPhoneNum] = useState('');
  const [waPhone, setWaPhone] = useState('');
  const [waMsg, setWaMsg] = useState('');
  const [wifiSsid, setWifiSsid] = useState('');
  const [wifiPass, setWifiPass] = useState('');
  const [wifiEnc, setWifiEnc] = useState<'WPA' | 'WEP' | 'nopass'>('WPA');
  const [vName, setVName] = useState('');
  const [vOrg, setVOrg] = useState('');
  const [vPhone, setVPhone] = useState('');
  const [vEmail, setVEmail] = useState('');

  // Appearance
  const [fgColor, setFgColor] = useState('#0F172A');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [qrSize, setQrSize] = useState<number>(512);
  const [ecc, setEcc] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [pngUrl, setPngUrl] = useState('');
  const [svgMarkup, setSvgMarkup] = useState('');
  const [genError, setGenError] = useState<string | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  // Scanner state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [decodedText, setDecodedText] = useState<string | null>(null);
  const [scanSourceLabel, setScanSourceLabel] = useState<string>('');
  const [copiedScan, setCopiedScan] = useState(false);

  const payload = useMemo(() => {
    switch (mode) {
      case 'url':
        return urlVal.trim() || defaultAppUrl;
      case 'text':
        return textVal.trim() || ' ';
      case 'email': {
        const params = new URLSearchParams();
        if (emailSubject) params.set('subject', emailSubject);
        if (emailBody) params.set('body', emailBody);
        const q = params.toString();
        return `mailto:${emailTo.trim()}${q ? `?${q}` : ''}`;
      }
      case 'phone':
        return `tel:${phoneNum.trim()}`;
      case 'whatsapp': {
        const cleanDigits = waPhone.replace(/[^0-9]/g, '');
        const msgParam = waMsg.trim() ? `?text=${encodeURIComponent(waMsg.trim())}` : '';
        return `https://wa.me/${cleanDigits}${msgParam}`;
      }
      case 'wifi':
        return `WIFI:T:${wifiEnc};S:${wifiSsid.trim()};P:${wifiPass};;`;
      case 'vcard':
        return [
          'BEGIN:VCARD',
          'VERSION:3.0',
          `FN:${vName.trim()}`,
          vOrg.trim() ? `ORG:${vOrg.trim()}` : '',
          vPhone.trim() ? `TEL:${vPhone.trim()}` : '',
          vEmail.trim() ? `EMAIL:${vEmail.trim()}` : '',
          'END:VCARD',
        ]
          .filter(Boolean)
          .join('\n');
    }
  }, [
    mode,
    urlVal,
    textVal,
    emailTo,
    emailSubject,
    emailBody,
    phoneNum,
    waPhone,
    waMsg,
    wifiEnc,
    wifiSsid,
    wifiPass,
    vName,
    vOrg,
    vPhone,
    vEmail,
  ]);

  // Render QR PNG (with optional centered logo) & SVG
  useEffect(() => {
    let cancelled = false;
    setGenError(null);
    const effectiveEcc = logoDataUrl ? 'H' : ecc;

    (async () => {
      try {
        const baseDataUrl = await QRCode.toDataURL(payload, {
          width: qrSize,
          margin: 2,
          errorCorrectionLevel: effectiveEcc,
          color: { dark: fgColor, light: bgColor },
        });
        const svgStr = await QRCode.toString(payload, {
          type: 'svg',
          width: qrSize,
          margin: 2,
          errorCorrectionLevel: effectiveEcc,
          color: { dark: fgColor, light: bgColor },
        });

        if (cancelled) return;
        setSvgMarkup(svgStr);

        if (!logoDataUrl) {
          setPngUrl(baseDataUrl);
          return;
        }

        // Composite center logo onto canvas cleanly
        const qrImg = new Image();
        qrImg.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = qrSize;
          canvas.height = qrSize;
          const ctx = canvas.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(qrImg, 0, 0, qrSize, qrSize);

          const logoImg = new Image();
          logoImg.onload = () => {
            const boxSize = Math.round(qrSize * 0.22);
            const pad = Math.round(qrSize * 0.025);
            const x = Math.round((qrSize - boxSize) / 2);
            const y = Math.round((qrSize - boxSize) / 2);

            ctx.fillStyle = bgColor || '#FFFFFF';
            ctx.beginPath();
            ctx.roundRect(x - pad, y - pad, boxSize + pad * 2, boxSize + pad * 2, 12);
            ctx.fill();
            ctx.drawImage(logoImg, x, y, boxSize, boxSize);

            if (!cancelled) {
              setPngUrl(canvas.toDataURL('image/png'));
            }
          };
          logoImg.src = logoDataUrl;
        };
        qrImg.src = baseDataUrl;
      } catch (err) {
        if (!cancelled) {
          setGenError(err instanceof Error ? err.message : 'Unable to encode QR payload.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [payload, qrSize, ecc, fgColor, bgColor, logoDataUrl]);

  const stopCamera = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (activeTab !== 'scan') {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [activeTab]);

  const startCameraScanner = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError(
        'Camera access is not supported in this browser context. Use the Upload QR Image scanner below.'
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);

      const tick = () => {
        const video = videoRef.current;
        const canvas = scanCanvasRef.current;
        if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height);
            if (code && code.data) {
              setDecodedText(code.data);
              setScanSourceLabel('Decoded from live camera');
              stopCamera();
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
        rafRef.current = requestAnimationFrame(tick);
      }, 60);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `Camera unavailable: ${err.message}. You can upload a QR image below instead.`
          : 'Camera permission denied. Use Upload QR Image below instead.'
      );
      stopCamera();
    }
  };

  const handleImageFileScan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
          setDecodedText(code.data);
          setScanSourceLabel(`Decoded from "${file.name}"`);
        } else {
          setDecodedText(null);
          setCameraError(
            `No valid QR code found in "${file.name}". Ensure the QR code has clear contrast and minimal blur.`
          );
        }
      };
      img.onerror = () => setCameraError('Could not load the uploaded image file.');
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await readImageAsLogoDataUrl(file, 160);
      setLogoDataUrl(url);
      setEcc('H');
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Unable to load logo image.');
    }
    e.target.value = '';
  };

  const handleDownloadPng = () => {
    if (!pngUrl) return;
    const byteStr = atob(pngUrl.split(',')[1]);
    const arr = new Uint8Array(byteStr.length);
    for (let i = 0; i < byteStr.length; i++) arr[i] = byteStr.charCodeAt(i);
    downloadBlob(new Blob([arr], { type: 'image/png' }), `qr-code-${qrSize}.png`);
  };

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('generate')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold border transition ${
            activeTab === 'generate'
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
          }`}
        >
          <QrCode className="w-4 h-4" /> QR Code Generator
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('scan')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold border transition ${
            activeTab === 'scan'
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
          }`}
        >
          <ScanLine className="w-4 h-4" /> QR Code Scanner (Camera & Image)
        </button>
      </div>

      {activeTab === 'generate' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Controls */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2">
                Content Type
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['url', 'Website URL'],
                    ['text', 'Plain Text'],
                    ['email', 'Email'],
                    ['phone', 'Phone'],
                    ['whatsapp', 'WhatsApp'],
                    ['wifi', 'Wi-Fi'],
                    ['vcard', 'Contact vCard'],
                  ] as Array<[QrMode, string]>
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMode(key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                      mode === key
                        ? 'border-blue-600 bg-blue-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {mode === 'url' && (
              <input
                type="url"
                placeholder="https://example.com"
                value={urlVal}
                onChange={(e) => setUrlVal(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            )}

            {mode === 'text' && (
              <textarea
                rows={3}
                placeholder="Enter text message..."
                value={textVal}
                onChange={(e) => setTextVal(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
              />
            )}

            {mode === 'email' && (
              <div className="space-y-2.5">
                <input
                  type="email"
                  placeholder="Recipient email (e.g. hello@company.com)"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Email subject"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  placeholder="Pre-filled message body"
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            )}

            {mode === 'phone' && (
              <input
                type="tel"
                placeholder="+1 555 010 9988"
                value={phoneNum}
                onChange={(e) => setPhoneNum(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
              />
            )}

            {mode === 'whatsapp' && (
              <div className="space-y-2.5">
                <input
                  type="tel"
                  placeholder="WhatsApp number with country code (e.g. 256700000000)"
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Pre-filled WhatsApp message (optional)"
                  value={waMsg}
                  onChange={(e) => setWaMsg(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            )}

            {mode === 'wifi' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  type="text"
                  placeholder="Wi-Fi Network Name (SSID)"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Password"
                  value={wifiPass}
                  onChange={(e) => setWifiPass(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
                <select
                  value={wifiEnc}
                  onChange={(e) => setWifiEnc(e.target.value as 'WPA' | 'WEP' | 'nopass')}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                >
                  <option value="WPA">WPA / WPA2</option>
                  <option value="WEP">WEP</option>
                  <option value="nopass">Open (No Password)</option>
                </select>
              </div>
            )}

            {mode === 'vcard' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder="Full Name"
                  value={vName}
                  onChange={(e) => setVName(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder="Company / Organization"
                  value={vOrg}
                  onChange={(e) => setVOrg(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
                <input
                  type="tel"
                  placeholder="Phone Number"
                  value={vPhone}
                  onChange={(e) => setVPhone(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
                <input
                  type="email"
                  placeholder="Email Address"
                  value={vEmail}
                  onChange={(e) => setVEmail(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            )}

            {/* Styling & Logo */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">QR Color</label>
                <input
                  type="color"
                  value={fgColor}
                  onChange={(e) => setFgColor(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Background</label>
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Size (px)</label>
                <select
                  value={qrSize}
                  onChange={(e) => setQrSize(Number(e.target.value))}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 text-xs font-mono"
                >
                  <option value={256}>256 × 256</option>
                  <option value={512}>512 × 512</option>
                  <option value={768}>768 × 768</option>
                  <option value={1024}>1024 × 1024</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  Error Correction
                </label>
                <select
                  value={logoDataUrl ? 'H' : ecc}
                  disabled={Boolean(logoDataUrl)}
                  onChange={(e) => setEcc(e.target.value as 'L' | 'M' | 'Q' | 'H')}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 text-xs disabled:opacity-60"
                >
                  <option value="L">L (7%)</option>
                  <option value="M">M (15%)</option>
                  <option value="Q">Q (25%)</option>
                  <option value="H">H (30% · Best for Logo)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">
                  <ImagePlus className="w-3.5 h-3.5" />
                  {logoDataUrl ? 'Change Center Logo' : 'Add Center Logo (Optional)'}
                  <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                </label>
                {logoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setLogoDataUrl('')}
                    className="text-xs text-rose-500 hover:underline"
                  >
                    Remove Logo
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setFgColor('#0F172A');
                  setBgColor('#FFFFFF');
                  setLogoDataUrl('');
                  setQrSize(512);
                  setEcc('M');
                }}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Style
              </button>
            </div>
          </div>

          {/* QR Output Preview */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 flex flex-col items-center space-y-4">
            {genError ? (
              <div className="text-xs text-rose-500">{genError}</div>
            ) : pngUrl ? (
              <img
                src={pngUrl}
                alt="Generated QR code"
                className="w-56 h-56 sm:w-64 sm:h-64 rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-2 object-contain"
              />
            ) : null}

            <div className="flex flex-wrap justify-center gap-2 w-full">
              <button
                type="button"
                onClick={handleDownloadPng}
                disabled={!pngUrl}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" /> Download PNG
              </button>
              <button
                type="button"
                onClick={() => downloadText(svgMarkup, 'qr-code.svg', 'image/svg+xml;charset=utf-8')}
                disabled={!svgMarkup}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" /> Download SVG
              </button>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(payload).catch(() => {});
                  setCopiedPayload(true);
                  window.setTimeout(() => setCopiedPayload(false), 1500);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {copiedPayload ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                Copy Payload
              </button>
            </div>
            {logoDataUrl && (
              <p className="text-[11px] text-slate-500 text-center">
                Logo overlay is embedded directly in the downloaded PNG (SVG stays pure vector for crisp scaling).
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Camera & Upload Scanner Controls */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Scan via Device Camera or QR Image Upload
            </h3>

            <div className="flex flex-wrap gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCameraScanner}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Camera className="w-4 h-4" /> Start Camera Scanner
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  <CameraOff className="w-4 h-4" /> Stop Camera
                </button>
              )}

              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">
                <Upload className="w-4 h-4" /> Upload QR Image
                <input type="file" accept="image/*" onChange={handleImageFileScan} className="hidden" />
              </label>
            </div>

            {cameraError && (
              <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-300">
                {cameraError}
              </div>
            )}

            {cameraActive && (
              <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-black">
                <video ref={videoRef} playsInline muted className="w-full max-h-72 object-cover" />
              </div>
            )}
            <canvas ref={scanCanvasRef} className="hidden" />
          </div>

          {/* Decoded Output */}
          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-5 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Decoded QR Result
            </div>
            {decodedText ? (
              <div className="space-y-3">
                <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  {scanSourceLabel}
                </div>
                <pre className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-xs font-mono whitespace-pre-wrap break-all text-slate-900 dark:text-slate-100">
                  {decodedText}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(decodedText).catch(() => {});
                      setCopiedScan(true);
                      window.setTimeout(() => setCopiedScan(false), 1500);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    {copiedScan ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedScan ? 'Copied' : 'Copy Decoded Text'}
                  </button>
                  {/^https?:\/\//i.test(decodedText) && (
                    <a
                      href={decodedText}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Open Link
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Start your camera and point it at a QR code, or upload a QR code image file to decode its contents locally in your browser.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
