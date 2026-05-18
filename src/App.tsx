/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import ReactCrop, { type Crop, type PixelCrop, centerCrop, makeAspectCrop } from 'react-image-crop';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import 'react-image-crop/dist/ReactCrop.css';
import { 
  Upload, 
  Download, 
  RotateCcw, 
  Sun, 
  Contrast, 
  Palette, 
  Thermometer, 
  Image as ImageIcon,
  ChevronRight,
  Maximize2,
  Trash2,
  Sliders,
  Crop as CropIcon,
  RotateCw,
  RefreshCw,
  Minus,
  Plus,
  Search
} from 'lucide-react';
import { Slider } from './components/Slider.tsx';

interface Adjustments {
  exposure: number;
  contrast: number;
  highlights: number;
  shadows: number;
  saturation: number;
  temperature: number;
  tint: number;
  vibrance: number;
  clarity: number;
  vignette: number;
  sharpening: number;
  rotation: number;
  // HSL
  hueRed: number;
  satRed: number;
  lumRed: number;
  hueOrange: number;
  satOrange: number;
  lumOrange: number;
  hueYellow: number;
  satYellow: number;
  lumYellow: number;
  hueGreen: number;
  satGreen: number;
  lumGreen: number;
  hueAqua: number;
  satAqua: number;
  lumAqua: number;
  hueBlue: number;
  satBlue: number;
  lumBlue: number;
  huePurple: number;
  satPurple: number;
  lumPurple: number;
  hueMagenta: number;
  satMagenta: number;
  lumMagenta: number;
}

const DEFAULT_ADJUSTMENTS: Adjustments = {
  exposure: 100,
  contrast: 100,
  highlights: 0,
  shadows: 0,
  saturation: 100,
  temperature: 0,
  tint: 0,
  vibrance: 0,
  clarity: 0,
  vignette: 0,
  sharpening: 0,
  rotation: 0,
  hueRed: 0,
  satRed: 0,
  lumRed: 0,
  hueOrange: 0,
  satOrange: 0,
  lumOrange: 0,
  hueYellow: 0,
  satYellow: 0,
  lumYellow: 0,
  hueGreen: 0,
  satGreen: 0,
  lumGreen: 0,
  hueAqua: 0,
  satAqua: 0,
  lumAqua: 0,
  hueBlue: 0,
  satBlue: 0,
  lumBlue: 0,
  huePurple: 0,
  satPurple: 0,
  lumPurple: 0,
  hueMagenta: 0,
  satMagenta: 0,
  lumMagenta: 0,
};

type ActiveTab = 'adjust' | 'transform';

interface EditSession {
  id: string;
  data: string;
  adjustments: Adjustments;
  completedCrop?: PixelCrop;
  aspect?: number;
}

const DEFAULT_IMAGE = "https://images.unsplash.com/photo-1498050108023-c5249f4df085?q=80&w=2000&auto=format&fit=crop";

export default function App() {
  const [sessions, setSessions] = useState<EditSession[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedSessionIds, setSelectedSessionIds] = useState<string[]>([]);
  const [isHovering, setIsHovering] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('adjust');
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [crop, setCrop] = useState<Crop>();
  const [exportProgress, setExportProgress] = useState<{current: number, total: number} | null>(null);
  
  // Zoom & Pan State
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [lastMousePos, setLastMousePos] = useState({ x: 0, y: 0 });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  const currentSession = sessions[currentIndex];

  // Safety: sync index if sessions shrink
  useEffect(() => {
    if (currentIndex >= sessions.length && sessions.length > 0) {
      setCurrentIndex(sessions.length - 1);
    }
  }, [sessions.length, currentIndex]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const handleWheelRaw = (e: WheelEvent) => {
      // Check for Ctrl/Command key for zoom
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 0.9 : 1.1;
        setZoom(prev => Math.max(0.1, Math.min(10, prev * factor)));
      }
    };

    viewport.addEventListener('wheel', handleWheelRaw, { passive: false });
    return () => viewport.removeEventListener('wheel', handleWheelRaw);
  }, []);

  const handleZoom = (factor: number) => {
    setZoom(prev => Math.max(0.1, Math.min(10, prev * factor)));
  };

  const resetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom > 1) {
      setIsPanning(true);
      setLastMousePos({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isPanning) {
      const dx = e.clientX - lastMousePos.x;
      const dy = e.clientY - lastMousePos.y;
      setPan(prev => ({ x: prev.x + dx, y: prev.y + dy }));
      setLastMousePos({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseUp = () => {
    setIsPanning(false);
  };

  const handleDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this image?")) return;
    
    setSessions(prev => {
      const next = prev.filter(s => s.id !== id);
      if (next.length === 0) {
        setCurrentIndex(0);
      } else if (currentIndex >= next.length) {
        setCurrentIndex(next.length - 1);
      }
      return next;
    });
    
    setSelectedSessionIds(prev => prev.filter(sid => sid !== id));
  };

  const handleToggleSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedSessionIds(prev => 
      prev.includes(id) ? prev.filter(sid => sid !== id) : [...prev, id]
    );
  };

  const clearSelection = () => setSelectedSessionIds([]);
  const selectAll = () => setSelectedSessionIds(sessions.map(s => s.id));

  const handleDownloadSelection = async () => {
    const toExport = sessions.filter(s => selectedSessionIds.includes(s.id));
    if (toExport.length === 0) return;
    
    setExportProgress({ current: 0, total: toExport.length });

    const zip = new JSZip();
    
    try {
      for (let i = 0; i < toExport.length; i++) {
        setExportProgress({ current: i + 1, total: toExport.length });
        const blob = await exportSessionBlob(toExport[i]);
        if (blob) {
          zip.file(`darkroom-${toExport[i].id}.jpg`, blob);
        }
        // Small delay to prevent UI freeze
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      setExportProgress({ current: toExport.length, total: toExport.length });
      const content = await zip.generateAsync({ type: "blob" });
      saveAs(content, `darkroom-selection-${new Date().getTime()}.zip`);
    } catch (error) {
      console.error("ZIP export failed:", error);
      alert("Selection export failed. Try downloading images individually.");
    } finally {
      setExportProgress(null);
      clearSelection();
    }
  };

  const handleFiles = (files: File[]) => {
    if (files.length > 0) {
      let loadedCount = 0;
      files.forEach((file: File) => {
        if (!file.type.startsWith('image/')) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          const newSession: EditSession = {
            id: Math.random().toString(36).substr(2, 9),
            data: (event.target?.result as string) || '',
            adjustments: { ...DEFAULT_ADJUSTMENTS }
          };
          setSessions(prev => {
            const next = [...prev, newSession];
            loadedCount++;
            if (loadedCount === 1 && prev.length === 0) {
              setCurrentIndex(0);
            } else if (loadedCount === 1) {
              setCurrentIndex(next.length - 1);
            }
            return next;
          });
        };
        reader.readAsDataURL(file);
      });
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []) as File[];
    handleFiles(files);
  };

  const updateCurrentAdjustment = (key: keyof Adjustments, value: number) => {
    if (!currentSession) return;
    setSessions(prev => {
      const next = [...prev];
      next[currentIndex] = {
        ...next[currentIndex],
        adjustments: { ...next[currentIndex].adjustments, [key]: value }
      };
      return next;
    });
  };

  const applyToAll = () => {
    if (!currentSession) return;
    if (!confirm("This will apply the current adjustments to all images in your library. Continue?")) return;
    setSessions(prev => prev.map(s => ({
      ...s,
      adjustments: { ...currentSession.adjustments }
    })));
  };

  const aiAutoEdit = () => {
    alert("Coming Soon");
  };

  const onImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    if (currentSession.aspect) {
      const { width, height } = e.currentTarget;
      setCrop(centerCrop(
        makeAspectCrop(
          { unit: '%', width: 90 },
          currentSession.aspect,
          width,
          height
        ),
        width,
        height
      ));
    }
  };

  const handleAspectChange = (newAspect: number | undefined) => {
    if (!currentSession) return;
    setSessions(prev => {
      const next = [...prev];
      next[currentIndex] = { ...next[currentIndex], aspect: newAspect };
      return next;
    });

    if (imgRef.current && newAspect) {
      const { width, height } = imgRef.current;
      setCrop(centerCrop(
        makeAspectCrop(
          { unit: '%', width: 90 },
          newAspect,
          width,
          height
        ),
        width,
        height
      ));
    } else {
      setCrop(undefined);
    }
  };

  const handleResetAll = () => {
    if (!currentSession) return;
    if (activeTab === 'adjust') {
      updateCurrentSession({ adjustments: { ...DEFAULT_ADJUSTMENTS } });
    } else {
      updateCurrentAdjustment('rotation', 0);
      updateCurrentSession({ aspect: undefined, completedCrop: undefined });
      setCrop(undefined);
    }
  };

  const updateCurrentSession = (updates: Partial<EditSession>) => {
    if (!currentSession) return;
    setSessions(prev => {
      const next = [...prev];
      next[currentIndex] = { ...next[currentIndex], ...updates };
      return next;
    });
  };

  // Helper for pixel-accurate processing
  const processImageData = (img: HTMLImageElement | HTMLCanvasElement, adjustments: Adjustments, targetCanvas: HTMLCanvasElement) => {
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    const width = (img instanceof HTMLImageElement) ? (img.naturalWidth || img.width) : img.width;
    const height = (img instanceof HTMLImageElement) ? (img.naturalHeight || img.height) : img.height;

    if (width === 0 || height === 0) return;

    // Only resize if needed
    if (targetCanvas.width !== width || targetCanvas.height !== height) {
      targetCanvas.width = width;
      targetCanvas.height = height;
    }
    
    ctx.drawImage(img, 0, 0);

    const imageData = ctx.getImageData(0, 0, targetCanvas.width, targetCanvas.height);
    const data = imageData.data;
    const adj = adjustments;

    // Check if HSL processing is needed
    const hasHslAdjustments = [
      adj.hueRed, adj.satRed, adj.lumRed,
      adj.hueOrange, adj.satOrange, adj.lumOrange,
      adj.hueYellow, adj.satYellow, adj.lumYellow,
      adj.hueGreen, adj.satGreen, adj.lumGreen,
      adj.hueAqua, adj.satAqua, adj.lumAqua,
      adj.hueBlue, adj.satBlue, adj.lumBlue,
      adj.huePurple, adj.satPurple, adj.lumPurple,
      adj.hueMagenta, adj.satMagenta, adj.lumMagenta
    ].some(v => v !== 0);

    // Pre-calculate global factors
    const exp = Math.pow(2, (adj.exposure - 100) / 50);
    const con = (adj.contrast / 100);
    const satGlobal = (adj.saturation / 100);
    const vib = adj.vibrance / 100;

    const hueRanges = [
      { h: 0,   id: 'Red' }, { h: 30,  id: 'Orange' }, { h: 60,  id: 'Yellow' },
      { h: 120, id: 'Green' }, { h: 180, id: 'Aqua' }, { h: 240, id: 'Blue' },
      { h: 275, id: 'Purple' }, { h: 310, id: 'Magenta' }
    ];
    
    for (let i = 0; i < data.length; i += 4) {
      let r = data[i], g = data[i+1], b = data[i+2];

      // 1. Exposure (Linear)
      r *= exp; g *= exp; b *= exp;

      // 2. Temp & Tint (Direct Color Shifts)
      r += adj.temperature * 1.5;
      b -= adj.temperature * 1.5;
      g += adj.tint * 1.2;

      // 3. Highlights/Shadows (Before Contrast)
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const clampedLum = Math.max(0, Math.min(1, lum));
      if (adj.highlights !== 0) {
        const hFactor = Math.pow(clampedLum, 2) * (adj.highlights / 100) * 150;
        r += hFactor; g += hFactor; b += hFactor;
      }
      if (adj.shadows !== 0) {
        const sFactor = Math.pow(1 - clampedLum, 2) * (adj.shadows / 100) * 150;
        r += sFactor; g += sFactor; b += sFactor;
      }

      // 4. Contrast (Midpoint based)
      r = ((r / 255 - 0.5) * con + 0.5) * 255;
      g = ((g / 255 - 0.5) * con + 0.5) * 255;
      b = ((b / 255 - 0.5) * con + 0.5) * 255;

      // 5. HSL Selective Processing (only if needed)
      if (hasHslAdjustments) {
        const clampedR = Math.max(0, Math.min(255, r));
        const clampedG = Math.max(0, Math.min(255, g));
        const clampedB = Math.max(0, Math.min(255, b));
        let [h, s, l] = rgbToHsl(clampedR, clampedG, clampedB);
        
        let targetH = h, targetS = s, targetL = l;
        for (let j = 0; j < hueRanges.length; j++) {
          const range = hueRanges[j];
          const diff = Math.min(Math.abs(h - range.h), 360 - Math.abs(h - range.h));
          const weight = Math.max(0, 1 - (diff / 55));
          if (weight > 0) {
            const strength = (range.id === 'Blue' || range.id === 'Purple' || range.id === 'Magenta' || range.id === 'Aqua') ? 1.2 : 1.0;
            
            targetH += (adj[`hue${range.id}` as keyof Adjustments] as number) * weight * strength;
            
            const sShift = (adj[`sat${range.id}` as keyof Adjustments] as number) / 100;
            if (sShift > 0) targetS += (170 - s) * sShift * weight * strength; 
            else targetS += s * sShift * weight;
            
            targetL += (adj[`lum${range.id}` as keyof Adjustments] as number) * weight * strength * 0.9; 
          }
        }

        h = (targetH % 360 + 360) % 360;
        s = Math.max(0, Math.min(100, targetS));
        l = Math.max(0, Math.min(100, targetL));

        [r, g, b] = hslToRgb(h, s, l);
      }

      // 6. Global Color Intensity (Saturation + Vibrance)
      const finalGray = 0.299 * r + 0.587 * g + 0.114 * b;
      const maxCol = Math.max(r, g, b);
      const minCol = Math.min(r, g, b);
      const currentSat = maxCol === 0 ? 0 : (maxCol - minCol) / maxCol;
      const vibranceFactor = 1 + (vib * (1 - currentSat));
      
      r = finalGray + (r - finalGray) * satGlobal * vibranceFactor;
      g = finalGray + (g - finalGray) * satGlobal * vibranceFactor;
      b = finalGray + (b - finalGray) * satGlobal * vibranceFactor;

      data[i] = r < 0 ? 0 : r > 255 ? 255 : r | 0;
      data[i+1] = g < 0 ? 0 : g > 255 ? 255 : g | 0;
      data[i+2] = b < 0 ? 0 : b > 255 ? 255 : b | 0;
    }
    
    ctx.putImageData(imageData, 0, 0);

    // Apply Sharpening with optimized algorithm
    if (adj.sharpening > 0) {
      const amount = Math.min(adj.sharpening / 200, 0.5); // Cap sharpening for better performance
      const src = data;
      const sw = targetCanvas.width;
      const sh = targetCanvas.height;
      const output = ctx.createImageData(sw, sh);
      const dst = output.data;
      
      // Use unsharp mask instead of convolution for better performance
      for (let i = 0; i < data.length; i++) {
        dst[i] = src[i];
      }
      
      for (let y = 1; y < sh - 1; y++) {
        for (let x = 1; x < sw - 1; x++) {
          const idx = (y * sw + x) * 4;
          const centerIdx = idx;
          
          for (let c = 0; c < 3; c++) {
            const center = src[centerIdx + c];
            const neighbors = src[(y - 1) * sw * 4 + x * 4 + c] +
                            src[(y + 1) * sw * 4 + x * 4 + c] +
                            src[y * sw * 4 + (x - 1) * 4 + c] +
                            src[y * sw * 4 + (x + 1) * 4 + c];
            const blur = neighbors / 4;
            const sharpened = center + (center - blur) * amount;
            dst[idx + c] = sharpened < 0 ? 0 : sharpened > 255 ? 255 : sharpened | 0;
          }
          dst[idx + 3] = src[idx + 3];
        }
      }
      
      ctx.putImageData(output, 0, 0);
    }
    
    if (adj.vignette > 0) {
      ctx.save();
      const centerX = targetCanvas.width / 2, centerY = targetCanvas.height / 2;
      const radius = Math.sqrt(centerX ** 2 + centerY ** 2);
      const grad = ctx.createRadialGradient(centerX, centerY, radius * 0.3, centerX, centerY, radius);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(1, `rgba(0,0,0,${adj.vignette / 100})`);
      ctx.fillStyle = grad;
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);
      ctx.restore();
    }
  };

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!currentSession || !imgRef.current) return;
    
    if (showOriginal) {
      const ctx = previewCanvasRef.current?.getContext('2d');
      if (ctx && previewCanvasRef.current && imgRef.current) {
        const w = imgRef.current.naturalWidth || imgRef.current.width;
        const h = imgRef.current.naturalHeight || imgRef.current.height;
        previewCanvasRef.current.width = w;
        previewCanvasRef.current.height = h;
        ctx.drawImage(imgRef.current, 0, 0);
      }
      return;
    }

    // Debounce the rendering to improve performance
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    debounceTimerRef.current = setTimeout(() => {
      const timer = requestAnimationFrame(() => {
        if (previewCanvasRef.current && imgRef.current && imgRef.current.complete) {
          processImageData(imgRef.current, currentSession.adjustments, previewCanvasRef.current);
        }
      });
      debounceTimerRef.current = null;
    }, 100);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [currentSession?.adjustments, currentSession?.data, showOriginal, activeTab]);

  const handleDownloadAll = async () => {
    if (sessions.length === 0) return;
    
    setExportProgress({ current: 0, total: sessions.length });

    const zip = new JSZip();
    
    try {
      for (let i = 0; i < sessions.length; i++) {
        setExportProgress({ current: i + 1, total: sessions.length });
        const blob = await exportSessionBlob(sessions[i]);
        if (blob) {
          zip.file(`darkroom-${sessions[i].id}.jpg`, blob);
        }
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      const content = await zip.generateAsync({ type: "blob" });
      saveAs(content, `darkroom-export-${new Date().getTime()}.zip`);
    } catch (error) {
      console.error("ZIP all export failed:", error);
      alert("Full export failed. Try selection export.");
    } finally {
      setExportProgress(null);
    }
  };

  const handleDownload = async () => {
    if (!currentSession) return;
    const blob = await exportSessionBlob(currentSession);
    if (blob) {
      saveAs(blob, `darkroom-${currentSession.id}.jpg`);
    }
  };

  const exportSessionBlob = (session: EditSession): Promise<Blob | null> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = session.data;
      
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const { rotation } = session.adjustments;
        const { completedCrop } = session;
        
        let sourceWidth = img.naturalWidth || img.width;
        let sourceHeight = img.naturalHeight || img.height;
        let startX = 0;
        let startY = 0;
        let targetWidth = sourceWidth;
        let targetHeight = sourceHeight;

        if (completedCrop) {
          targetWidth = completedCrop.width;
          targetHeight = completedCrop.height;
          startX = completedCrop.x;
          startY = completedCrop.y;
        }

        const sourceCanvas = document.createElement('canvas');
        sourceCanvas.width = targetWidth;
        sourceCanvas.height = targetHeight;
        const sCtx = sourceCanvas.getContext('2d');
        if (!sCtx) return resolve(null);

        if (rotation !== 0 && !completedCrop) {
           const is90 = Math.abs(rotation % 180) === 90;
           if (is90) {
             sourceCanvas.width = targetHeight;
             sourceCanvas.height = targetWidth;
           }
           sCtx.translate(sourceCanvas.width/2, sourceCanvas.height/2);
           sCtx.rotate((rotation * Math.PI) / 180);
           sCtx.drawImage(img, -targetWidth/2, -targetHeight/2, targetWidth, targetHeight);
        } else {
           sCtx.drawImage(img, startX, startY, targetWidth, targetHeight, 0, 0, targetWidth, targetHeight);
        }
        
        processImageData(sourceCanvas, session.adjustments, canvas);
        
        canvas.toBlob((blob) => {
          resolve(blob);
        }, 'image/jpeg', 0.95);
      };
      img.onerror = () => {
        console.error("Failed to load image for export blob:", session.id);
        resolve(null);
      };
    });
  };

  const rgbToHsl = (r: number, g: number, b: number): [number, number, number] => {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h * 360, s * 100, l * 100];
  };

  const hslToRgb = (h: number, s: number, l: number): [number, number, number] => {
    h /= 360; s /= 100; l /= 100;
    let r, g, b;
    if (s === 0) { r = g = b = l; } else {
      const hue2rgb = (p: number, q: number, t: number) => {
        if (t < 0) t += 1; if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
      };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1/3); g = hue2rgb(p, q, h); b = hue2rgb(p, q, h - 1/3);
    }
    return [r * 255, g * 255, b * 255];
  };

  const getOverlayStyleDirect = (adj: Adjustments): React.CSSProperties[] => {
    const { temperature, tint } = adj;
    if (temperature === 0 && tint === 0) return [];
    
    const layers: React.CSSProperties[] = [];

    // Temperature Layer
    if (temperature !== 0) {
      const color = temperature > 0 
        ? `rgba(255, 140, 0, ${Math.abs(temperature) / 400})` // Warm Amber
        : `rgba(0, 100, 255, ${Math.abs(temperature) / 400})`; // Cool Blue
      layers.push({
        backgroundColor: color,
        mixBlendMode: 'overlay',
      });
    }

    // Tint Layer
    if (tint !== 0) {
      const color = tint > 0 
        ? `rgba(255, 0, 255, ${Math.abs(tint) / 500})` // Magenta
        : `rgba(0, 255, 100, ${Math.abs(tint) / 500})`; // Green
      layers.push({
        backgroundColor: color,
        mixBlendMode: 'color',
      });
    }
    
    return layers;
  };

  const getCSSFilterString = (adj: Adjustments) => {
    const { exposure, contrast, saturation, vibrance, clarity, highlights, shadows } = adj;
    
    // Normalize values
    const expValue = exposure / 100;
    const conValue = contrast / 100;
    const satValue = saturation / 100;
    
    // Dynamic boosts
    const highlightsBoost = (highlights / 100) * 0.2;
    const shadowsBoost = (shadows / 100) * 0.2;
    
    // Combine filters for a more professional look
    return `
      brightness(${expValue + highlightsBoost + (shadowsBoost * 0.5)})
      contrast(${conValue + (highlights / 500)})
      saturate(${satValue + (vibrance / 200)})
      ${clarity !== 0 ? `contrast(${1 + (clarity / 100)}) brightness(${1 - (clarity / 400)})` : ''}
    `.trim();
  };

  const getOverlayStyle = (adj: Adjustments): React.CSSProperties[] => {
    const { temperature, tint } = adj;
    if ((temperature === 0 && tint === 0) || showOriginal) return [];
    
    const layers: React.CSSProperties[] = [];

    // Temperature Layer
    if (temperature !== 0) {
      const color = temperature > 0 
        ? `rgba(255, 120, 0, ${Math.abs(temperature) / 250})` // Stronger Warm Amber
        : `rgba(0, 80, 255, ${Math.abs(temperature) / 250})`; // Stronger Cool Blue
      layers.push({
        position: 'absolute',
        inset: 0,
        backgroundColor: color,
        mixBlendMode: 'overlay',
        pointerEvents: 'none',
        zIndex: 10,
        borderRadius: 'inherit'
      });
    }

    // Tint Layer
    if (tint !== 0) {
      const color = tint > 0 
        ? `rgba(255, 0, 200, ${Math.abs(tint) / 300})` // Stronger Magenta
        : `rgba(0, 255, 80, ${Math.abs(tint) / 300})`; // Stronger Green
      layers.push({
        position: 'absolute',
        inset: 0,
        backgroundColor: color,
        mixBlendMode: 'color',
        pointerEvents: 'none',
        zIndex: 11,
        borderRadius: 'inherit'
      });
    }
    
    return layers;
  };

  return (
    <div className="flex flex-col h-screen w-full bg-[#0a0a0a] overflow-hidden select-none font-sans" id="app-container">
      {/* Top Toolbar */}
      <header className="h-16 lg:h-20 flex items-center justify-between px-4 lg:px-10 border-b border-[#222]/50 bg-[#0a0a0a] z-50 shrink-0">
        <div className="flex flex-col shrink-0">
          <h1 className="font-display text-lg lg:text-[26px] font-bold tracking-[-0.02em] text-white leading-none">DarkRoom</h1>
          <span className="font-brand text-[6px] lg:text-[8px] uppercase tracking-[0.5em] lg:tracking-[0.8em] text-transparent bg-clip-text bg-linear-to-r from-red-500 to-orange-400 mt-1 lg:mt-1.5 font-light opacity-90">STUDIO</span>
        </div>

        <div className="flex items-center gap-1.5 lg:gap-4 scale-[0.7] sm:scale-90 lg:scale-100 origin-right min-w-0">
           <button 
            onMouseDown={() => setShowOriginal(true)}
            onMouseUp={() => setShowOriginal(false)}
            onMouseLeave={() => setShowOriginal(false)}
            onTouchStart={() => setShowOriginal(true)}
            onTouchEnd={() => setShowOriginal(false)}
            className={`flex items-center gap-2 px-3 lg:px-4 py-2 rounded-lg text-[10px] uppercase tracking-widest font-bold transition-all border ${
              showOriginal 
                ? 'bg-[#007aff] text-white border-[#007aff] shadow-lg shadow-[#007aff]/30' 
                : 'text-gray-400 border-[#333] hover:border-[#007aff] hover:text-[#007aff]'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Compare</span>
          </button>

          <div className="flex items-center bg-[#111] rounded-lg border border-[#222] p-0.5 sm:p-1">
            <button 
              onClick={() => handleZoom(0.8)}
              className="p-1 sm:p-1.5 hover:text-white text-gray-500 transition-colors"
              title="Zoom Out"
            >
              <Minus className="w-3 sm:w-3.5 h-3 sm:h-3.5" />
            </button>
            <span className="text-[9px] sm:text-[10px] font-mono text-gray-400 min-w-[28px] sm:min-w-[36px] text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button 
              onClick={() => handleZoom(1.25)}
              className="p-1 sm:p-1.5 hover:text-white text-gray-500 transition-colors"
              title="Zoom In"
            >
              <Plus className="w-3 sm:w-3.5 h-3 sm:h-3.5" />
            </button>
            <div className="w-[1px] h-3 bg-[#222] mx-0.5 sm:mx-1" />
            <button 
              onClick={resetZoom}
              className="p-1 sm:p-1.5 hover:text-white text-gray-400 transition-colors"
              title="Reset Zoom"
            >
              <Search className="w-3 sm:w-3.5 h-3 sm:h-3.5" />
            </button>
          </div>

          {selectedSessionIds.length > 0 ? (
              <button 
              onClick={handleDownloadSelection}
              className="flex items-center gap-2 px-2 sm:px-3 lg:px-4 py-2 rounded-lg text-[9px] lg:text-[10px] uppercase tracking-widest font-bold bg-linear-to-r from-red-600 to-orange-500 text-white hover:from-red-500 hover:to-orange-400 transition-all shadow-lg shadow-red-500/20 animate-pulse shrink-0"
            >
              <Download className="w-3 h-3" /> <span>Export ({selectedSessionIds.length})</span>
            </button>
          ) : sessions.length > 1 && (
             <button 
              onClick={handleDownloadAll}
              className="flex items-center gap-2 px-2 sm:px-3 lg:px-4 py-2 rounded-lg text-[9px] lg:text-[10px] uppercase tracking-widest font-bold bg-[#333] text-white hover:bg-[#444] transition-colors shrink-0"
            >
              <Download className="w-3 h-3" /> <span className="hidden sm:inline">All</span>
            </button>
          )}
          <button 
            onClick={aiAutoEdit}
            disabled
            className="flex items-center gap-2 px-2 sm:px-3 lg:px-5 py-2 lg:py-2.5 rounded-lg text-[9px] lg:text-[10px] uppercase tracking-widest font-bold transition-all border shrink-0 bg-[#1a1a1a] text-gray-500 border-[#222] cursor-not-allowed"
            title="Coming Soon"
          >
            <Sun className="w-3 h-3" /> <span className="hidden sm:inline">Coming Soon</span>
          </button>
          <div className="hidden lg:block w-[1px] h-6 bg-[#222]" />
          <button 
            onClick={handleDownload}
            disabled={!currentSession}
            className="p-2 lg:p-2.5 bg-linear-to-br from-red-600 to-orange-500 text-white rounded-lg hover:from-red-500 hover:to-orange-400 transition-all shadow-lg shadow-red-500/20"
          >
            <Download className="w-4 lg:w-5 h-4 lg:h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0 bg-[#050505] overflow-hidden">
        {/* Left Column: Canvas + Library */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Canvas Area */}
          <div 
            ref={viewportRef}
            className={`flex-1 relative flex items-center justify-center overflow-hidden bg-[#050505] ${zoom > 1 ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : ''}`}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onDragOver={(e) => { e.preventDefault(); setIsHovering(true); }}
            onDragLeave={() => setIsHovering(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsHovering(false);
              const files = Array.from(e.dataTransfer.files) as File[];
              handleFiles(files);
            }}
          >
            {currentSession ? (
              <motion.div 
                key={currentSession.id}
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ 
                  opacity: 1, 
                  scale: zoom,
                  x: pan.x,
                  y: pan.y
                }}
                transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
                className="relative w-full h-full flex items-center justify-center p-4 lg:p-8"
              >
                <div 
                  className="relative transition-transform duration-500 ease-out flex items-center justify-center"
                  style={{ 
                    transform: `rotate(${currentSession.adjustments.rotation}deg)`,
                  }}
                >
                  {activeTab === 'transform' ? (
                    <ReactCrop 
                      crop={crop}
                      onChange={(c) => setCrop(c)}
                      onComplete={(c) => updateCurrentSession({ completedCrop: c })}
                      aspect={currentSession.aspect}
                      className="max-w-[90vw] lg:max-w-full max-h-[60vh] lg:max-h-[calc(100vh-350px)] flex items-center justify-center"
                    >
                      <div className="relative flex items-center justify-center">
                        <img 
                          ref={imgRef}
                          src={currentSession.data} 
                          crossOrigin="anonymous"
                          onLoad={onImageLoad}
                          className="max-w-full max-h-[60vh] lg:max-h-[calc(100vh-350px)] object-contain block select-none opacity-0"
                        />
                        <canvas 
                          ref={previewCanvasRef}
                          className="absolute inset-x-0 inset-y-0 m-auto w-full h-full object-contain select-none shadow-[0_0_100px_rgba(0,0,0,0.5)]"
                        />
                      </div>
                    </ReactCrop>
                  ) : (
                    <div className="relative flex items-center justify-center">
                      <img 
                        ref={imgRef}
                        src={currentSession.data} 
                        className="max-w-full max-h-[60vh] lg:max-h-[calc(100vh-350px)] object-contain block select-none opacity-0"
                      />
                      <canvas 
                        ref={previewCanvasRef}
                        className="absolute inset-x-0 inset-y-0 m-auto w-full h-full object-contain select-none shadow-[0_0_100px_rgba(0,0,0,0.5)]"
                      />
                      {!showOriginal && currentSession.adjustments.vignette > 0 && (
                        <div 
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            boxShadow: `inset 0 0 ${currentSession.adjustments.vignette * 3}px rgba(0,0,0,${currentSession.adjustments.vignette / 100})`,
                          }}
                        />
                      )}
                    </div>
                  )}
                </div>
              </motion.div>
            ) : (
              <div className="text-gray-600 uppercase tracking-widest text-[10px] font-mono opacity-30">No image selected</div>
            )}
          </div>

          {/* Library Bar (Gallery) */}
          <aside className="w-full h-24 lg:h-44 border-t border-[#222]/50 bg-[#0a0a0a] flex items-center px-4 lg:px-10 gap-6 custom-scrollbar overflow-x-auto shrink-0 z-50">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-12 h-12 lg:w-24 lg:h-32 rounded-xl border border-dashed border-gray-700 hover:border-red-500 flex items-center justify-center transition-all group bg-[#111] shrink-0"
                title="Add Images"
              >
                <Plus className="w-6 h-6 text-gray-500 group-hover:text-red-500 group-hover:scale-110 transition-transform" />
              </button>
              
              {selectedSessionIds.length > 0 && (
                <div className="flex flex-col gap-0.5 min-w-max">
                   <button 
                    onClick={clearSelection}
                    className="px-2 py-1 text-[8px] uppercase font-bold text-gray-500 hover:text-white text-left"
                  >
                    Clear
                  </button>
                   <button 
                    onClick={selectAll}
                    className="px-2 py-1 text-[8px] uppercase font-bold text-gray-500 hover:text-white text-left"
                  >
                    Select All
                  </button>
                </div>
              )}
            </div>

            <div className="w-[1px] h-8 lg:h-12 bg-[#222] shrink-0" />
            
            <div className="flex gap-4 items-center h-full">
              {sessions.map((s, idx) => (
                <div key={s.id} className="relative group shrink-0 w-16 h-16 lg:w-28 lg:h-32">
                   <button
                    onClick={() => setCurrentIndex(idx)}
                    className={`w-full h-full rounded-lg overflow-hidden border-2 transition-all block ${
                      currentIndex === idx ? 'border-red-500 scale-105 shadow-xl shadow-red-500/20' : 'border-white/5 opacity-60 hover:opacity-100 hover:border-white/20'
                    }`}
                  >
                    <img src={s.data} className="w-full h-full object-cover" />
                  </button>
                  
                  <button 
                    onClick={(e) => handleToggleSelect(s.id, e)}
                    className={`absolute -top-1 -right-1 w-5 h-5 rounded-md border shadow-lg transition-all flex items-center justify-center z-10 ${
                      selectedSessionIds.includes(s.id) 
                        ? 'bg-linear-to-br from-red-600 to-orange-500 border-red-500 text-white' 
                        : 'bg-black/80 border-white/20 text-transparent hover:border-white/50'
                    }`}
                  >
                    <Plus className={`w-3.5 h-3.5 ${selectedSessionIds.includes(s.id) ? 'rotate-45' : ''}`} />
                  </button>

                  <button 
                    onClick={(e) => handleDeleteSession(s.id, e)}
                    className="absolute -bottom-1 -right-1 w-6 h-6 rounded-md bg-black/80 border border-white/10 text-red-500/60 hover:text-red-500 hover:bg-black transition-all flex items-center justify-center opacity-0 group-hover:opacity-100 z-10 shadow-lg"
                    title="Delete Image"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            {sessions.length > 0 && (
               <button 
               onClick={() => {
                 if(confirm("Discard entire library?")) {
                   setSessions([]);
                   setCurrentIndex(0);
                   setSelectedSessionIds([]);
                 }
               }}
               className="ml-auto p-3 text-red-500/40 hover:text-red-500 transition-colors shrink-0"
               title="Discard All"
             >
               <Trash2 className="w-5 h-5" />
             </button>
            )}
          </aside>
        </div>

        {/* Right Sidebar: Adjustments (Desktop) */}
        <aside className="hidden lg:flex w-full lg:w-80 h-64 lg:h-full border-t lg:border-t-0 lg:border-l border-[#222] flex-col bg-[#0a0a0a] z-40 shrink-0">
        <div className="h-10 lg:h-12 flex border-b border-[#222] sticky top-0 bg-[#0a0a0a] z-50">
          <button 
            onClick={() => setActiveTab('adjust')}
            className={`flex-1 flex items-center justify-center gap-2 lg:gap-3 text-[9px] lg:text-[11px] uppercase tracking-[0.1em] lg:tracking-[0.2em] font-bold transition-all ${activeTab === 'adjust' ? 'text-white bg-[#111]' : 'text-gray-500 hover:text-gray-300'}`}
          >
            <Sliders className={`w-3.5 h-3.5 lg:w-4 lg:h-4 ${activeTab === 'adjust' ? 'text-red-500' : ''}`} /> Edit
          </button>
          <button 
            onClick={() => setActiveTab('transform')}
            className={`flex-1 flex items-center justify-center gap-2 lg:gap-3 text-[9px] lg:text-[11px] uppercase tracking-[0.1em] lg:tracking-[0.2em] font-bold transition-all ${activeTab === 'transform' ? 'text-white bg-[#111]' : 'text-gray-500 hover:text-gray-300'}`}
          >
            <CropIcon className={`w-3.5 h-3.5 lg:w-4 lg:h-4 ${activeTab === 'transform' ? 'text-red-500' : ''}`} /> Transform
          </button>
        </div>

        <div className="h-12 flex items-center justify-between px-6 border-b border-[#222]">
          <span className="text-[9px] uppercase tracking-[0.4em] text-gray-600 font-bold">
            {activeTab === 'adjust' ? 'Primary' : 'Geometry'}
          </span>
          <button 
            onClick={handleResetAll}
            className="p-1 hover:bg-[#1a1a1a] rounded transition-colors group"
          >
            <RotateCcw className="w-3 h-3 text-gray-700 group-hover:text-red-500 transition-colors" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar space-y-2">
          {currentSession ? (
            activeTab === 'adjust' ? (
              <>
                {/* Tone */}
              <div className="mb-8">
                <h3 className="text-[10px] uppercase tracking-[0.4em] font-black text-gray-700 mb-6 flex items-center gap-2">
                  <div className="w-1 h-1 bg-red-600 rounded-full" /> Exposure
                </h3>
                <Slider 
                  id="exposure" label="Exposure" value={currentSession.adjustments.exposure} min={0} max={200} defaultValue={100}
                  onChange={(v) => updateCurrentAdjustment('exposure', v)} onReset={() => updateCurrentAdjustment('exposure', 100)} unit="%"
                />
                <Slider 
                  id="contrast" label="Contrast" value={currentSession.adjustments.contrast} min={0} max={200} defaultValue={100}
                  onChange={(v) => updateCurrentAdjustment('contrast', v)} onReset={() => updateCurrentAdjustment('contrast', 100)} unit="%"
                />
                <Slider 
                   id="highlights" label="Highlights" value={currentSession.adjustments.highlights} min={-100} max={100} defaultValue={0}
                   onChange={(v) => updateCurrentAdjustment('highlights', v)} onReset={() => updateCurrentAdjustment('highlights', 0)}
                />
                <Slider 
                   id="shadows" label="Shadows" value={currentSession.adjustments.shadows} min={-100} max={100} defaultValue={0}
                   onChange={(v) => updateCurrentAdjustment('shadows', v)} onReset={() => updateCurrentAdjustment('shadows', 0)}
                />
              </div>

              {/* Color */}
              <div className="mb-8">
                <h3 className="text-[10px] uppercase tracking-[0.4em] font-black text-gray-700 mb-6 flex items-center gap-2">
                  <div className="w-1 h-1 bg-red-600 rounded-full" /> Color
                </h3>
                <Slider 
                  id="temp" label="Temp" value={currentSession.adjustments.temperature} min={-100} max={100} defaultValue={0}
                  onChange={(v) => updateCurrentAdjustment('temperature', v)} onReset={() => updateCurrentAdjustment('temperature', 0)}
                />
                <Slider 
                  id="tint" label="Tint" value={currentSession.adjustments.tint} min={-100} max={100} defaultValue={0}
                  onChange={(v) => updateCurrentAdjustment('tint', v)} onReset={() => updateCurrentAdjustment('tint', 0)}
                />
                <Slider 
                  id="vibrance" label="Vibrance" value={currentSession.adjustments.vibrance} min={-100} max={100} defaultValue={0}
                  onChange={(v) => updateCurrentAdjustment('vibrance', v)} onReset={() => updateCurrentAdjustment('vibrance', 0)}
                />
                <Slider 
                  id="sat" label="Saturation" value={currentSession.adjustments.saturation} min={0} max={200} defaultValue={100}
                  onChange={(v) => updateCurrentAdjustment('saturation', v)} onReset={() => updateCurrentAdjustment('saturation', 100)} unit="%"
                />
              </div>

              {/* Detail */}
              <div className="mb-8">
                <h3 className="text-[10px] uppercase tracking-[0.4em] font-black text-gray-700 mb-6 flex items-center gap-2">
                  <div className="w-1 h-1 bg-red-600 rounded-full" /> Detail
                </h3>
                <Slider 
                  id="clarity" label="Clarity" value={currentSession.adjustments.clarity} min={-20} max={20} defaultValue={0}
                  onChange={(v) => updateCurrentAdjustment('clarity', v)} onReset={() => updateCurrentAdjustment('clarity', 0)}
                />
                <Slider 
                  id="vignette" label="Vignette" value={currentSession.adjustments.vignette} min={0} max={100} defaultValue={0}
                  onChange={(v) => updateCurrentAdjustment('vignette', v)} onReset={() => updateCurrentAdjustment('vignette', 0)}
                />
                <Slider 
                  id="sharpening" label="Sharpening" value={currentSession.adjustments.sharpening} min={0} max={100} defaultValue={0}
                  onChange={(v) => updateCurrentAdjustment('sharpening', v)} onReset={() => updateCurrentAdjustment('sharpening', 0)}
                />
              </div>

              {/* HSL */}
              <div className="mb-8">
                <h3 className="text-[10px] uppercase tracking-[0.4em] font-black text-gray-700 mb-6 flex items-center gap-2">
                  <div className="w-1 h-1 bg-red-600 rounded-full" /> HSL Adjustments
                </h3>
                
                <div className="space-y-6">
                  {/* Red */}
                  <div className="p-3 bg-[#111] rounded-lg space-y-2">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-red-500 rounded-full" />
                      <span className="text-[8px] uppercase tracking-widest text-red-500 font-bold">Reds</span>
                    </div>
                    <Slider small id="hueRed" label="Hue" value={currentSession.adjustments.hueRed} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('hueRed', v)} onReset={() => updateCurrentAdjustment('hueRed', 0)} />
                    <Slider small id="satRed" label="Sat" value={currentSession.adjustments.satRed} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('satRed', v)} onReset={() => updateCurrentAdjustment('satRed', 0)} />
                    <Slider small id="lumRed" label="Lum" value={currentSession.adjustments.lumRed} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('lumRed', v)} onReset={() => updateCurrentAdjustment('lumRed', 0)} />
                  </div>

                  {/* Orange */}
                  <div className="p-3 bg-[#111] rounded-lg space-y-2">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-orange-500 rounded-full" />
                      <span className="text-[8px] uppercase tracking-widest text-orange-500 font-bold">Oranges</span>
                    </div>
                    <Slider small id="hueOrange" label="Hue" value={currentSession.adjustments.hueOrange} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('hueOrange', v)} onReset={() => updateCurrentAdjustment('hueOrange', 0)} />
                    <Slider small id="satOrange" label="Sat" value={currentSession.adjustments.satOrange} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('satOrange', v)} onReset={() => updateCurrentAdjustment('satOrange', 0)} />
                    <Slider small id="lumOrange" label="Lum" value={currentSession.adjustments.lumOrange} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('lumOrange', v)} onReset={() => updateCurrentAdjustment('lumOrange', 0)} />
                  </div>

                  {/* Yellow */}
                  <div className="p-3 bg-[#111] rounded-lg space-y-2">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-yellow-500 rounded-full" />
                      <span className="text-[8px] uppercase tracking-widest text-yellow-500 font-bold">Yellows</span>
                    </div>
                    <Slider small id="hueYellow" label="Hue" value={currentSession.adjustments.hueYellow} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('hueYellow', v)} onReset={() => updateCurrentAdjustment('hueYellow', 0)} />
                    <Slider small id="satYellow" label="Sat" value={currentSession.adjustments.satYellow} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('satYellow', v)} onReset={() => updateCurrentAdjustment('satYellow', 0)} />
                    <Slider small id="lumYellow" label="Lum" value={currentSession.adjustments.lumYellow} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('lumYellow', v)} onReset={() => updateCurrentAdjustment('lumYellow', 0)} />
                  </div>

                  {/* Green */}
                  <div className="p-3 bg-[#111] rounded-lg space-y-2">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-green-500 rounded-full" />
                      <span className="text-[8px] uppercase tracking-widest text-green-500 font-bold">Greens</span>
                    </div>
                    <Slider small id="hueGreen" label="Hue" value={currentSession.adjustments.hueGreen} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('hueGreen', v)} onReset={() => updateCurrentAdjustment('hueGreen', 0)} />
                    <Slider small id="satGreen" label="Sat" value={currentSession.adjustments.satGreen} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('satGreen', v)} onReset={() => updateCurrentAdjustment('satGreen', 0)} />
                    <Slider small id="lumGreen" label="Lum" value={currentSession.adjustments.lumGreen} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('lumGreen', v)} onReset={() => updateCurrentAdjustment('lumGreen', 0)} />
                  </div>

                  {/* Aqua */}
                  <div className="p-3 bg-[#111] rounded-lg space-y-2">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-cyan-500 rounded-full" />
                      <span className="text-[8px] uppercase tracking-widest text-cyan-500 font-bold">Aquas</span>
                    </div>
                    <Slider small id="hueAqua" label="Hue" value={currentSession.adjustments.hueAqua} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('hueAqua', v)} onReset={() => updateCurrentAdjustment('hueAqua', 0)} />
                    <Slider small id="satAqua" label="Sat" value={currentSession.adjustments.satAqua} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('satAqua', v)} onReset={() => updateCurrentAdjustment('satAqua', 0)} />
                    <Slider small id="lumAqua" label="Lum" value={currentSession.adjustments.lumAqua} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('lumAqua', v)} onReset={() => updateCurrentAdjustment('lumAqua', 0)} />
                  </div>

                  {/* Blue */}
                  <div className="p-3 bg-[#111] rounded-lg space-y-2">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full" />
                      <span className="text-[8px] uppercase tracking-widest text-blue-500 font-bold">Blues</span>
                    </div>
                    <Slider small id="hueBlue" label="Hue" value={currentSession.adjustments.hueBlue} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('hueBlue', v)} onReset={() => updateCurrentAdjustment('hueBlue', 0)} />
                    <Slider small id="satBlue" label="Sat" value={currentSession.adjustments.satBlue} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('satBlue', v)} onReset={() => updateCurrentAdjustment('satBlue', 0)} />
                    <Slider small id="lumBlue" label="Lum" value={currentSession.adjustments.lumBlue} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('lumBlue', v)} onReset={() => updateCurrentAdjustment('lumBlue', 0)} />
                  </div>

                  {/* Purple */}
                  <div className="p-3 bg-[#111] rounded-lg space-y-2">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-purple-500 rounded-full" />
                      <span className="text-[8px] uppercase tracking-widest text-purple-500 font-bold">Purples</span>
                    </div>
                    <Slider small id="huePurple" label="Hue" value={currentSession.adjustments.huePurple} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('huePurple', v)} onReset={() => updateCurrentAdjustment('huePurple', 0)} />
                    <Slider small id="satPurple" label="Sat" value={currentSession.adjustments.satPurple} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('satPurple', v)} onReset={() => updateCurrentAdjustment('satPurple', 0)} />
                    <Slider small id="lumPurple" label="Lum" value={currentSession.adjustments.lumPurple} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('lumPurple', v)} onReset={() => updateCurrentAdjustment('lumPurple', 0)} />
                  </div>

                  {/* Magenta */}
                  <div className="p-3 bg-[#111] rounded-lg space-y-2">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-pink-500 rounded-full" />
                      <span className="text-[8px] uppercase tracking-widest text-pink-500 font-bold">Magentas</span>
                    </div>
                    <Slider small id="hueMagenta" label="Hue" value={currentSession.adjustments.hueMagenta} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('hueMagenta', v)} onReset={() => updateCurrentAdjustment('hueMagenta', 0)} />
                    <Slider small id="satMagenta" label="Sat" value={currentSession.adjustments.satMagenta} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('satMagenta', v)} onReset={() => updateCurrentAdjustment('satMagenta', 0)} />
                    <Slider small id="lumMagenta" label="Lum" value={currentSession.adjustments.lumMagenta} min={-100} max={100} defaultValue={0}
                      onChange={(v) => updateCurrentAdjustment('lumMagenta', v)} onReset={() => updateCurrentAdjustment('lumMagenta', 0)} />
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-8">
              <div>
                <h3 className="text-[10px] uppercase tracking-[0.4em] font-black text-gray-700 mb-6 flex items-center gap-2">
                  <div className="w-1 h-1 bg-red-600 rounded-full" /> Orientation
                </h3>
                <Slider 
                  id="rot" label="Angle" value={currentSession.adjustments.rotation} min={-180} max={180} defaultValue={0}
                  onChange={(v) => updateCurrentAdjustment('rotation', v)} onReset={() => updateCurrentAdjustment('rotation', 0)} unit="°"
                />
                <div className="flex gap-2">
                  <button onClick={() => updateCurrentAdjustment('rotation', (currentSession.adjustments.rotation - 90) % 360)} className="flex-1 py-3 bg-[#111] hover:bg-[#1a1a1a] border border-[#222] rounded-lg text-[10px] uppercase tracking-widest font-black text-gray-500 hover:text-white transition-all">-90°</button>
                  <button onClick={() => updateCurrentAdjustment('rotation', (currentSession.adjustments.rotation + 90) % 360)} className="flex-1 py-3 bg-[#111] hover:bg-[#1a1a1a] border border-[#222] rounded-lg text-[10px] uppercase tracking-widest font-black text-gray-500 hover:text-white transition-all">+90°</button>
                </div>
              </div>

              <div>
                <h3 className="text-[10px] uppercase tracking-[0.4em] font-black text-gray-700 mb-6 flex items-center gap-2">
                  <div className="w-1 h-1 bg-red-600 rounded-full" /> Aspect
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {[{ label: 'Original', value: undefined }, { label: 'Square', value: 1 }, { label: '4:5', value: 4/5 }, { label: '16:9', value: 16/9 }].map((ratio) => (
                    <button key={ratio.label} onClick={() => handleAspectChange(ratio.value)} className={`py-3 rounded-lg text-[9px] uppercase tracking-widest font-black transition-all ${currentSession.aspect === ratio.value ? 'bg-linear-to-br from-red-600 to-orange-500 text-white shadow-lg shadow-red-500/20' : 'bg-[#111] text-gray-600 hover:text-gray-300'}`}>{ratio.label}</button>
                  ))}
                </div>
              </div>
            </div>
          )
        ) : (
          <div className="flex flex-col items-center justify-center h-full gap-4 opacity-20">
            <ImageIcon className="w-12 h-12" />
            <p className="text-[10px] uppercase tracking-widest text-center px-10">Upload or drop images to begin editing</p>
          </div>
        )}
      </div>
      </aside>
    </div>

    {/* Mobile Action Bar */}
    <div className="lg:hidden fixed inset-x-4 bottom-4 z-50 flex items-center gap-3">
      <button
        onClick={() => setMobilePanelOpen(true)}
        className="flex-1 rounded-2xl bg-red-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-red-500/25"
      >
        Edit
      </button>
      <button
        onClick={() => setMobilePanelOpen(true)}
        className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111] text-white/80 hover:text-white transition"
      >
        <Sliders className="w-5 h-5" />
      </button>
    </div>

    <AnimatePresence>
      {mobilePanelOpen && (
        <motion.div
          key="mobile-panel"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 lg:hidden"
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setMobilePanelOpen(false)} />
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 24, stiffness: 260 }}
            className="absolute inset-x-0 bottom-0 max-h-[85%] rounded-t-3xl bg-[#0b0b0b] border-t border-[#222] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 pt-4 pb-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.35em] text-gray-500">Mobile edit</p>
                <h2 className="text-sm font-bold text-white">Quick controls</h2>
              </div>
              <button
                type="button"
                onClick={() => setMobilePanelOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-2xl bg-[#111] text-gray-300 hover:text-white transition"
              >
                <span className="text-xl">×</span>
              </button>
            </div>

            <div className="flex gap-2 px-5 mb-4">
              <button
                onClick={() => setActiveTab('adjust')}
                className={`flex-1 rounded-2xl py-3 text-[10px] uppercase tracking-[0.25em] font-bold transition ${activeTab === 'adjust' ? 'bg-red-600 text-white' : 'bg-[#111] text-gray-400 hover:text-white'}`}
              >
                Edit
              </button>
              <button
                onClick={() => setActiveTab('transform')}
                className={`flex-1 rounded-2xl py-3 text-[10px] uppercase tracking-[0.25em] font-bold transition ${activeTab === 'transform' ? 'bg-red-600 text-white' : 'bg-[#111] text-gray-400 hover:text-white'}`}
              >
                Transform
              </button>
            </div>

            <div className="overflow-y-auto space-y-4 px-5 pb-6" style={{ maxHeight: 'calc(85vh - 160px)' }}>
              {currentSession ? (
                activeTab === 'adjust' ? (
                  <>
                    <div className="space-y-4">
                      <Slider id="exposure-mobile" label="Exposure" value={currentSession.adjustments.exposure} min={0} max={200} defaultValue={100}
                        onChange={(v) => updateCurrentAdjustment('exposure', v)} onReset={() => updateCurrentAdjustment('exposure', 100)} unit="%" />
                      <Slider id="contrast-mobile" label="Contrast" value={currentSession.adjustments.contrast} min={0} max={200} defaultValue={100}
                        onChange={(v) => updateCurrentAdjustment('contrast', v)} onReset={() => updateCurrentAdjustment('contrast', 100)} unit="%" />
                      <Slider id="temp-mobile" label="Temp" value={currentSession.adjustments.temperature} min={-100} max={100} defaultValue={0}
                        onChange={(v) => updateCurrentAdjustment('temperature', v)} onReset={() => updateCurrentAdjustment('temperature', 0)} />
                      <Slider id="tint-mobile" label="Tint" value={currentSession.adjustments.tint} min={-100} max={100} defaultValue={0}
                        onChange={(v) => updateCurrentAdjustment('tint', v)} onReset={() => updateCurrentAdjustment('tint', 0)} />
                      <Slider id="sat-mobile" label="Saturation" value={currentSession.adjustments.saturation} min={0} max={200} defaultValue={100}
                        onChange={(v) => updateCurrentAdjustment('saturation', v)} onReset={() => updateCurrentAdjustment('saturation', 100)} unit="%" />
                    </div>
                    <div className="flex gap-3 pt-3">
                      <button onClick={handleResetAll} className="flex-1 rounded-2xl bg-[#111] py-3 text-[10px] uppercase tracking-[0.25em] font-semibold text-gray-300 hover:text-white">Reset</button>
                      <button onClick={() => setMobilePanelOpen(false)} className="flex-1 rounded-2xl bg-red-600 py-3 text-[10px] uppercase tracking-[0.25em] font-semibold text-white">Done</button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="space-y-4">
                      <Slider id="rotation-mobile" label="Rotation" value={currentSession.adjustments.rotation} min={-180} max={180} defaultValue={0} unit="°"
                        onChange={(v) => updateCurrentAdjustment('rotation', v)} onReset={() => updateCurrentAdjustment('rotation', 0)} />
                      <div className="grid grid-cols-2 gap-2">
                        {[{ label: 'Original', value: undefined }, { label: 'Square', value: 1 }, { label: '4:5', value: 4/5 }, { label: '16:9', value: 16/9 }].map((ratio) => (
                          <button
                            key={ratio.label}
                            onClick={() => handleAspectChange(ratio.value)}
                            className={`rounded-2xl px-3 py-3 text-[10px] uppercase tracking-[0.25em] font-semibold transition ${currentSession.aspect === ratio.value ? 'bg-red-600 text-white' : 'bg-[#111] text-gray-300 hover:text-white'}`}
                          >
                            {ratio.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex gap-3 pt-3">
                      <button onClick={handleResetAll} className="flex-1 rounded-2xl bg-[#111] py-3 text-[10px] uppercase tracking-[0.25em] font-semibold text-gray-300 hover:text-white">Reset</button>
                      <button onClick={() => setMobilePanelOpen(false)} className="flex-1 rounded-2xl bg-red-600 py-3 text-[10px] uppercase tracking-[0.25em] font-semibold text-white">Done</button>
                    </div>
                  </>
                )
              ) : (
                <div className="rounded-3xl border border-white/5 bg-[#111] p-5 text-center text-sm text-gray-400">
                  Upload a photo to begin editing.
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>

    {/* Footer */}
      <footer className="h-10 shrink-0 flex items-center justify-between px-10 border-t border-[#222]/30 bg-[#0a0a0a] z-50">
        <span className="text-[8px] text-gray-700 uppercase tracking-[0.3em] font-medium">© 2026 NAGAVISION LTD</span>
        <span className="text-[9px] text-gray-500 uppercase tracking-[0.2em] font-light">In Partnership with <a href="https://ellipsiscapital.co.uk/founders-launchpad" target="_blank" rel="noopener noreferrer" className="font-semibold text-gray-400 hover:text-red-500 transition-colors">Ellipsis Capital LTD</a></span>
        <span className="text-[8px] text-gray-700 uppercase tracking-[0.3em] font-medium">PRECISION COLOR GRADING</span>
      </footer>

      {/* Hidden File Input */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleImageUpload} 
        accept="image/*" 
        multiple
        className="hidden" 
      />
    </div>
  );
}

