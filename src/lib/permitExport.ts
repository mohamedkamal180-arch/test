import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { toBlob } from 'html-to-image';
import { PermitCard } from '../components/PermitCard';
import type { VisitorRequest, Settings } from '../types';

const CARD_WIDTH = 720;
const DEFAULT_SCALE = 3;

export interface PermitRenderOpts {
  request: VisitorRequest;
  settings: Settings;
  lang: 'ar' | 'en';
  pairingIndex?: number;
  scale?: number;
}

export function permitFileName(request: VisitorRequest, pairingIndex = 0, ext = 'png'): string {
  const plate = (request.plates[pairingIndex] || request.plates[0] || '').toString().replace(/\s+/g, '');
  const suffix = plate ? `_${plate}` : pairingIndex ? `_${pairingIndex + 1}` : '';
  return ext ? `permit_${request.id}${suffix}.${ext}` : `permit_${request.id}${suffix}`;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function waitForAssets(node: HTMLElement) {
  const fonts = (document as any).fonts;
  if (fonts?.ready) {
    try { await fonts.ready; } catch { /* تجاهل */ }
  }
  const imgs = Array.from(node.querySelectorAll('img'));
  await Promise.all(imgs.map((img) => {
    if (!img.crossOrigin) img.crossOrigin = 'anonymous';
    if (img.complete && img.naturalWidth > 0) return Promise.resolve();
    return new Promise<void>((resolve) => {
      img.addEventListener('load', () => resolve(), { once: true });
      img.addEventListener('error', () => resolve(), { once: true });
    });
  }));
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))));
}

export async function renderPermitToBlob(opts: PermitRenderOpts): Promise<Blob> {
  const { request, settings, lang, pairingIndex = 0, scale = DEFAULT_SCALE } = opts;
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-100000px';
  host.style.top = '0';
  host.style.width = `${CARD_WIDTH}px`;
  host.style.background = '#ffffff';
  host.style.pointerEvents = 'none';
  host.style.zIndex = '-1';
  host.setAttribute('aria-hidden', 'true');
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    root.render(createElement(PermitCard, { request, settings, lang, pairingIndex } as any));
    let cardNode: HTMLElement | null = null;
    for (let i = 0; i < 60 && !cardNode; i++) {
      await new Promise((r) => requestAnimationFrame(() => r(null)));
      cardNode = host.firstElementChild as HTMLElement | null;
    }
    if (!cardNode) throw new Error('تعذّر إنشاء بطاقة التصريح للتصدير');
    await waitForAssets(cardNode);
    const blob = await toBlob(cardNode, {
      pixelRatio: scale,
      cacheBust: true,
      backgroundColor: '#ffffff',
      width: CARD_WIDTH,
      height: cardNode.offsetHeight,
      fetchRequestInit: { mode: 'cors', cache: 'no-cache' },
      style: { margin: '0' },
    });
    if (!blob) throw new Error('فشل توليد صورة التصريح');
    return blob;
  } finally {
    root.unmount();
    host.remove();
  }
}

export async function renderPermitToDataUrl(opts: PermitRenderOpts): Promise<string> {
  const blob = await renderPermitToBlob(opts);
  return await new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as string);
    fr.onerror = () => reject(new Error('فشل قراءة صورة التصريح'));
    fr.readAsDataURL(blob);
  });
}

export interface ShareResult { shared: boolean; downloaded?: boolean; cancelled?: boolean; }

export async function sharePermitImage(opts: PermitRenderOpts & { title?: string; text?: string }): Promise<ShareResult> {
  const blob = await renderPermitToBlob(opts);
  const file = new File([blob], permitFileName(opts.request, opts.pairingIndex), { type: 'image/png' });
  const nav = navigator as any;
  if (nav.canShare && nav.canShare({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: opts.title || `تصريح موقف ${opts.request.id}`, text: opts.text });
      return { shared: true };
    } catch (e: any) {
      if (e?.name === 'AbortError') return { shared: false, cancelled: true };
    }
  }
  triggerDownload(blob, permitFileName(opts.request, opts.pairingIndex));
  return { shared: false, downloaded: true };
}

export async function shareAllPermitImages(opts: Omit<PermitRenderOpts, 'pairingIndex'> & { title?: string; text?: string }): Promise<ShareResult> {
  const count = Math.max(1, opts.request.plates.length);
  const files: File[] = [];
  for (let i = 0; i < count; i++) {
    const blob = await renderPermitToBlob({ ...opts, pairingIndex: i });
    files.push(new File([blob], permitFileName(opts.request, i), { type: 'image/png' }));
  }
  const nav = navigator as any;
  if (nav.canShare && nav.canShare({ files })) {
    try {
      await nav.share({ files, title: opts.title || `تصاريح موقف ${opts.request.id}`, text: opts.text });
      return { shared: true };
    } catch (e: any) {
      if (e?.name === 'AbortError') return { shared: false, cancelled: true };
    }
  }
  files.forEach((f) => triggerDownload(f, f.name));
  return { shared: false, downloaded: true };
}

export async function downloadPermitImage(opts: PermitRenderOpts): Promise<void> {
  const blob = await renderPermitToBlob(opts);
  triggerDownload(blob, permitFileName(opts.request, opts.pairingIndex));
}

export async function downloadAllPermitImages(opts: Omit<PermitRenderOpts, 'pairingIndex'>): Promise<void> {
  const count = Math.max(1, opts.request.plates.length);
  for (let i = 0; i < count; i++) {
    const blob = await renderPermitToBlob({ ...opts, pairingIndex: i });
    triggerDownload(blob, permitFileName(opts.request, i));
  }
}

function openPrintWindowWithImages(dataUrls: string[], docTitle: string) {
  const w = window.open('', '_blank', 'width=920,height=680');
  if (!w) throw new Error('تعذّر فتح نافذة الطباعة — يرجى السماح بالنوافذ المنبثقة');
  const imgs = dataUrls.map((src, i) => `<img class="permit${i === dataUrls.length - 1 ? ' last' : ''}" src="${src}" />`).join('');
  w.document.write(`<!doctype html>
<html dir="rtl" lang="ar">
<head><meta charset="utf-8" /><title>${docTitle}</title>
<style>
  @page { size: auto; margin: 12mm; }
  html, body { margin: 0; padding: 0; background: #fff; }
  .permit { display: block; width: 100%; max-width: 720px; height: auto; margin: 0 auto 14mm auto; page-break-inside: avoid; break-inside: avoid; }
  .permit.last { margin-bottom: 0; }
  .permit + .permit { page-break-before: always; }
  @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
</style></head>
<body>${imgs}
<script>
  var imgs = Array.prototype.slice.call(document.images);
  var left = imgs.length;
  function done(){ if(--left <= 0){ setTimeout(function(){ window.focus(); window.print(); }, 100); } }
  if (imgs.length === 0) { setTimeout(function(){ window.print(); }, 100); }
  imgs.forEach(function(im){ if (im.complete) { done(); } else { im.addEventListener('load', done); im.addEventListener('error', done); } });
<\/script>
</body></html>`);
  w.document.close();
}

export async function printPermitImage(opts: PermitRenderOpts): Promise<void> {
  const dataUrl = await renderPermitToDataUrl(opts);
  openPrintWindowWithImages([dataUrl], permitFileName(opts.request, opts.pairingIndex, ''));
}

export async function printAllPermitImages(opts: Omit<PermitRenderOpts, 'pairingIndex'>): Promise<void> {
  const count = Math.max(1, opts.request.plates.length);
  const urls: string[] = [];
  for (let i = 0; i < count; i++) {
    urls.push(await renderPermitToDataUrl({ ...opts, pairingIndex: i }));
  }
  openPrintWindowWithImages(urls, `permits_${opts.request.id}`);
}
