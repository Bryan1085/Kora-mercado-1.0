import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy, ExternalLink, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function ShareModal() {
  const { shareTarget, setShareTarget, privateInfo, recordReferralClick } = useStore();
  const [copied, setCopied] = useState(false);

  if (!shareTarget) return null;

  const refParam = privateInfo?.referralCode ? `&ref=${encodeURIComponent(privateInfo.referralCode)}` : '';
  const baseUrl = window.location.origin + window.location.pathname;
  const shareUrl =
    shareTarget.type === 'product' && shareTarget.product
      ? `${baseUrl}?product=${encodeURIComponent(shareTarget.product.id)}${refParam}`
      : `${baseUrl}?store=${encodeURIComponent(shareTarget.store?.id || '')}${refParam}`;

  const title =
    shareTarget.type === 'product' && shareTarget.product
      ? shareTarget.product.name
      : shareTarget.store?.name || 'Kora Mercado';

  const handleCopy = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    recordReferralClick('copy_link', shareTarget.product?.id, shareTarget.store?.id);
    setTimeout(() => setCopied(false), 2500);
  };

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`Mira "${title}" en Kora Mercado Costa Rica: ${shareUrl}`)}`;

  return (
    <div
      onClick={() => setShareTarget(null)}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#16181A] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 pb-3">
          <h3 className="font-display text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Compartir {shareTarget.type === 'product' ? 'producto' : 'tienda'}
          </h3>
          <button
            type="button"
            onClick={() => setShareTarget(null)}
            className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-3 p-5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
          <div className="p-3 bg-white rounded-xl">
            <QRCodeSVG value={shareUrl} size={156} />
          </div>
          <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 text-center">{title}</p>
          <p className="text-[11px] text-zinc-500 text-center">
            Escanea el código QR o comparte el enlace directo con seguimiento de referidos.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            className="flex-1 px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-xs font-mono-num"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copiado' : 'Copiar'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => recordReferralClick('whatsapp', shareTarget.product?.id, shareTarget.store?.id)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>WhatsApp</span>
          </a>
          <button
            type="button"
            onClick={() => {
              if (navigator.share) {
                navigator.share({ title, url: shareUrl }).catch(() => {});
                recordReferralClick('native_share', shareTarget.product?.id, shareTarget.store?.id);
              } else {
                handleCopy();
              }
            }}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium cursor-pointer"
          >
            <span>Otras apps</span>
          </button>
        </div>
      </div>
    </div>
  );
}
