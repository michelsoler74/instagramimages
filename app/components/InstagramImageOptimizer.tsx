"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  Download,
  Upload,
  Instagram,
  Square,
  Smartphone,
  Monitor,
  RectangleHorizontal,
  Youtube,
  RotateCcw,
  Sparkles,
  Sliders,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";

type FormatKey = "vertical" | "square" | "story" | "landscape" | "youtube";
type FitMode = "cover" | "blur" | "contain";
type OutputFormat = "image/jpeg" | "image/webp" | "image/png";

const FORMATS: Record<
  FormatKey,
  {
    width: number;
    height: number;
    name: string;
    ratio: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  vertical: {
    width: 1080,
    height: 1350,
    name: "Post Vertical",
    ratio: "4:5",
    icon: Smartphone,
  },
  square: {
    width: 1080,
    height: 1080,
    name: "Post Cuadrado",
    ratio: "1:1",
    icon: Square,
  },
  story: {
    width: 1080,
    height: 1920,
    name: "Story / Reel",
    ratio: "9:16",
    icon: Monitor,
  },
  landscape: {
    width: 1080,
    height: 566,
    name: "Horizontal",
    ratio: "1.91:1",
    icon: RectangleHorizontal,
  },
  youtube: {
    width: 1280,
    height: 720,
    name: "Miniatura YT",
    ratio: "16:9",
    icon: Youtube,
  },
};

const QUICK_COLORS = ["#0b1120", "#ffffff", "#000000", "#1e1b4b", "#fdf2f8"];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function InstagramImageOptimizer() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loadedImage, setLoadedImage] = useState<HTMLImageElement | null>(null);
  const [processedBlob, setProcessedBlob] = useState<Blob | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [format, setFormat] = useState<FormatKey>("vertical");
  const [fitMode, setFitMode] = useState<FitMode>("cover");
  const [backgroundColor, setBackgroundColor] = useState("#0b1120");
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(0);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>("image/jpeg");
  const [quality, setQuality] = useState(0.92);

  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      setError("Por favor selecciona una imagen válida (JPG, PNG, WEBP...).");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setError("La imagen supera el límite de 20 MB.");
      return;
    }

    setError(null);
    setSelectedFile(file);
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);

    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      setLoadedImage(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError("No se pudo leer la imagen seleccionada.");
    };
    img.src = url;
  }, []);

  // Support Ctrl+V image paste
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items || []).find((i) =>
        i.type.startsWith("image/")
      );
      if (item) {
        const file = item.getAsFile();
        if (file) handleFile(file);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleFile]);

  // Render canvas whenever image or controls change (no infinite loop!)
  useEffect(() => {
    if (!loadedImage) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let cancelled = false;
    setIsProcessing(true);

    const { width: targetW, height: targetH } = FORMATS[format];
    canvas.width = targetW;
    canvas.height = targetH;

    const imgRatio = loadedImage.width / loadedImage.height;
    const targetRatio = targetW / targetH;

    // 1. Background
    if (fitMode === "blur") {
      ctx.save();
      ctx.filter = "blur(28px) brightness(0.65)";
      let bgW: number, bgH: number;
      if (imgRatio > targetRatio) {
        bgH = targetH * 1.15;
        bgW = bgH * imgRatio;
      } else {
        bgW = targetW * 1.15;
        bgH = bgW / imgRatio;
      }
      const bgX = (targetW - bgW) / 2;
      const bgY = (targetH - bgH) / 2;
      ctx.drawImage(loadedImage, bgX, bgY, bgW, bgH);
      ctx.restore();
    } else {
      ctx.fillStyle = backgroundColor;
      ctx.fillRect(0, 0, targetW, targetH);
    }

    // 2. Foreground image
    let drawW: number, drawH: number;
    if (fitMode === "cover") {
      if (imgRatio > targetRatio) {
        drawH = targetH * zoom;
        drawW = drawH * imgRatio;
      } else {
        drawW = targetW * zoom;
        drawH = drawW / imgRatio;
      }
    } else {
      if (imgRatio > targetRatio) {
        drawW = targetW * zoom;
        drawH = drawW / imgRatio;
      } else {
        drawH = targetH * zoom;
        drawW = drawH * imgRatio;
      }
    }

    const drawX = (targetW - drawW) / 2 + (offsetX / 100) * (targetW * 0.45);
    const drawY = (targetH - drawH) / 2 + (offsetY / 100) * (targetH * 0.45);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(loadedImage, drawX, drawY, drawW, drawH);

    canvas.toBlob(
      (blob) => {
        if (cancelled) return;
        if (blob) {
          setProcessedBlob(blob);
        }
        setIsProcessing(false);
      },
      outputFormat,
      outputFormat === "image/png" ? undefined : quality
    );

    return () => {
      cancelled = true;
    };
  }, [
    loadedImage,
    format,
    fitMode,
    backgroundColor,
    zoom,
    offsetX,
    offsetY,
    outputFormat,
    quality,
  ]);

  // Cleanly manage preview object URL to avoid memory leaks
  useEffect(() => {
    if (!processedBlob) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(processedBlob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [processedBlob]);

  const loadSampleImage = () => {
    const sampleCanvas = document.createElement("canvas");
    sampleCanvas.width = 1600;
    sampleCanvas.height = 1000;
    const ctx = sampleCanvas.getContext("2d");
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1600, 1000);
    grad.addColorStop(0, "#1e1b4b");
    grad.addColorStop(0.5, "#be185d");
    grad.addColorStop(1, "#0284c7");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1600, 1000);

    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.arc(380, 320, 260, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(1280, 720, 320, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 92px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("M-IA STUDIOS", 800, 470);
    ctx.fillStyle = "#fde68a";
    ctx.font = "600 44px Inter, sans-serif";
    ctx.fillText("Imagen de ejemplo · 1600 × 1000", 800, 560);

    sampleCanvas.toBlob(
      (blob) => {
        if (!blob) return;
        const sampleFile = new File([blob], "ejemplo-mia-studios.jpg", {
          type: "image/jpeg",
        });
        handleFile(sampleFile);
      },
      "image/jpeg",
      0.95
    );
  };

  const downloadImage = () => {
    if (!processedBlob) return;
    const ext =
      outputFormat === "image/png"
        ? "png"
        : outputFormat === "image/webp"
        ? "webp"
        : "jpg";
    const url = URL.createObjectURL(processedBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mia-studios-${format}-${FORMATS[format].width}x${FORMATS[format].height}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const resetAll = () => {
    setSelectedFile(null);
    setLoadedImage(null);
    setProcessedBlob(null);
    setPreviewUrl(null);
    setError(null);
    setZoom(1);
    setOffsetX(0);
    setOffsetY(0);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const currentFmt = FORMATS[format];
  const savingsPct =
    selectedFile && processedBlob
      ? Math.round((1 - processedBlob.size / selectedFile.size) * 100)
      : null;

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Hidden processing canvas */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Header */}
      <header className="border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-pink-500 via-fuchsia-500 to-sky-500 flex items-center justify-center shadow-lg shadow-pink-500/20">
              <Instagram className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-white leading-tight">
                Instagram Image Optimizer
              </h1>
              <p className="text-xs text-slate-400">
                Adapta fotos a Instagram, Reels y YouTube al instante
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              100% privado en tu navegador
            </span>
            <a
              href="https://michel-ia.eu"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300 bg-slate-900 border border-slate-700/80 px-3 py-1.5 rounded-full transition"
            >
              M-IA Studios
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 sm:py-8">
        {error && (
          <div className="mb-6 rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        {!loadedImage ? (
          /* Upload State */
          <div className="max-w-2xl mx-auto mt-6">
            <div
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const f = e.dataTransfer.files?.[0];
                if (f) handleFile(f);
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-3xl border-2 border-dashed p-10 sm:p-14 text-center transition ${
                isDragging
                  ? "border-pink-400 bg-pink-500/10 scale-[1.01]"
                  : "border-slate-700 bg-slate-900/70 hover:border-sky-400/70 hover:bg-slate-900"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
                className="hidden"
              />
              <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-gradient-to-br from-pink-500/20 to-sky-500/20 border border-pink-500/30 flex items-center justify-center">
                <Upload className="w-8 h-8 text-pink-400" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">
                Arrastra tu imagen aquí o haz clic
              </h2>
              <p className="text-sm text-slate-400 mb-6">
                Soporta JPG, PNG y WEBP (hasta 20 MB) · También puedes pegar con{" "}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 text-xs">
                  Ctrl + V
                </kbd>
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <span className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-sky-500 text-slate-950 font-bold text-sm">
                  Seleccionar imagen
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    loadSampleImage();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold text-sm transition"
                >
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  Probar con imagen de ejemplo
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 mt-6">
              {(Object.keys(FORMATS) as FormatKey[]).map((key) => {
                const f = FORMATS[key];
                const Icon = f.icon;
                return (
                  <div
                    key={key}
                    className="rounded-xl bg-slate-900/60 border border-slate-800 p-3 text-center"
                  >
                    <Icon className="w-4 h-4 mx-auto text-sky-400 mb-1.5" />
                    <div className="text-xs font-semibold text-slate-200">
                      {f.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {f.width}×{f.height} ({f.ratio})
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Editor Workspace */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left: Preview */}
            <section className="lg:col-span-7 bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-sm font-bold text-white">
                    Vista previa · {currentFmt.name}
                  </span>
                  <span className="ml-2 text-xs text-sky-400 font-mono">
                    {currentFmt.width} × {currentFmt.height} px ({currentFmt.ratio})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={resetAll}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg transition"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Cambiar foto
                </button>
              </div>

              <div className="relative rounded-xl bg-slate-950/90 border border-slate-800 p-4 flex items-center justify-center min-h-[340px] sm:min-h-[440px]">
                {previewUrl ? (
                  <img
                    src={previewUrl}
                    alt="Vista previa optimizada"
                    className="max-h-[460px] max-w-full rounded-lg shadow-2xl object-contain"
                  />
                ) : (
                  <span className="text-sm text-slate-400">Procesando...</span>
                )}
                {isProcessing && (
                  <span className="absolute top-3 right-3 text-xs bg-slate-900/90 border border-slate-700 text-sky-400 px-2.5 py-1 rounded-full">
                    Actualizando...
                  </span>
                )}
              </div>

              {/* File size comparison */}
              {selectedFile && processedBlob && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-950/70 border border-slate-800 px-4 py-3 text-xs">
                  <div className="flex flex-wrap items-center gap-3 text-slate-300">
                    <span>
                      Original:{" "}
                      <strong className="text-white">
                        {formatBytes(selectedFile.size)}
                      </strong>
                    </span>
                    <span className="text-slate-600">→</span>
                    <span>
                      Optimizada:{" "}
                      <strong className="text-emerald-400">
                        {formatBytes(processedBlob.size)}
                      </strong>
                    </span>
                    {savingsPct !== null && savingsPct > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 font-bold">
                        -{savingsPct}% peso
                      </span>
                    )}
                  </div>
                  <span className="text-slate-500 font-mono">
                    {loadedImage.width}×{loadedImage.height} → {currentFmt.width}×
                    {currentFmt.height}
                  </span>
                </div>
              )}
            </section>

            {/* Right: Controls */}
            <aside className="lg:col-span-5 bg-slate-900/80 border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col gap-5">
              {/* 1. Format */}
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                  1. Formato destino
                </h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                  {(Object.keys(FORMATS) as FormatKey[]).map((key) => {
                    const f = FORMATS[key];
                    const Icon = f.icon;
                    const active = format === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setFormat(key)}
                        className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition ${
                          active
                            ? "bg-sky-500/15 border-sky-400 text-white"
                            : "bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600"
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? "text-sky-400" : "text-slate-400"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">
                            {f.name}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {f.ratio} · {f.width}×{f.height}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Fit mode */}
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                  2. Ajuste y fondo
                </h2>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "cover", label: "Rellenar" },
                    { id: "blur", label: "Fondo Blur" },
                    { id: "contain", label: "Color liso" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setFitMode(m.id as FitMode)}
                      className={`py-2 px-2 rounded-xl border text-xs font-bold transition ${
                        fitMode === m.id
                          ? "bg-pink-500/20 border-pink-400 text-white"
                          : "bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {fitMode === "contain" && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                      type="color"
                      value={backgroundColor}
                      onChange={(e) => setBackgroundColor(e.target.value)}
                      className="w-9 h-9 rounded-lg border border-slate-700 bg-transparent cursor-pointer"
                      aria-label="Color de fondo personalizado"
                    />
                    {QUICK_COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setBackgroundColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-7 h-7 rounded-full border-2 transition ${
                          backgroundColor === c
                            ? "border-sky-400 scale-110"
                            : "border-slate-600"
                        }`}
                        aria-label={`Fondo ${c}`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Framing */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5" />
                    3. Zoom y encuadre
                  </h2>
                  {(zoom !== 1 || offsetX !== 0 || offsetY !== 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        setZoom(1);
                        setOffsetX(0);
                        setOffsetY(0);
                      }}
                      className="text-[11px] text-sky-400 hover:underline"
                    >
                      Centrar
                    </button>
                  )}
                </div>

                <div className="space-y-2.5 text-xs text-slate-300">
                  <label className="block">
                    <div className="flex justify-between mb-1">
                      <span>Zoom</span>
                      <span className="font-mono text-slate-400">
                        {Math.round(zoom * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={2}
                      step={0.02}
                      value={zoom}
                      onChange={(e) => setZoom(parseFloat(e.target.value))}
                      className="w-full accent-sky-400"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <div className="flex justify-between mb-1">
                        <span>Horizontal</span>
                        <span className="font-mono text-slate-400">
                          {offsetX}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        step={1}
                        value={offsetX}
                        onChange={(e) => setOffsetX(parseInt(e.target.value, 10))}
                        className="w-full accent-sky-400"
                      />
                    </label>
                    <label className="block">
                      <div className="flex justify-between mb-1">
                        <span>Vertical</span>
                        <span className="font-mono text-slate-400">
                          {offsetY}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        step={1}
                        value={offsetY}
                        onChange={(e) => setOffsetY(parseInt(e.target.value, 10))}
                        className="w-full accent-sky-400"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* 4. Output & Quality */}
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
                  4. Formato de salida y calidad
                </h2>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  {[
                    { id: "image/jpeg", label: "JPG" },
                    { id: "image/webp", label: "WEBP" },
                    { id: "image/png", label: "PNG" },
                  ].map((fmt) => (
                    <button
                      key={fmt.id}
                      type="button"
                      onClick={() => setOutputFormat(fmt.id as OutputFormat)}
                      className={`py-1.5 rounded-lg border text-xs font-bold transition ${
                        outputFormat === fmt.id
                          ? "bg-sky-500/20 border-sky-400 text-white"
                          : "bg-slate-950/60 border-slate-800 text-slate-300"
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>

                {outputFormat !== "image/png" && (
                  <label className="block text-xs text-slate-300">
                    <div className="flex justify-between mb-1">
                      <span>Calidad</span>
                      <span className="font-mono text-slate-400">
                        {Math.round(quality * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.6}
                      max={1}
                      step={0.02}
                      value={quality}
                      onChange={(e) => setQuality(parseFloat(e.target.value))}
                      className="w-full accent-pink-400"
                    />
                  </label>
                )}
              </div>

              {/* Download CTA */}
              <button
                type="button"
                onClick={downloadImage}
                disabled={!processedBlob || isProcessing}
                className="w-full py-3.5 px-5 rounded-xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-sky-500 hover:brightness-110 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-pink-500/20 transition cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  Descargar imagen ({currentFmt.width}×{currentFmt.height})
                </span>
              </button>
            </aside>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-800/70 py-4 text-center text-xs text-slate-500">
        Herramienta gratuita de{" "}
        <a
          href="https://michel-ia.eu"
          target="_blank"
          rel="noopener noreferrer"
          className="text-sky-400 hover:underline font-semibold"
        >
          M-IA Studios · Michel Soler
        </a>{" "}
        · Tus fotos se procesan localmente y nunca se suben a ningún servidor.
      </footer>
    </div>
  );
}
