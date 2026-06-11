import { Component, ElementRef, ViewChild, AfterViewInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';

type TipoInvitacion = '20hs' | '23hs';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements AfterViewInit {
  @ViewChild('canvas') canvasRef!: ElementRef<HTMLCanvasElement>;

  nombre = '';
  tipo: TipoInvitacion = '20hs';
  imageLoaded = false;

  private imgs: Record<TipoInvitacion, HTMLImageElement> = {
    '20hs': new Image(),
    '23hs': new Image()
  };
  private loaded: Record<TipoInvitacion, boolean> = {
    '20hs': false,
    '23hs': false
  };

  // Poster size (matches real PNGs)
  private readonly W = 1200;
  private readonly H = 2121;

  // Exact bounding box of the name rectangle in the real PNG (px)
  // cx/cy = center point, w/h = inner usable space for text
  private readonly BOX = { cx: 600, cy: 1350, w: 860, h: 150 };

  ngAfterViewInit(): void {
    (['20hs', '23hs'] as TipoInvitacion[]).forEach(t => {
      this.imgs[t].src = `INVITACION-ESPECIAL-${t === '20hs' ? '20' : '23'}-HS.PNG`;
      this.imgs[t].onload = () => {
        this.loaded[t] = true;
        if (this.tipo === t) {
          this.imageLoaded = true;
          this.drawCanvas();
        }
      };
    });
  }

  onNombreChange(): void {
    if (this.imageLoaded) this.drawCanvas();
  }

  setTipo(t: TipoInvitacion): void {
    this.tipo = t;
    this.imageLoaded = this.loaded[t];
    if (this.imageLoaded) this.drawCanvas();
  }

  private drawCanvas(): void {
    const canvas = this.canvasRef.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = this.W;
    canvas.height = this.H;

    // Draw original image completely untouched
    ctx.drawImage(this.imgs[this.tipo], 0, 0, this.W, this.H);

    const { cx, cy, w, h } = this.BOX;

    if (this.nombre.trim()) {
      ctx.save();
      const text = this.nombre.trim().toUpperCase();

      // Shrink font until it fits both width AND height of the box
      const MAX_FONT = Math.floor(h * 0.55); // cap-height ≈ 72% of em
      const MIN_FONT = 20;
      const fontSize = this.calcFontSize(text, ctx, w - 40, h, MIN_FONT, MAX_FONT);

      ctx.font = `bold ${fontSize}px Impact, "Arial Narrow", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(text, cx, cy);
      ctx.restore();
    }
  }

  private calcFontSize(
    text: string,
    ctx: CanvasRenderingContext2D,
    maxWidth: number,
    maxHeight: number,
    minSize: number,
    maxSize: number
  ): number {
    let size = maxSize;
    ctx.font = `bold ${size}px Impact, "Arial Narrow", Arial, sans-serif`;
    while (size > minSize) {
      ctx.font = `bold ${size}px Impact, "Arial Narrow", Arial, sans-serif`;
      const metrics = ctx.measureText(text);
      const textH = metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent;
      if (metrics.width <= maxWidth && textH <= maxHeight) break;
      size -= 2;
    }
    return size;
  }

  iosAviso = false;

  get esIOS(): boolean {
    return /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
  }

  descargar(): void {
    const canvas = this.canvasRef.nativeElement;
    const suffix = this.nombre.trim()
      ? `_${this.nombre.trim().replace(/\s+/g, '_').toUpperCase()}`
      : '';
    const filename = `INVITACION-ESPECIAL-${this.tipo.toUpperCase()}${suffix}.png`;

    if (this.esIOS) {
      // iOS Safari: abrir imagen en nueva pestaña para guardar con long-press
      const dataUrl = canvas.toDataURL('image/png');
      const win = window.open();
      if (win) {
        win.document.write(
          `<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>${filename}</title></head>` +
          `<body style="margin:0;background:#000;display:flex;flex-direction:column;align-items:center;padding:16px;font-family:sans-serif;">` +
          `<p style="color:#aaa;font-size:13px;margin-bottom:12px;">Manten presionada la imagen &rarr; Guardar en Fotos</p>` +
          `<img src="${dataUrl}" style="max-width:100%;border-radius:8px;"/>` +
          `</body></html>`
        );
        win.document.close();
      } else {
        this.iosAviso = true;
      }
      return;
    }

    // Android / Desktop: blob URL dispara descarga nativa
    canvas.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.download = filename;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    }, 'image/png');
  }
}