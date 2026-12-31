import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export function QrCodeImage({ value, label }: { value: string; label: string }) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: 220,
      margin: 1,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [value]);

  if (!dataUrl) {
    return (
      <div className="w-36 h-36 bg-slate-100 border border-slate-200 rounded-lg flex items-center justify-center text-xs text-slate-400">
        Generating…
      </div>
    );
  }

  return (
    <img
      src={dataUrl}
      alt={`QR code for ${label}`}
      className="w-36 h-36 border border-slate-200 rounded-lg bg-white p-1"
    />
  );
}
