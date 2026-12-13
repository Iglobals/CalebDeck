import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Loader2, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from './design-system/Button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from './ui/dialog';
import type { FashionItem } from '../../services/fashion';
import { createFashionShareArtwork, type FashionShareFormat } from '../../services/fashionShareCard';
import { getFashionSharePrice, getFashionShareUrl, trackFashionShareEvent } from '../../services/fashionShare';

interface FashionShareButtonProps {
  item: FashionItem;
  source?: 'customer' | 'admin';
  variant?: 'icon' | 'button';
  disabled?: boolean;
}

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const input = document.createElement('textarea');
  input.value = text;
  input.setAttribute('readonly', '');
  input.style.position = 'fixed';
  input.style.opacity = '0';
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand('copy');
  document.body.removeChild(input);
  if (!copied) throw new Error('Copy is unavailable in this browser.');
}

export function FashionShareButton({ item, source = 'customer', variant = 'button', disabled = false }: FashionShareButtonProps) {
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<FashionShareFormat>('story');
  const [artwork, setArtwork] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [generating, setGenerating] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const price = getFashionSharePrice(item);
  const shareUrl = useMemo(() => getFashionShareUrl(item.id, source), [item.id, source]);
  const nativeShareAvailable = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let objectUrl = '';
    setGenerating(true);
    setArtwork(null);
    setPreviewUrl('');
    setError('');
    setMessage('');
    trackFashionShareEvent('fashion_share_opened', item, source);

    createFashionShareArtwork(item, format)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setArtwork(blob);
        setPreviewUrl(objectUrl);
        trackFashionShareEvent('fashion_share_artwork_generated', item, source);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : 'The share artwork could not be prepared.');
      })
      .finally(() => {
        if (!cancelled) setGenerating(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [open, format, item, source]);

  const handleCopyLink = async () => {
    try {
      await copyText(shareUrl);
      trackFashionShareEvent('fashion_share_link_copied', item, source);
      setMessage('Product link copied. Share it with the artwork wherever you post.');
    } catch {
      setError('Could not copy the link. Select and copy it from the link field.');
    }
  };

  const handleDownload = () => {
    if (!artwork) return;
    try {
      const objectUrl = URL.createObjectURL(artwork);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = `calebdeck-fashion-${item.id}-${format}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      trackFashionShareEvent('fashion_share_image_downloaded', item, source);
      setMessage('Artwork downloaded. Attach it to your post and include the product link.');
    } catch {
      setError('The artwork could not be downloaded. Copy the product link to share the listing.');
    }
  };

  const handleShare = async () => {
    if (!navigator.share) {
      handleDownload();
      return;
    }
    const title = `${item.name} | CalebDeck Fashion`;
    const status = item.inStock === true ? 'In stock' : 'Currently unavailable';
    const text = `${item.name} · ${price.label} on CalebDeck Fashion · ${status}`;
    const payload: ShareData = { title, text, url: shareUrl };
    let fileSharing = false;

    if (artwork && typeof File !== 'undefined') {
      try {
        const file = new File([artwork], `calebdeck-fashion-${item.id}-${format}.png`, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          payload.files = [file];
          fileSharing = true;
        }
      } catch {
        fileSharing = false;
      }
    }

    trackFashionShareEvent('fashion_native_share_initiated', item, source);
    setBusyAction(true);
    try {
      await navigator.share(payload);
      setMessage(fileSharing ? 'Share sheet opened with the artwork and product link.' : 'Share sheet opened with the product link. You can attach the downloaded artwork too.');
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      setError('Native sharing is unavailable right now. Download the artwork or copy the product link instead.');
    } finally {
      setBusyAction(false);
    }
  };

  const button = variant === 'icon' ? (
    <button
      type="button"
      onClick={() => setOpen(true)}
      disabled={disabled}
      aria-label={`Share ${item.name}`}
      title="Share product"
      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-[#33251E] shadow-sm backdrop-blur transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Share2 className="h-4 w-4" />
    </button>
  ) : (
    <Button type="button" variant="secondary" disabled={disabled} onClick={() => setOpen(true)} className="gap-2">
      <Share2 className="h-4 w-4" /> Share
    </Button>
  );

  return (
    <>
      {button}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-auto bottom-0 left-0 max-h-[94dvh] w-full max-w-none translate-x-0 translate-y-0 overflow-y-auto rounded-t-[28px] border-border bg-[#FBF8F3] p-0 text-[#241D19] shadow-2xl sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-w-4xl sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[28px]">
          <div className="grid sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div className="flex min-h-[270px] items-center justify-center bg-[#EEE8DF] p-5 sm:p-8">
              {generating ? (
                <div className="flex flex-col items-center gap-3 text-sm text-[#766A61]" role="status">
                  <Loader2 className="h-7 w-7 animate-spin" /> Preparing your share card…
                </div>
              ) : previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`${item.name} CalebDeck Fashion share card, ${price.label}`}
                  className={format === 'story' ? 'max-h-[52dvh] w-auto max-w-full rounded-xl shadow-lg' : 'max-h-[48dvh] w-auto max-w-full rounded-xl shadow-lg'}
                />
              ) : (
                <div className="max-w-xs text-center text-sm text-[#766A61]" role="status">
                  {error || 'The share-card preview will appear here.'}
                </div>
              )}
            </div>

            <div className="space-y-5 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-8">
              <div className="space-y-2 pr-8">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8A4D2A]">CalebDeck Fashion</p>
                <DialogTitle className="text-2xl font-bold leading-tight">Share this find</DialogTitle>
                <DialogDescription className="text-[#766A61]">A ready-to-post product card with the direct listing link.</DialogDescription>
              </div>

              <div className="rounded-2xl border border-[#E2D8CC] bg-white p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="line-clamp-2 font-semibold">{item.name}</p>
                    <p className="mt-1 text-lg font-bold text-[#543323]">{price.label}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${item.inStock === true ? 'bg-[#E8F1EA] text-[#2E6B4B]' : 'bg-[#F5E9E7] text-[#8B4A43]'}`}>
                    {item.inStock === true ? 'In stock' : 'Unavailable'}
                  </span>
                </div>
                <div className="mt-3 flex gap-2" role="group" aria-label="Share-card layout">
                  <button type="button" onClick={() => setFormat('story')} aria-pressed={format === 'story'} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${format === 'story' ? 'bg-[#543323] text-white' : 'bg-[#F2EEE8] text-[#62554B]'}`}>
                    Story · 9:16
                  </button>
                  <button type="button" onClick={() => setFormat('square')} aria-pressed={format === 'square'} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${format === 'square' ? 'bg-[#543323] text-white' : 'bg-[#F2EEE8] text-[#62554B]'}`}>
                    Feed · 1:1
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label htmlFor={`fashion-share-link-${item.id}`} className="text-xs font-bold uppercase tracking-wider text-[#766A61]">Product link</label>
                <div className="flex gap-2">
                  <input id={`fashion-share-link-${item.id}`} readOnly value={shareUrl} onFocus={(event) => event.currentTarget.select()} className="min-w-0 flex-1 rounded-xl border border-[#E2D8CC] bg-white px-3 py-2.5 text-xs text-[#5E5047]" />
                  <Button type="button" variant="secondary" onClick={handleCopyLink} aria-label="Copy product link" className="shrink-0 gap-2">
                    <Copy className="h-4 w-4" /><span className="hidden sm:inline">Copy link</span>
                  </Button>
                </div>
              </div>

              {message && <p className="text-sm text-[#2E6B4B]" role="status"><Check className="mr-1 inline h-4 w-4" />{message}</p>}
              {error && <p className="text-sm text-[#9B3D36]" role="alert">{error}</p>}

              <div className="grid grid-cols-2 gap-3">
                <Button type="button" variant="primary" onClick={handleShare} disabled={generating || busyAction || (!nativeShareAvailable && !artwork)} className="col-span-2 h-12 gap-2 bg-[#543323] text-white hover:bg-[#3E271B] sm:col-span-1">
                  {busyAction ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
                  {nativeShareAvailable ? (generating ? 'Preparing card…' : 'Share product') : (generating ? 'Preparing card…' : 'Download to share')}
                </Button>
                <Button type="button" variant="secondary" onClick={handleDownload} disabled={!artwork || generating} className="h-12 gap-2">
                  <Download className="h-4 w-4" /> Download image
                </Button>
              </div>
              <p className="text-xs leading-relaxed text-[#766A61]">
                {nativeShareAvailable ? 'Your device may share the image and product link together. If image sharing is unsupported, download it and attach it to your post.' : 'Download the card, then attach it to your post. Copy the product link above so people can open this exact listing.'}
              </p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
