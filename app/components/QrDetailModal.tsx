"use client";

import { useEffect, useRef, useState } from "react";

type LinkItem = {
  id: string;
  name: string;
  targetUrl: string;
  createdAt: string;
  expiresAt: string | null;
  scans: number;
  lastScannedAt: string | null;
};

type DownloadFormat = "png" | "jpg" | "svg";

type Props = {
  link: LinkItem;
  qrValue: string;
  createQrSvg: (value: string, outputSize: number, format?: DownloadFormat) => string;
  onClose: () => void;
};

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(value));
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function downloadFilename(link: LinkItem, format: DownloadFormat): string {
  const slug = slugify(link.name);
  if (slug) return `${slug}.${format}`;
  try {
    const hostname = new URL(link.targetUrl).hostname;
    if (hostname) return `${hostname}.${format}`;
  } catch { /* fall through */ }
  return `nubi-qr-${link.id}.${format}`;
}

export default function QrDetailModal({ link, qrValue, createQrSvg, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [downloadFormat, setDownloadFormat] = useState<DownloadFormat>("png");
  const [exportSize, setExportSize] = useState("1024");
  const [copied, setCopied] = useState(false);
  const [dlError, setDlError] = useState("");

  let hostname = link.targetUrl;
  try { hostname = new URL(link.targetUrl).hostname; } catch { /* keep raw */ }
  const displayTitle = link.name.trim() || hostname;

  // Render QR into canvas
  useEffect(() => {
    if (!canvasRef.current) return;
    const canvas = canvasRef.current;
    let cancelled = false;
    const svg = createQrSvg(qrValue, 1024);
    const objectUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      canvas.width = 1024;
      canvas.height = 1024;
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.drawImage(image, 0, 0, 1024, 1024);
      URL.revokeObjectURL(objectUrl);
    };
    image.onerror = () => {
      if (!cancelled) setDlError("No se pudo mostrar el QR.");
      URL.revokeObjectURL(objectUrl);
    };
    image.src = objectUrl;
    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
      URL.revokeObjectURL(objectUrl);
    };
  }, [qrValue, createQrSvg]);

  // Close on Escape
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  async function download() {
    setDlError("");
    const size = Number(exportSize);
    const svg = createQrSvg(qrValue, size, downloadFormat);
    const format = downloadFormat;
    const filename = downloadFilename(link, format);
    let blob: Blob;
    try {
      if (format === "svg") {
        blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
      } else {
        const svgUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
        try {
          const image = new Image();
          await new Promise<void>((resolve, reject) => {
            image.onload = () => resolve();
            image.onerror = () => reject(new Error("No se pudo preparar la imagen."));
            image.src = svgUrl;
          });
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Tu navegador no permite exportar esta imagen.");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(image, 0, 0, size, size);
          const mime = format === "png" ? "image/png" : "image/jpeg";
          blob = await new Promise<Blob>((resolve, reject) => {
            canvas.toBlob(
              (result) => result ? resolve(result) : reject(new Error("No se pudo generar el archivo.")),
              mime,
              0.95,
            );
          });
        } finally {
          URL.revokeObjectURL(svgUrl);
        }
      }
      const fileUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = fileUrl;
      anchor.download = filename;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(fileUrl), 1000);
    } catch (cause) {
      setDlError(cause instanceof Error ? cause.message : "No se pudo descargar.");
    }
  }

  async function copyLink() {
    await navigator.clipboard.writeText(qrValue);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  const expired = Boolean(link.expiresAt && Date.now() >= Date.parse(link.expiresAt));

  return (
    <div
      className="qr-modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="qr-modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Detalles del QR de ${displayTitle}`}
      >
        {/* Title bar */}
        <div className="qr-modal-titlebar">
          <div>
            <div className="section-kicker">DETALLE DEL CÓDIGO</div>
            <h2 className="qr-modal-title">{displayTitle}</h2>
          </div>
          <button type="button" className="qr-modal-close" aria-label="Cerrar" onClick={onClose}>×</button>
        </div>

        <div className="qr-modal-body">
          {/* QR image */}
          <div className="qr-modal-preview">
            <canvas ref={canvasRef} className="qr-canvas qr-modal-canvas" aria-label="Código QR" />
          </div>

          {/* Details */}
          <div className="qr-modal-details">
            <div className="qr-modal-info-block">
              <span className="field-label">ENLACE DE DESTINO</span>
              <a className="qr-modal-url" href={link.targetUrl} target="_blank" rel="noopener noreferrer" title={link.targetUrl}>
                {link.targetUrl}
              </a>
            </div>

            <div className="qr-modal-info-block">
              <span className="field-label">LINK CORTO (QR)</span>
              <div className="short-link-row qr-modal-link-row">
                <div>
                  <strong>{qrValue.replace(/^https?:\/\//, "")}</strong>
                </div>
                <button type="button" className="copy-button" onClick={() => void copyLink()}>
                  {copied ? "✓ Copiado" : "Copiar link"}
                </button>
              </div>
            </div>

            <div className="qr-modal-stats">
              <div className="qr-modal-stat">
                <span className="qr-modal-stat-value">{link.scans.toLocaleString("es")}</span>
                <span className="qr-modal-stat-label">ESCANEOS</span>
              </div>
              <div className="qr-modal-stat">
                <span className="qr-modal-stat-value">{formatDate(link.createdAt)}</span>
                <span className="qr-modal-stat-label">CREADO</span>
              </div>
              <div className="qr-modal-stat">
                <span className={`qr-modal-stat-value${expired ? " expired-text" : ""}`}>
                  {expired ? "Vencido" : link.expiresAt ? formatDate(link.expiresAt) : "No vence"}
                </span>
                <span className="qr-modal-stat-label">VENCIMIENTO</span>
              </div>
              {link.lastScannedAt && (
                <div className="qr-modal-stat">
                  <span className="qr-modal-stat-value">{formatDate(link.lastScannedAt)}</span>
                  <span className="qr-modal-stat-label">ÚLTIMO ESCANEO</span>
                </div>
              )}
            </div>

            <div className="qr-modal-download-section">
              <span className="field-label">DESCARGAR QR</span>
              <div className="qr-modal-download-controls">
                <div className="select-wrap">
                  <select
                    value={downloadFormat}
                    onChange={(event) => setDownloadFormat(event.target.value as DownloadFormat)}
                    aria-label="Formato de descarga"
                  >
                    <option value="png">PNG · fondo nítido</option>
                    <option value="jpg">JPG · ligero</option>
                    <option value="svg">SVG · vectorial</option>
                  </select>
                  <span>⌄</span>
                </div>
                <div className="select-wrap">
                  <select
                    value={exportSize}
                    onChange={(event) => setExportSize(event.target.value)}
                    aria-label="Tamaño de descarga"
                  >
                    <option value="512">512 × 512 px</option>
                    <option value="1024">1024 × 1024 px</option>
                    <option value="1600">1600 × 1600 px</option>
                    <option value="2048">2048 × 2048 px</option>
                  </select>
                  <span>⌄</span>
                </div>
                <button type="button" className="qr-modal-dl-button" onClick={() => void download()}>
                  ↓ Descargar · {downloadFormat.toUpperCase()}
                </button>
              </div>
              {dlError && <p className="error-message" role="alert" style={{ marginTop: "8px" }}>{dlError}</p>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
