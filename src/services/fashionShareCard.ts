import type { FashionItem } from './fashion';
import { getFashionSharePrice } from './fashionShare';

export type FashionShareFormat = 'story' | 'square';

function loadProductImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (!url) {
      reject(new Error('This product does not have an image to share yet.'));
      return;
    }

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The product image could not be loaded. Try again or copy the product link.'));
    image.src = url;
    if (image.complete && image.naturalWidth > 0) resolve(image);
  });
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawImageCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  ctx.save();
  roundedRect(ctx, x, y, width, height, 28);
  ctx.clip();
  ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
  ctx.restore();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number, maxLines: number) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';

  words.forEach((word) => {
    const candidate = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(candidate).width > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  });
  if (line) lines.push(line);

  const visible = lines.slice(0, maxLines);
  if (lines.length > maxLines && visible.length) {
    let last = visible[visible.length - 1];
    while (last.length && ctx.measureText(`${last}â€¦`).width > maxWidth) last = last.slice(0, -1);
    visible[visible.length - 1] = `${last.trimEnd()}â€¦`;
  }
  visible.forEach((value, index) => ctx.fillText(value, x, y + index * lineHeight));
}

function drawBrand(ctx: CanvasRenderingContext2D, width: number, top: number) {
  ctx.fillStyle = '#211A17';
  ctx.font = '700 30px Arial, sans-serif';
  ctx.fillText('CALEBDECK', 76, top);
  ctx.fillStyle = '#8A4D2A';
  ctx.font = '700 17px Arial, sans-serif';
  ctx.fillText('FASHION', 78, top + 27);
  ctx.strokeStyle = '#D8CEC3';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(76, top + 52);
  ctx.lineTo(width - 76, top + 52);
  ctx.stroke();
}

function drawStory(ctx: CanvasRenderingContext2D, item: FashionItem, image: HTMLImageElement) {
  const width = 1080;
  const height = 1920;
  const price = getFashionSharePrice(item);
  ctx.fillStyle = '#F4F0E9';
  ctx.fillRect(0, 0, width, height);
  drawBrand(ctx, width, 112);

  ctx.fillStyle = '#FFFFFF';
  roundedRect(ctx, 64, 218, 952, 900, 30);
  ctx.fill();
  drawImageCover(ctx, image, 78, 232, 924, 872);

  ctx.fillStyle = '#8A4D2A';
  ctx.font = '700 20px Arial, sans-serif';
  ctx.fillText((item.category || 'FASHION').toUpperCase().slice(0, 36), 78, 1178);
  ctx.fillStyle = '#211A17';
  ctx.font = '700 56px Arial, sans-serif';
  wrapText(ctx, item.name, 78, 1260, 920, 68, 2);

  ctx.fillStyle = '#766A61';
  ctx.font = '500 22px Arial, sans-serif';
  ctx.fillText('AVAILABLE ON CALEBDECK FASHION', 78, 1430);
  ctx.fillStyle = '#211A17';
  ctx.font = '700 82px Arial, sans-serif';
  ctx.fillText(price.label, 78, 1535);

  const available = item.inStock === true;
  ctx.fillStyle = available ? '#2E6B4B' : '#8B4A43';
  roundedRect(ctx, 78, 1590, available ? 168 : 286, 48, 24);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 18px Arial, sans-serif';
  ctx.fillText(available ? 'IN STOCK' : 'CURRENTLY UNAVAILABLE', 96, 1621);

  ctx.strokeStyle = '#B48A70';
  ctx.lineWidth = 2;
  roundedRect(ctx, 78, 1680, 924, 84, 42);
  ctx.stroke();
  ctx.fillStyle = '#543323';
  ctx.font = '700 24px Arial, sans-serif';
  ctx.fillText('DISCOVER ON CALEBDECK', 108, 1732);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#766A61';
  ctx.font = '500 20px Arial, sans-serif';
  ctx.fillText('calebdeck.com/fashion', 972, 1732);
  ctx.textAlign = 'left';
}

function drawSquare(ctx: CanvasRenderingContext2D, item: FashionItem, image: HTMLImageElement) {
  const width = 1080;
  const price = getFashionSharePrice(item);
  ctx.fillStyle = '#F4F0E9';
  ctx.fillRect(0, 0, width, width);
  drawBrand(ctx, width, 74);

  ctx.fillStyle = '#FFFFFF';
  roundedRect(ctx, 60, 164, 960, 476, 28);
  ctx.fill();
  drawImageCover(ctx, image, 72, 176, 936, 452);

  ctx.fillStyle = '#8A4D2A';
  ctx.font = '700 18px Arial, sans-serif';
  ctx.fillText((item.category || 'FASHION').toUpperCase().slice(0, 36), 72, 688);
  ctx.fillStyle = '#211A17';
  ctx.font = '700 52px Arial, sans-serif';
  wrapText(ctx, item.name, 72, 760, 936, 62, 2);

  ctx.fillStyle = '#766A61';
  ctx.font = '500 18px Arial, sans-serif';
  ctx.fillText('AVAILABLE ON CALEBDECK FASHION', 72, 906);
  ctx.fillStyle = '#211A17';
  ctx.font = '700 68px Arial, sans-serif';
  ctx.fillText(price.label, 72, 982);
  ctx.textAlign = 'right';
  ctx.fillStyle = item.inStock === true ? '#2E6B4B' : '#8B4A43';
  ctx.font = '700 17px Arial, sans-serif';
  ctx.fillText(item.inStock === true ? 'IN STOCK' : 'CURRENTLY UNAVAILABLE', 1008, 982);
  ctx.textAlign = 'left';

  ctx.strokeStyle = '#B48A70';
  ctx.lineWidth = 2;
  roundedRect(ctx, 72, 1000, 936, 3, 1);
  ctx.stroke();
  ctx.fillStyle = '#543323';
  ctx.font = '700 18px Arial, sans-serif';
  ctx.fillText('DISCOVER ON CALEBDECK', 72, 1044);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#766A61';
  ctx.font = '500 16px Arial, sans-serif';
  ctx.fillText('calebdeck.com/fashion', 1008, 1044);
  ctx.textAlign = 'left';
}

export async function createFashionShareArtwork(item: FashionItem, format: FashionShareFormat): Promise<Blob> {
  const imageUrl = item.media?.find((media) => media.type === 'image' && media.isMain)?.url
    || item.imageUrl
    || item.media?.find((media) => media.type === 'image')?.url
    || item.thumbnails?.[0]
    || '';
  const image = await loadProductImage(imageUrl);
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = format === 'story' ? 1920 : 1080;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Artwork could not be prepared on this device. Copy the product link instead.');

  if (format === 'story') drawStory(context, item, image);
  else drawSquare(context, item, image);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Artwork could not be downloaded. Copy the product link instead.')), 'image/png');
  });
}
