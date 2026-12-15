"use client";

import QRCode from "qrcode";
import NextImage from "next/image";
import { signIn, signOut, useSession } from "next-auth/react";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import logoNubi from "./Assets/LogoNubi.png";

type LinkItem = {
  id: string;
  targetUrl: string;
  createdAt: string;
  expiresAt: string | null;
  scans: number;
  lastScannedAt: string | null;
};

const palettes = [
  { name: "Mar", dark: "#176c73", light: "#fffdf6", accent: "#75b9bc" },
  { name: "Lavanda", dark: "#554479", light: "#fffaf5", accent: "#b7a4d5" },
  { name: "Durazno", dark: "#a7493d", light: "#fff9f3", accent: "#e9a98e" },
  { name: "Menta", dark: "#326b4d", light: "#fffdf6", accent: "#9bc8a7" },
];

type QrDesign =
  | "classic" | "soft" | "dots" | "micro"
  | "bitcoin" | "youtube" | "wifi" | "location" | "app" | "review" | "messenger" | "playlist";
type DownloadFormat = "png" | "jpg" | "svg";

type QrDesignOption = {
  id: QrDesign;
  name: string;
  caption?: string;
  frameColors?: [string, string];
  qrColors?: [string, string];
  finderColor?: string;
  moduleStyle?: "square" | "rounded" | "dots" | "gradient";
  finderStyle?: "square" | "rounded" | "circle";
  captionColor?: string;
  captionFont?: string;
};

const qrDesigns: QrDesignOption[] = [
  { id: "classic", name: "Clásico" },
  { id: "soft", name: "Redondeado" },
  { id: "dots", name: "Puntos" },
  { id: "micro", name: "Micro píxel" },
  { id: "bitcoin", name: "Bitcoin", caption: "Pay in Bitcoin", frameColors: ["#f7941d", "#e36c18"], qrColors: ["#171717", "#ffffff"], finderColor: "#171717", moduleStyle: "square", finderStyle: "square" },
  { id: "youtube", name: "Video", caption: "Play video", frameColors: ["#f20b2b", "#101010"], qrColors: ["#111111", "#ffffff"], finderColor: "#e5092b", moduleStyle: "square", finderStyle: "rounded" },
  { id: "wifi", name: "Wi-Fi", caption: "Connect WIFI", frameColors: ["#55585b", "#d5d6d7"], qrColors: ["#282828", "#ffffff"], finderColor: "#303030", moduleStyle: "dots", finderStyle: "circle", captionColor: "#242424" },
  { id: "location", name: "Ubicación", caption: "Find us", frameColors: ["#ed1744", "#850b27"], qrColors: ["#a30d2b", "#ffffff"], finderColor: "#b80d32", moduleStyle: "square", finderStyle: "rounded", captionFont: "cursive" },
  { id: "app", name: "Descargar app", caption: "Download App", frameColors: ["#1878be", "#075090"], qrColors: ["#075090", "#ffffff"], finderColor: "#075090", moduleStyle: "dots", finderStyle: "rounded" },
  { id: "review", name: "Reseña", caption: "Write a review", frameColors: ["#09a887", "#087b73"], qrColors: ["#075090", "#ffffff"], finderColor: "#075090", moduleStyle: "dots", finderStyle: "circle", captionFont: "cursive" },
  { id: "messenger", name: "Messenger", caption: "Facebook Messenger", frameColors: ["#ec5594", "#8354c8"], qrColors: ["#a93674", "#ffffff"], finderColor: "#8354c8", moduleStyle: "gradient", finderStyle: "rounded" },
  { id: "playlist", name: "Playlist", caption: "Listen Playlist", frameColors: ["#ef7145", "#c84b37"], qrColors: ["#b5462a", "#ffffff"], finderColor: "#b5462a", moduleStyle: "dots", finderStyle: "rounded" },
];

function escapeSvgText(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&apos;",
  })[character] ?? character);
}

function designPalette(design: QrDesignOption) {
  return {
    ...palettes[0],
    dark: design.qrColors?.[0] ?? palettes[0].dark,
    light: design.qrColors?.[1] ?? palettes[0].light,
  };
}

function themeLogoMarkup(design: QrDesign, color: string) {
  switch (design) {
    case "bitcoin":
      return `<circle cx="0" cy="0" r="48" fill="#f3a825"/><text x="0" y="25" text-anchor="middle" fill="#fff" font-family="Arial,sans-serif" font-size="72" font-weight="800">B</text><path d="M-12-43v86m24-86v86" fill="none" stroke="#fff" stroke-width="5"/>`;
    case "youtube":
      return `<rect x="-48" y="-40" width="96" height="80" rx="22" fill="${color}"/><path d="M-10-19 20 0-10 19z" fill="#fff"/>`;
    case "wifi":
      return `<path d="M-48-18Q0-58 48-18M-32 0Q0-30 32 0M-15 18Q0 5 15 18" fill="none" stroke="${color}" stroke-width="12" stroke-linecap="round"/><circle cy="36" r="8" fill="${color}"/>`;
    case "location":
      return `<path d="M0 48S-38 12-38-15a38 38 0 1 1 76 0C38 12 0 48 0 48Z" fill="${color}"/><circle cy="-15" r="12" fill="#fff"/>`;
    case "app":
      return `<rect x="-46" y="-46" width="92" height="92" rx="22" fill="${color}"/><path d="M0-27v43m-18-18L0 16l18-18M-28 33h56" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
    case "review":
      return `<path d="M0-48 11-15 46-15 18 6 29 40 0 20-29 40-18 6-46-15-11-15Z" fill="${color}"/>`;
    case "messenger":
      return `<path d="M0-46c-28 0-48 19-48 43 0 15 8 27 21 35v18l20-11c2 1 5 1 7 1 28 0 48-19 48-43S28-46 0-46Z" fill="${color}"/><path d="m-26 8 22-25 13 13 17-13L4 10-9-3z" fill="#fff"/>`;
    case "playlist":
      return `<ellipse cx="-17" cy="30" rx="20" ry="14" transform="rotate(-18 -17 30)" fill="${color}"/><path d="M3 24V-42" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round"/><path d="M3-42C40-36 43-18 17-3" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round"/>`;
    default:
      return "";
  }
}

function createQrSvg(
  value: string,
  palette: (typeof palettes)[number],
  design: QrDesign,
  outputSize: number,
  captionOverride?: string,
  frameColorOverride?: [string, string],
) {
  const qr = QRCode.create(value, { errorCorrectionLevel: "H" });
  const designOption = qrDesigns.find((item) => item.id === design) ?? qrDesigns[0];
  const themed = Boolean(designOption.frameColors);
  const caption = escapeSvgText(captionOverride ?? designOption.caption ?? "");
  const frameColors = frameColorOverride ?? designOption.frameColors ?? ["#fff", "#fff"];
  const moduleStyle = designOption.moduleStyle ?? (design === "dots" ? "dots" : design === "soft" ? "rounded" : "square");
  const finderStyle = designOption.finderStyle ?? (design === "dots" ? "circle" : design === "soft" ? "rounded" : "square");
  const finderColor = designOption.finderColor ?? palette.dark;
  const quietZone = 4;
  const matrixSize = qr.modules.size;
  const areaSize = themed ? 760 : 880;
  const originX = (1024 - areaSize) / 2;
  const originY = themed ? 80 : (1024 - areaSize) / 2;
  const cellSize = areaSize / (matrixSize + quietZone * 2);
  const finders = [[0, 0], [0, matrixSize - 7], [matrixSize - 7, 0]];
  const inFinder = (row: number, column: number) =>
    finders.some(([top, left]) => row >= top && row < top + 8 && column >= left && column < left + 8);
  const modules = Array.from(qr.modules.data, (module, index) => {
    const column = index % matrixSize;
    const row = Math.floor(index / matrixSize);
    if (!module || inFinder(row, column)) return "";
    const x = originX + (column + quietZone) * cellSize;
    const y = originY + (row + quietZone) * cellSize;
    if (moduleStyle === "dots" || moduleStyle === "gradient") {
      const inset = cellSize * 0.03;
      const size = cellSize - inset * 2;
      return `<rect x="${x + inset}" y="${y + inset}" width="${size}" height="${size}" rx="${cellSize * 0.38}"/>`;
    }
    const inset = design === "micro" ? cellSize * 0.1 : cellSize * 0.04;
    const size = cellSize - inset * 2;
    const radius = moduleStyle === "rounded" ? size * 0.28 : 0;
    return `<rect x="${x + inset}" y="${y + inset}" width="${size}" height="${size}" rx="${radius}"/>`;
  }).join("");
  const finderArtwork = finders.map(([top, left]) => {
    const x = originX + (left + quietZone) * cellSize;
    const y = originY + (top + quietZone) * cellSize;
    const cornerStyle = finderStyle === "square" ? 0 : finderStyle === "circle" ? 0.35 : 0.75;
    const outerRadius = cellSize * cornerStyle;
    const innerRadius = cellSize * cornerStyle * 0.7;
    return `<rect x="${x}" y="${y}" width="${7 * cellSize}" height="${7 * cellSize}" rx="${outerRadius}" fill="${finderColor}"/><rect x="${x + cellSize}" y="${y + cellSize}" width="${5 * cellSize}" height="${5 * cellSize}" rx="${innerRadius}" fill="${palette.light}"/><rect x="${x + 2 * cellSize}" y="${y + 2 * cellSize}" width="${3 * cellSize}" height="${3 * cellSize}" rx="${cellSize * cornerStyle * 0.4}" fill="${finderColor}"/>`;
  }).join("");
  const gradientMarkup = themed
    ? `<defs><linearGradient id="design-frame" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${frameColors[0]}"/><stop offset="1" stop-color="${frameColors[1]}"/></linearGradient>${moduleStyle === "gradient" ? `<linearGradient id="qr-modules" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${palette.dark}"/><stop offset="1" stop-color="${frameColors[1]}"/></linearGradient>` : ""}</defs>`
    : "";
  const frameMarkup = themed
    ? `<rect width="1024" height="1024" rx="62" fill="url(#design-frame)"/><rect x="18" y="18" width="988" height="988" rx="53" fill="none" stroke="#ffffff" stroke-opacity=".72" stroke-width="5"/><rect x="82" y="40" width="860" height="854" rx="42" fill="${palette.light}" stroke="#ffffff" stroke-opacity=".82" stroke-width="4"/>`
    : `<rect width="1024" height="1024" fill="${palette.light}"/>`;
  const logoSize = cellSize * 5.6;
  const logoCenterY = 512;
  const logoMarkup = themed
    ? `<circle cx="512" cy="${logoCenterY}" r="${cellSize * 4}" fill="#ffffff" stroke="${frameColors[0]}" stroke-opacity=".42" stroke-width="${Math.max(2, cellSize * 0.2)}"/><g transform="translate(512 ${logoCenterY}) scale(${logoSize / 100})">${themeLogoMarkup(design, frameColors[0])}</g>`
    : "";
  const captionMarkup = themed
    ? `<text x="512" y="966" text-anchor="middle" fill="${designOption.captionColor ?? "#ffffff"}" font-family="${designOption.captionFont ?? "Arial,sans-serif"}" font-size="${Math.max(28, 44 - Math.max(0, caption.length - 10) * 1.1)}" font-weight="800" letter-spacing="1">${caption}</text>`
    : "";

  const moduleFill = moduleStyle === "gradient" ? "url(#qr-modules)" : palette.dark;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${outputSize}" height="${outputSize}" viewBox="0 0 1024 1024">${gradientMarkup}${frameMarkup}<rect x="${originX}" y="${originY}" width="${areaSize}" height="${areaSize}" fill="${palette.light}"/><g fill="${moduleFill}">${modules}</g>${finderArtwork}${logoMarkup}${captionMarkup}</svg>`;
}

function colorLuminance(color: string) {
  const channels = color.match(/[0-9a-f]{2}/gi)?.map((channel) => parseInt(channel, 16) / 255);
  if (!channels || channels.length !== 3) return 0;
  const [red, green, blue] = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function colorContrast(foreground: string, background: string) {
  const luminances = [colorLuminance(foreground), colorLuminance(background)].sort((a, b) => b - a);
  return (luminances[0] + 0.05) / (luminances[1] + 0.05);
}

function connectionMessage(cause: unknown) {
  if (cause instanceof TypeError) {
    return "No se pudo conectar con el servidor. Inicia la app con «npm run dev» y vuelve a intentarlo.";
  }
  return cause instanceof Error ? cause.message : "Algo salió mal. Inténtalo otra vez.";
}

function qrRedirectUrl(id: string) {
  const origin = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/+$/, "") || window.location.origin;
  return `${origin}/r/${id}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es", { dateStyle: "medium" }).format(new Date(value));
}

export default function Home() {
  const { data: session, status: sessionStatus } = useSession();
  const ownerId = session?.user?.id ?? "";
  const [url, setUrl] = useState("");
  const [expiry, setExpiry] = useState("never");
  const [qrColor, setQrColor] = useState(palettes[0].dark);
  const [backgroundColor, setBackgroundColor] = useState(palettes[0].light);
  const [qrDesign, setQrDesign] = useState<QrDesign>("classic");
  const [frameCaption, setFrameCaption] = useState("");
  const [frameStartColor, setFrameStartColor] = useState("#fb2442");
  const [frameEndColor, setFrameEndColor] = useState("#a90022");
  const [exportSize, setExportSize] = useState("1024");
  const [downloadFormat, setDownloadFormat] = useState<DownloadFormat>("png");
  const [links, setLinks] = useState<LinkItem[]>([]);
  const [activeLink, setActiveLink] = useState<LinkItem | null>(null);
  const [qrValue, setQrValue] = useState("");
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<LinkItem | null>(null);
  const [deleteError, setDeleteError] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [expiryEdits, setExpiryEdits] = useState<Record<string, string>>({});
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const palette = { ...palettes[0], dark: qrColor, light: backgroundColor };
  const activeQrDesign = qrDesigns.find((item) => item.id === qrDesign) ?? qrDesigns[0];
  const isThemedDesign = Boolean(activeQrDesign.frameColors);
  const matchingPalette = palettes.find((item) => item.dark === qrColor && item.light === backgroundColor);
  const qrContrast = colorContrast(qrColor, backgroundColor);
  const hasReadableColors = qrContrast >= 4.5 && colorLuminance(qrColor) < colorLuminance(backgroundColor);

  function openLogin() {
    setLoginError("");
    setLoginOpen(true);
  }

  useEffect(() => {
    const authError = new URLSearchParams(window.location.search).get("error");
    if (!authError) return;

    setLoginError(
      authError === "OAuthSignin"
        ? "No pudimos iniciar la conexión con Google. Revisa la configuración OAuth e inténtalo otra vez."
        : "No se pudo completar el acceso con Google. Inténtalo otra vez.",
    );
    setLoginOpen(true);
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);

  useEffect(() => {
    if (!loginOpen) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setLoginOpen(false);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [loginOpen]);

  useEffect(() => {
    if (!deleteTarget || deletingId === deleteTarget.id) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDeleteTarget(null);
        setDeleteError("");
      }
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [deleteTarget, deletingId]);

  const refreshLinks = useCallback(async () => {
    let response: Response;
    try {
      response = await fetch("/api/links", { cache: "no-store" });
    } catch (cause) {
      throw new Error(connectionMessage(cause));
    }
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(
        body && typeof body === "object" && "error" in body && typeof body.error === "string"
          ? body.error
          : "No pudimos cargar tus códigos.",
      );
    }
    setLinks((await response.json()) as LinkItem[]);
  }, []);

  useEffect(() => {
    if (sessionStatus === "loading") return;
    if (sessionStatus !== "authenticated" || !ownerId) {
      setLinks([]);
      return;
    }
    refreshLinks().catch((cause: Error) => setError(cause.message));
    const timer = window.setInterval(() => {
      refreshLinks().catch((cause: Error) => setError(cause.message));
    }, 12000);
    return () => window.clearInterval(timer);
  }, [sessionStatus, ownerId, refreshLinks]);

  useEffect(() => {
    if (!qrValue || !canvasRef.current) return;
    const canvas = canvasRef.current;
    let cancelled = false;
    const objectUrl = URL.createObjectURL(
      new Blob([createQrSvg(qrValue, palette, qrDesign, 1024, frameCaption, [frameStartColor, frameEndColor])], { type: "image/svg+xml" }),
    );
    const image = new Image();
    image.onload = () => {
      if (cancelled) return;
      const context = canvas.getContext("2d");
      if (!context) {
        setError("No se pudo mostrar la vista previa del QR.");
        return;
      }
      canvas.width = 1024;
      canvas.height = 1024;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
    };
    image.onerror = () => {
      if (!cancelled) setError("No se pudo dibujar el diseño del QR. Inténtalo otra vez.");
      URL.revokeObjectURL(objectUrl);
    };
    image.src = objectUrl;
    return () => {
      cancelled = true;
      image.onload = null;
      image.onerror = null;
      URL.revokeObjectURL(objectUrl);
    };
  }, [qrValue, palette, qrDesign, frameCaption, frameStartColor, frameEndColor]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setCopied(false);
    if (!ownerId) {
      setError("Inicia sesión con Google para crear y guardar tus QR.");
      return;
    }
    setBusy(true);
    try {
      let response: Response;
      try {
        response = await fetch("/api/links", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            targetUrl: url.trim(),
            expiresInDays: expiry === "never" ? null : Number(expiry),
          }),
        });
      } catch (cause) {
        throw new Error(connectionMessage(cause));
      }
      const body = (await response.json()) as LinkItem | { error: string };
      if (!response.ok) throw new Error("error" in body ? body.error : "No se pudo crear el QR.");
      const created = body as LinkItem;
      setActiveLink(created);
      setQrValue(qrRedirectUrl(created.id));
      setUrl("");
      await refreshLinks();
    } catch (cause) {
      setError(connectionMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function updateExpiry(link: LinkItem) {
    setError("");
    try {
      let response: Response;
      try {
        response = await fetch(`/api/links/${link.id}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            expiresInDays: (expiryEdits[link.id] ?? (link.expiresAt ? "30" : "never")) === "never"
              ? null
              : Number(expiryEdits[link.id] ?? "30"),
          }),
        });
      } catch (cause) {
        throw new Error(connectionMessage(cause));
      }
      const body = (await response.json()) as LinkItem | { error: string };
      if (!response.ok) throw new Error("error" in body ? body.error : "No se pudo actualizar.");
      await refreshLinks();
    } catch (cause) {
      setError(connectionMessage(cause));
    }
  }

  function requestDeleteUserLink(link: LinkItem) {
    setDeleteError("");
    setDeleteTarget(link);
  }

  function closeDeleteDialog() {
    if (deletingId) return;
    setDeleteError("");
    setDeleteTarget(null);
  }

  async function confirmDeleteUserLink() {
    if (!deleteTarget || deletingId) return;
    const link = deleteTarget;
    setDeleteError("");
    setDeletingId(link.id);
    try {
      const response = await fetch(`/api/links/${link.id}`, { method: "DELETE" });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(
          body && typeof body === "object" && "error" in body && typeof body.error === "string"
            ? body.error
            : "No se pudo eliminar el QR.",
        );
      }
      setLinks((current) => current.filter((item) => item.id !== link.id));
      if (activeLink?.id === link.id) {
        setActiveLink(null);
        setQrValue("");
      }
      setDeleteTarget(null);
    } catch (cause) {
      setDeleteError(connectionMessage(cause));
    } finally {
      setDeletingId(null);
    }
  }

  async function download() {
    if (!qrValue) return;
    setError("");
    const size = Number(exportSize);
    const svg = createQrSvg(qrValue, palette, qrDesign, size, frameCaption, [frameStartColor, frameEndColor]);
    const format = downloadFormat;
    const filename = `nubi-link-${qrDesign}-${activeLink?.id ?? "codigo"}.${format}`;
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
            image.onerror = () => reject(new Error("No se pudo preparar la imagen para descargar."));
            image.src = svgUrl;
          });
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Tu navegador no permite exportar esta imagen.");
          context.fillStyle = "#ffffff";
          context.fillRect(0, 0, size, size);
          context.drawImage(image, 0, 0, size, size);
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
      setError(connectionMessage(cause));
    }
  }

  async function copyLink() {
    if (!qrValue) return;
    await navigator.clipboard.writeText(qrValue);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  const totalScans = links.reduce((total, link) => total + link.scans, 0);
  const topLink = links.reduce<LinkItem | null>(
    (top, link) => !top || link.scans > top.scans ? link : top,
    null,
  );

  return (
    <main className="app-shell">
      <div className="desktop-grid" aria-hidden="true" />
      <header className="topbar">
        <a className="brand" href="#" aria-label="Nubi.link, inicio">
          <NextImage className="brand-logo" src={logoNubi} alt="" width={48} height={48} priority />
          <span>NUBI<span className="brand-light">.LINK</span></span>
        </a>
        <div className="topbar-right">
          <span className="live-dot" />
          {session?.user ? (
            <>
              <span className="signed-in-name">{session.user.name ?? session.user.email}</span>
              <button type="button" className="auth-button" onClick={() => void signOut()}>Salir</button>
              <span className="avatar">{(session.user.name ?? session.user.email ?? "U").slice(0, 1).toUpperCase()}</span>
            </>
          ) : (
            <>
              <span>{sessionStatus === "loading" ? "CARGANDO CUENTA" : "TU ESPACIO CREATIVO"}</span>
              <button type="button" className="auth-button" disabled={sessionStatus === "loading"} onClick={openLogin}>Entrar con Google</button>
            </>
          )}
        </div>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="sparkle">✳</span> TU LINK, LISTO PARA COMPARTIR</div>
          <h1>UN LINK,<br /><span>MIL PIXELES.</span></h1>
          <p>Un QR con personalidad para cada rincón de internet.<br className="desktop-break" /> Diseña, comparte y mira quién lo descubre.</p>
          <a className="hero-cta" href="#creator">▸ CREAR UN CÓDIGO <span>↘</span></a>
          <div className="hero-sticker"><span>✦</span> HECHO A TU ESTILO</div>
        </div>
        <div className="hero-object" aria-label="Ilustración de una computadora retro mostrando un código QR">
          <span className="pixel-star star-a">✦</span><span className="pixel-star star-b">✳</span>
          <div className="sunburst" />
          <div className="crt-computer">
            <div className="crt-monitor"><div className="crt-screen">
              <div className="screen-sky"><span className="screen-cloud">☁</span><div className="screen-sun" /></div>
              <div className="screen-hill hill-back" /><div className="screen-hill hill-front" />
              <div className="screen-folder"><span>⌑</span><small>MI QR.HTML</small></div>
              <span className="screen-cursor">↖</span>
              <div className="screen-taskbar"><span>⊞ Inicio</span><i>12:00</i></div>
            </div></div>
            <div className="monitor-controls"><span /><i /><i /></div>
            <div className="monitor-neck" />
            <div className="monitor-base" />
            <div className="retro-keyboard"><div className="key-row">▰ ▰ ▰ ▰ ▰ ▰ ▰ ▰ ▰ ▰ ▰</div><div className="key-row">▰ ▰ ▰ ▰ ▰ ▰ ▰ ▰ ▰</div><div className="key-row">▰ ▰ ▰ ▰ ▰ ▰ ▰ ▰</div></div>
          </div>
          <span className="computer-shadow" />
        </div>
      </section>

      <section className="welcome-strip">
        <span className="hello-icon">☻</span><strong>¡HOLA!</strong>
        <p>Diseño con historia.<br />Magia para compartir.</p><span className="strip-divider" />
        <span className="strip-badge"><b>▣</b> HECHO PARA<br />COMPARTIR</span>
        <span className="strip-badge"><b>↗</b> LISTO PARA<br />ESCANEAR</span>
        <span className="strip-badge"><b>∞</b> SIN FECHA DE<br />VENCIMIENTO</span>
      </section>

      <section className="stats-row" aria-label="Resumen de escaneos">
        <article className="stat-card">
          <div className="stat-icon mint">◉</div><div>          <span className="stat-label">ESCANEOS TOTALES</span><strong>{totalScans.toLocaleString("es")}</strong></div>
          <span className="stat-caption">en todos tus códigos</span>
        </article>
        <article className="stat-card">
          <div className="stat-icon violet">⌁</div><div><span className="stat-label">CÓDIGOS CREADOS</span><strong>{links.length}</strong></div>
          <span className="stat-caption">listos para compartir</span>
        </article>
        <article className="stat-card highlight-stat">
          <div className="stat-icon peach">↗</div><div><span className="stat-label">MÁS POPULAR</span><strong className="popular-value">{topLink ? `${topLink.scans} escaneos` : "Aún por descubrir"}</strong></div>
          <span className="stat-caption">{topLink ? new URL(topLink.targetUrl).hostname : "tu próximo gran QR"}</span>
        </article>
      </section>

      <div className="workspace-grid">
        <section className="panel creator-panel" id="creator">
          <div className="panel-heading">
            <div><div className="section-kicker">01 — EMPIEZA AQUÍ</div><h2>Crea tu QR</h2></div>
            <span className="window-controls"><i /><i /><i /></span>
          </div>
          <form onSubmit={handleSubmit}>
            <label className="field-label" htmlFor="url">TU ENLACE</label>
            <div className="url-input-wrap"><span className="input-link-icon">↗</span><input id="url" type="url" placeholder="https://tu-sitio-increible.com" value={url} onChange={(event) => setUrl(event.target.value)} required /><span className="https-badge">HTTPS</span></div>
            <p className="field-hint">Pega el enlace de destino. El QR se genera al pulsar el botón de abajo.</p>

            <div className="control-grid">
              <div>
                <label className="field-label" htmlFor="expiry">FECHA DE VENCIMIENTO</label>
                <div className="select-wrap"><select id="expiry" value={expiry} onChange={(event) => setExpiry(event.target.value)}><option value="never">∞ &nbsp; Nunca vence</option><option value="7">7 días</option><option value="30">30 días</option><option value="90">90 días</option><option value="365">1 año</option></select><span>⌄</span></div>
              </div>
            </div>
            <p className="expiry-note">
              {expiry === "never"
                ? "No vence por fecha; depende de que el servidor conserve el enlace y sus datos."
                : "Este QR dejará de redirigir cuando se cumpla el plazo seleccionado."}
            </p>

            <div className="custom-colors">
              <label className="color-control" htmlFor="qr-color">
                <span className="field-label">COLOR DE LOS MÓDULOS</span>
                <span className="color-input-wrap">
                  <input id="qr-color" type="color" value={qrColor} onChange={(event) => setQrColor(event.target.value)} />
                  <code>{qrColor.toUpperCase()}</code>
                </span>
              </label>
              <label className="color-control" htmlFor="qr-background">
                <span className="field-label">COLOR DEL FONDO</span>
                <span className="color-input-wrap">
                  <input id="qr-background" type="color" value={backgroundColor} onChange={(event) => setBackgroundColor(event.target.value)} />
                  <code>{backgroundColor.toUpperCase()}</code>
                </span>
              </label>
            </div>
            <div className="palette-row">
              <span className="field-label">PALETAS</span>
              <div className="swatches">
                {palettes.map((item) => {
                  const selected = qrColor === item.dark && backgroundColor === item.light;
                  return (
                    <button
                      key={item.name}
                      type="button"
                      className={`swatch ${selected ? "active" : ""}`}
                      style={{ "--swatch": item.accent } as React.CSSProperties}
                      aria-label={`Paleta ${item.name}`}
                      aria-pressed={selected}
                      title={item.name}
                      onClick={() => {
                        setQrColor(item.dark);
                        setBackgroundColor(item.light);
                      }}
                    />
                  );
                })}
              </div>
              <span className="color-name">{matchingPalette?.name ?? "A medida"}</span>
            </div>
            <p className={`color-contrast-note ${hasReadableColors ? "good" : "warning"}`} role="status">
              {hasReadableColors
                ? `Buen contraste para escanear · ${qrContrast.toFixed(1)}:1`
                : "Elige un QR más oscuro y un fondo claro para facilitar el escaneo."}
            </p>
            <div className="qr-design-picker-wrap">
              <span className="field-label">FORMA DEL QR</span>
              <div className="qr-design-picker" role="group" aria-label="Diseño de los módulos del código QR">
                {qrDesigns.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`qr-design-option qr-design-${item.id}${qrDesign === item.id ? " selected" : ""}`}
                    style={{ "--design-accent": item.frameColors?.[0] ?? "#81aaa0" } as React.CSSProperties}
                    aria-pressed={qrDesign === item.id}
                    onClick={() => {
                      setQrDesign(item.id);
                      setFrameCaption(item.caption ?? "");
                      if (item.frameColors) {
                        setFrameStartColor(item.frameColors[0]);
                        setFrameEndColor(item.frameColors[1]);
                      }
                      if (item.qrColors) {
                        setQrColor(item.qrColors[0]);
                        setBackgroundColor(item.qrColors[1]);
                      }
                    }}
                  >
                    <img
                      className="qr-design-preview"
                      src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(createQrSvg("https://nubi.link/preview", designPalette(item), item.id, 128, item.caption, item.frameColors))}`}
                      alt=""
                      draggable={false}
                    />
                    <strong>{item.name}</strong>
                  </button>
                ))}
              </div>
              <p className="qr-design-hint">Cada plantilla trae sus colores, módulos, localizadores y logo; puedes ajustar el color de los módulos arriba.</p>
            </div>
            {isThemedDesign && (
              <div className="themed-design-controls">
                <label className="caption-control" htmlFor="frame-caption">
                  <span className="field-label">TEXTO DEL MARCO</span>
                  <span className="caption-input-wrap">
                    <input
                      id="frame-caption"
                      type="text"
                      value={frameCaption}
                      maxLength={18}
                      onChange={(event) => setFrameCaption(event.target.value)}
                      placeholder="Escribe tu mensaje"
                    />
                    <span>{frameCaption.length}/18</span>
                  </span>
                </label>
                <div className="frame-color-controls">
                  <label className="color-control" htmlFor="frame-start-color">
                    <span className="field-label">DEGRADADO · INICIO</span>
                    <span className="color-input-wrap">
                      <input id="frame-start-color" type="color" value={frameStartColor} onChange={(event) => setFrameStartColor(event.target.value)} />
                      <code>{frameStartColor.toUpperCase()}</code>
                    </span>
                  </label>
                  <label className="color-control" htmlFor="frame-end-color">
                    <span className="field-label">DEGRADADO · FIN</span>
                    <span className="color-input-wrap">
                      <input id="frame-end-color" type="color" value={frameEndColor} onChange={(event) => setFrameEndColor(event.target.value)} />
                      <code>{frameEndColor.toUpperCase()}</code>
                    </span>
                  </label>
                </div>
                <p className="qr-design-hint">El texto está limitado a 18 caracteres para que no se salga del diseño.</p>
              </div>
            )}
            <p id="create-flow-hint" className={`create-flow-hint${url.trim() ? " has-draft" : ""}`} role="status">
              {!ownerId
                ? "Inicia sesión con Google para crear y guardar tu QR."
                : url.trim()
                  ? qrValue
                    ? "Tienes un enlace nuevo. Pulsa «Crear este nuevo QR» para generar su vista previa."
                    : "Enlace listo. Pulsa «Crear QR y ver vista previa» para generarlo."
                  : qrValue
                    ? "Escribe otro enlace y pulsa «Crear otro QR»; la vista previa actual no cambiará antes."
                    : "El QR aparece en la vista previa solo después de pulsar el botón."}
            </p>
            <button type={ownerId ? "submit" : "button"} className="create-button" aria-describedby="create-flow-hint" disabled={busy || sessionStatus === "loading"} onClick={!ownerId ? openLogin : undefined}>
              {busy
                ? <><span className="button-spinner" /> Creando QR...</>
                : ownerId
                  ? <>{url.trim() ? qrValue ? "Crear este nuevo QR" : "Crear QR y ver vista previa" : qrValue ? "Crear otro QR" : "Crear QR y ver vista previa"} <span>✦</span></>
                  : <>Entrar con Google para crear <span>↗</span></>}
            </button>
            {error && <p className="error-message" role="alert">{error}</p>}
          </form>

          <div className="trust-note"><span>♧</span> Tus QR son tuyos. Sin marcas de agua, siempre.</div>
        </section>

        <section className="panel preview-panel">
          <div className="panel-heading">
            <div><div className="section-kicker">02 — TU CREACIÓN</div><h2>Vista previa</h2></div>
            {qrValue && <span className={`ready-indicator${url.trim() ? " has-draft" : ""}`}><i /> {url.trim() ? "QR ANTERIOR" : "LISTO PARA ESCANEAR"}</span>}
          </div>
          <div className={`preview-stage ${qrValue ? "has-qr" : ""}`}>
            <div className="stage-glow" />
            {qrValue ? <canvas ref={canvasRef} className="qr-canvas" aria-label="Vista previa del código QR" /> : <div className="empty-qr"><div className="empty-frame"><div className="empty-symbol">⌗</div><span>Tu QR aparecerá aquí</span></div><p>Escribe un enlace y pulsa<br />«Crear QR» para generarlo.</p></div>}
            <span className="stage-orbit orbit-left" /><span className="stage-orbit orbit-right" />
          </div>
          {qrValue && url.trim() && <div className="pending-preview-note" role="status"><span>✦</span><div><strong>Nuevo enlace sin generar</strong><small>La vista previa aún corresponde al QR anterior.</small></div></div>}
          {qrValue && <>
            <div className="short-link-row"><div><span>LINK PARA COMPARTIR</span><strong>{qrValue.replace(/^https?:\/\//, "")}</strong></div><button type="button" className="copy-button" onClick={copyLink}>{copied ? "✓ Copiado" : "Copiar link"}</button></div>
            <div className="export-options">
              <label>
                <span className="field-label">FORMATO</span>
                <div className="select-wrap"><select value={downloadFormat} onChange={(event) => setDownloadFormat(event.target.value as DownloadFormat)} aria-label="Formato de descarga"><option value="png">PNG · fondo nítido</option><option value="jpg">JPG · ligero</option><option value="svg">SVG · vectorial</option></select><span>⌄</span></div>
              </label>
              <label>
                <span className="field-label">TAMAÑO</span>
                <div className="select-wrap"><select value={exportSize} onChange={(event) => setExportSize(event.target.value)} aria-label="Tamaño de descarga"><option value="512">512 × 512 px</option><option value="1024">1024 × 1024 px</option><option value="1600">1600 × 1600 px</option><option value="2048">2048 × 2048 px</option></select><span>⌄</span></div>
              </label>
            </div>
            <button type="button" className="download-button" onClick={() => void download()}>↓ Descargar QR · {downloadFormat.toUpperCase()}</button>
          </>}
        </section>
      </div>

      <section className="library-section">
        <div className="library-heading"><div><div className="section-kicker">03 — TODO EN UN SOLO LUGAR</div><h2>Tu biblioteca <span>{links.length.toString().padStart(2, "0")}</span></h2></div><span className="refresh-label"><i /> ACTUALIZACIÓN EN VIVO</span></div>
        {links.length ? <div className="link-list">{links.map((link, index) => {
          const expired = Boolean(link.expiresAt && Date.now() >= Date.parse(link.expiresAt));
          const editValue = expiryEdits[link.id] ?? (link.expiresAt ? "30" : "never");
          return <article className="link-card" key={link.id}>
            <div className="link-index">{String(index + 1).padStart(2, "0")}</div>
            <div className={`mini-qr mini-${index % 4}`}><span>⌗</span></div>
            <div className="link-info"><strong>{new URL(link.targetUrl).hostname}</strong><span>{link.targetUrl}</span></div>
            <div className="link-scans"><strong>{link.scans.toLocaleString("es")}</strong><span>ESCANEOS</span></div>
            <div className="link-expiry"><span className={expired ? "expired-text" : ""}>{expired ? "Vencido" : link.expiresAt ? `Vence ${formatDate(link.expiresAt)}` : "No vence"}</span><small>{link.lastScannedAt ? `Último: ${formatDate(link.lastScannedAt)}` : `Creado ${formatDate(link.createdAt)}`}</small></div>
            <div className="expiry-edit"><select aria-label="Cambiar vencimiento" value={editValue} onChange={(event) => setExpiryEdits((values) => ({ ...values, [link.id]: event.target.value }))}><option value="never">Nunca vence</option><option value="7">7 días</option><option value="30">30 días</option><option value="90">90 días</option><option value="365">1 año</option></select><button type="button" onClick={() => updateExpiry(link)}>Guardar</button></div>
            <div className="link-actions">
              <button type="button" className="open-link" aria-label="Ver QR" title="Ver QR" onClick={() => { setActiveLink(link); setQrValue(qrRedirectUrl(link.id)); window.scrollTo({ top: 0, behavior: "smooth" }); }}>↗</button>
              <button type="button" className="delete-link" aria-label={`Eliminar QR de ${new URL(link.targetUrl).hostname}`} title="Eliminar QR" disabled={deletingId === link.id} onClick={() => requestDeleteUserLink(link)}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4.5 6.5h11l-.7 10H5.2l-.7-10ZM3 4h14M8 4V2.5h4V4m-3 5v4m2-4v4" /></svg>
              </button>
            </div>
          </article>;
        })}</div> : <div className="empty-library"><span>✧</span><strong>{ownerId ? "Tu historia empieza con un QR." : "Inicia sesión para guardar tus QR."}</strong><p>{ownerId ? "Crea tu primer código y aquí verás cuántas personas lo descubren." : "Entra con Google para crear tu biblioteca personal."}</p>{!ownerId && <button type="button" className="empty-login-button" onClick={openLogin}>Entrar con Google</button>}</div>}
      </section>

      <footer className="footer"><a className="brand footer-brand" href="#"><NextImage className="brand-logo" src={logoNubi} alt="" width={32} height={32} /><span>NUBI<span className="brand-light">.LINK</span></span></a><span>HECHO CON CARIÑO Y MUCHOS PÍXELES <span className="footer-heart">✦</span></span><span>Los QR no caducan por fecha si mantienes sus datos en el servidor.</span></footer>

      {deleteTarget && (
        <div
          className="delete-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDeleteDialog();
          }}
        >
          <section className="delete-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-title" aria-describedby="delete-description">
            <div className="delete-dialog-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M4.5 7h15M9 7V4.5h6V7m-8 0 1 13h8l1-13M10 10v7m4-7v7" /></svg>
            </div>
            <span className="delete-kicker">CONFIRMA ESTA ACCIÓN</span>
            <h2 id="delete-title">¿Eliminar este QR?</h2>
            <p id="delete-description">El enlace de <strong>{new URL(deleteTarget.targetUrl).hostname}</strong> dejará de funcionar y sus estadísticas se eliminarán.</p>
            <div className="delete-warning"><span aria-hidden="true">!</span> Esta acción no se puede deshacer.</div>
            {deleteError && <p className="delete-error" role="alert">{deleteError}</p>}
            <div className="delete-actions">
              <button type="button" className="delete-cancel" onClick={closeDeleteDialog} disabled={Boolean(deletingId)} autoFocus>Cancelar</button>
              <button type="button" className="delete-confirm" onClick={() => void confirmDeleteUserLink()} disabled={Boolean(deletingId)}>
                {deletingId === deleteTarget.id ? <><span className="button-spinner" /> Eliminando...</> : "Sí, eliminar QR"}
              </button>
            </div>
          </section>
        </div>
      )}

      {loginOpen && (
        <div
          className="login-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setLoginOpen(false);
          }}
        >
          <section className="login-window" role="dialog" aria-modal="true" aria-labelledby="login-title">
            <div className="login-titlebar">
              <span className="login-window-dots" aria-hidden="true"><i /><i /><i /></span>
              <span>Nubi.link · tu espacio creativo</span>
              <button type="button" aria-label="Cerrar ventana" onClick={() => setLoginOpen(false)}>×</button>
            </div>
            <div className="login-art" aria-hidden="true">
              <span className="login-spark login-spark-one">✦</span>
              <span className="login-spark login-spark-two">✳</span>
              <div className="login-cloud login-cloud-one" />
              <div className="login-cloud login-cloud-two" />
              <div className="login-art-card">
                <div className="login-qr-art"><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
                <span>tu próximo gran QR</span>
              </div>
              <div className="login-art-orbit" />
            </div>
            <div className="login-content">
              <span className="login-kicker">UN LUGAR SOLO TUYO</span>
              <h2 id="login-title">Tus ideas<br />listas para compartir.</h2>
              <p>Entra para guardar tus códigos, cambiar su vencimiento y descubrir cuántas personas los escanean.</p>
              {loginError && <p className="login-error" role="alert">{loginError}</p>}
              <button type="button" className="google-login-button" onClick={() => void signIn("google", { callbackUrl: "/" })}>
                <svg viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.4 0 24 0 14.6 0 6.5 5.4 2.6 13.3l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5Z" transform="translate(0 5)" />
                  <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.4-4.7 7.1l7.5 5.8c4.4-4.1 6.9-10.1 6.9-17.4Z" transform="translate(0 -5)" />
                  <path fill="#FBBC05" d="M10.5 28.6c-.6-1.4-.9-3-.9-4.6s.3-3.2.9-4.6l-7.9-6.1C.9 17 .0 20.4.0 24s.9 7 2.6 10.7l7.9-6.1Z" transform="translate(0 0)" />
                  <path fill="#34A853" d="M24 48c6.4 0 11.8-2.1 15.7-5.8l-7.5-5.8c-2.1 1.4-4.8 2.2-8.2 2.2-6.3 0-11.6-4-13.5-9.5l-7.9 6.1C6.5 43.1 14.6 48 24 48Z" transform="translate(0 -5)" />
                </svg>
                <span>Continuar con Google</span>
                <span className="google-button-arrow" aria-hidden="true">↗</span>
              </button>
              <div className="login-privacy"><span>✦</span> Tus QR y estadísticas son privados y tuyos.</div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
