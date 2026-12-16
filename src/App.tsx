import React, { useState, useEffect, useCallback, useMemo, startTransition, FormEvent } from 'react';
import { User } from 'firebase/auth';
import JSZip from 'jszip';
import {
  initAuth,
  googleSignIn,
  logoutUser,
  getAccessToken,
  setCachedToken,
  fetchUserSpreadsheets,
  fetchSpreadsheetMetadata,
  fetchWorksheetValues,
  updateCellInSpreadsheet,
  appendRowToSpreadsheet,
  createWorksheet,
  createNewSpreadsheet,
  firebaseConfig,
  loginWithDirectAccessToken,
} from './lib/firebase';
import { SpreadsheetFile, Worksheet, ActivityLog, HubItem } from './types';
import { mockSpreadsheets } from './data/mockSpreadsheets';
import { ORIGINAL_ARTICLES } from './data/articles';
import { TradingCalculator } from './components/TradingCalculator';
import { ArticlesSection } from './components/ArticlesSection';
import { LegalPagesView, LegalPageKey } from './components/LegalPagesView';
import { DomainSearchBox, HOSTING_STORE_URL } from './components/DomainSearchBox';
import { HostingDomainPage } from './components/HostingDomainPage';
import { ToastContainer, ToastMessage } from './components/ToastContainer';
import {
  APPS_SCRIPT_URL,
  getActiveAppsScriptUrl,
  saveAppsScriptUrl,
  postToAppsScriptWebhook,
  formatThaiTimestamp,
  APPS_SCRIPT_WEBHOOK_TEMPLATE,
} from './lib/appsScriptWebhook';
import {
  FileSpreadsheet,
  Search,
  Globe,
  Settings,
  HelpCircle,
  Clock,
  ExternalLink,
  Download,
  Eye,
  Star,
  Plus,
  Heart,
  AlertCircle,
  Database,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  LogOut,
  RefreshCw,
  Copy,
  FolderLock,
  Lock,
  Unlock,
  Coffee,
  Coins,
  Flame,
  ShieldCheck,
  Upload,
  // Custom unique icons for Software categories
  Layout,
  Monitor,
  Laptop,
  Smartphone,
  Headphones,
  BookOpen,
  Tv,
  Music,
  Gamepad2,
  Layers,
  Type,
  Home,
  GraduationCap,
  Book,
  Palette,
  Code2,
  Package,
  Trophy,
  // Forex EA Subcategories
  Bot,
  Cpu,
  TrendingUp,
  BarChart3,
  Activity,
  Terminal,
  Settings2,
  Play,
  Video,
  Maximize2,
  Minimize2,
  // Movies Subcategories
  Film,
  Clapperboard,
  Sparkles,
  Popcorn,
  Tv2,
  Compass,
  Award,
  Send,
  Wrench,
  Link2,
  Check,
  Server,
  Menu,
  X
} from 'lucide-react';


// Helper to find column index loosely matching options list with exact priority to avoid substring conflicts
const findHeaderIndex = (headers: string[], options: string[]): number => {
  const lowerHeaders = headers.map((h) => (h ? h.toLowerCase().trim() : ''));
  const lowerOptions = options.map((opt) => (opt ? opt.toLowerCase().trim() : ''));

  // 1. Try exact match first (highly accurate, avoids conflicts like "รายละเอียด" matching "รายละเอียดเจาะลึก")
  const exactIdx = lowerHeaders.findIndex((h) => h && lowerOptions.includes(h));
  if (exactIdx !== -1) return exactIdx;

  // 2. Try clean exact match (ignoring spaces, underscores, dashes)
  const cleanStr = (s: string) => s.replace(/[-_\s]/g, '');
  const cleanHeaders = lowerHeaders.map(cleanStr);
  const cleanOptions = lowerOptions.map(cleanStr);
  const cleanExactIdx = cleanHeaders.findIndex((h) => h && cleanOptions.includes(h));
  if (cleanExactIdx !== -1) return cleanExactIdx;

  // 3. Fallback to loose match (header includes option, or option includes header with safe length)
  return lowerHeaders.findIndex((h) => 
    h && lowerOptions.some((opt) => h.includes(opt) || (opt.includes(h) && h.length >= 4))
  );
};

// Help extract raw URL from spreadsheet formulas like =IMAGE("url") or =HYPERLINK("url", "label")
const extractUrlFromFormula = (cellVal: string): string => {
  if (!cellVal) return '';
  const trimmed = cellVal.trim();
  if (trimmed.startsWith('=')) {
    // Look for double or single quotes containing a web url
    const match = trimmed.match(/["'](https?:\/\/[^"']+)["']/i);
    if (match && match[1]) {
      return match[1].trim();
    }
  }
  return trimmed;
};

// Help extract Google Drive file ID from various URL formats
const getGoogleDriveId = (url: string): string | null => {
  if (!url) return null;
  const cleanedUrl = extractUrlFromFormula(url);
  let trimmed = cleanedUrl.trim();
  
  // Decode URL in case it's nested or passed through a proxy like wsrv.nl
  try {
    if (trimmed.includes('%')) {
      trimmed = decodeURIComponent(trimmed);
    }
  } catch (e) {
    // Ignore decode error
  }

  // If it's a raw file ID (usually between 20 and 80 characters, alphanumeric, underscores/dashes)
  if (/^[a-zA-Z0-9_-]{20,80}$/.test(trimmed)) {
    return trimmed;
  }
  if (
    trimmed.includes('drive.google.com') || 
    trimmed.includes('docs.google.com') || 
    trimmed.includes('googleusercontent.com') || 
    trimmed.includes('/api/drive-image') ||
    trimmed.includes('wsrv.nl') ||
    trimmed.includes('weserv.nl')
  ) {
    const matches = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]{20,80})/i) ||
                    trimmed.match(/\/d\/([a-zA-Z0-9_-]{20,80})/i) ||
                    trimmed.match(/[?&]id=([a-zA-Z0-9_-]{20,80})/i) ||
                    trimmed.match(/id(?:=|%3D)([a-zA-Z0-9_-]{20,80})/i) ||
                    trimmed.match(/\/open\?id=([a-zA-Z0-9_-]{20,80})/i) ||
                    trimmed.match(/\/uc\?id=([a-zA-Z0-9_-]{20,80})/i) ||
                    trimmed.match(/\/thumbnail\?id=([a-zA-Z0-9_-]{20,80})/i);
    if (matches && matches[1]) {
      return matches[1];
    }
  }
  return null;
};

// Help convert Google Drive screenshot / file view URLs into embeddable direct media src links
const convertDriveImageUrl = (url: string): string => {
  if (!url) return '';
  const cleanedUrl = extractUrlFromFormula(url);
  const trimmed = cleanedUrl.trim();
  
  // If the input is actually an HTML image tag (or contains one)
  if (trimmed.includes('<img')) {
    const srcMatch = trimmed.match(/src=["']([^"']+)["']/i);
    if (srcMatch && srcMatch[1]) {
      const srcUrl = srcMatch[1].trim();
      const driveId = getGoogleDriveId(srcUrl);
      if (driveId) {
        return `https://wsrv.nl/?url=${encodeURIComponent(`https://lh3.googleusercontent.com/d/${driveId}=s0`)}`;
      }
      return srcUrl;
    }
  }

  // If it's already clean or contains other non-drive image CDN link
  if (trimmed.startsWith('http') && 
      !trimmed.includes('drive.google.com') && 
      !trimmed.includes('docs.google.com') && 
      !trimmed.includes('googleusercontent.com') && 
      !trimmed.includes('wsrv.nl') && 
      !trimmed.includes('weserv.nl') &&
      !trimmed.includes('/api/drive-image')) {
    return trimmed;
  }

  const driveId = getGoogleDriveId(trimmed);
  if (driveId) {
    // ใช้ wsrv.nl ครอบ lh3.googleusercontent.com เพื่อความปลอดภัยและเสถียรภาพสูงสุด 100% บนทุกโดเมน (ทั้งโดเมนหลักและรอง)
    return `https://wsrv.nl/?url=${encodeURIComponent(`https://lh3.googleusercontent.com/d/${driveId}=s0`)}`;
  }

  return trimmed;
};

// Helper to extract clean URL from any string that might be an iframe, HTML tag, or formula
export const extractCleanUrl = (val: string): string => {
  if (!val) return '';
  let cleaned = extractUrlFromFormula(val).trim();
  
  // If wrapped in HTML entities, decode them completely
  if (cleaned.includes('&lt;') || cleaned.includes('&gt;') || cleaned.includes('&quot;') || cleaned.includes('&#39;') || cleaned.includes('&amp;')) {
    cleaned = cleaned
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#34;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  // 1. If it's an <iframe> tag or contains src=
  if (cleaned.includes('<iframe') || cleaned.includes('src=')) {
    // Match src with double quotes, single quotes, escaped quotes, or unquoted
    const srcMatch = cleaned.match(/src\s*=\s*(?:["'\\]+([^"'\\]+)["'\\]+|([^\s>]+))/i);
    if (srcMatch) {
      const extracted = (srcMatch[1] || srcMatch[2] || '').trim();
      if (extracted && (extracted.startsWith('http://') || extracted.startsWith('https://') || extracted.startsWith('//'))) {
        return extracted.startsWith('//') ? `https:${extracted}` : extracted;
      }
    }
  }

  // 2. If it's an <a> tag
  if (cleaned.includes('<a') && cleaned.includes('href=')) {
    const hrefMatch = cleaned.match(/href\s*=\s*(?:["'\\]+([^"'\\]+)["'\\]+|([^\s>]+))/i);
    if (hrefMatch) {
      const extracted = (hrefMatch[1] || hrefMatch[2] || '').trim();
      if (extracted && (extracted.startsWith('http://') || extracted.startsWith('https://') || extracted.startsWith('//'))) {
        return extracted.startsWith('//') ? `https:${extracted}` : extracted;
      }
    }
  }

  // 3. If it contains a direct absolute URL anywhere inside the string
  if (cleaned.includes('http://') || cleaned.includes('https://')) {
    const urlMatch = cleaned.match(/(https?:\/\/[^\s"'<>]+)/i);
    if (urlMatch && urlMatch[1]) {
      return urlMatch[1].trim();
    }
  }

  // If it's a pure string without tags
  if (!cleaned.includes('<') && !cleaned.includes('>')) {
    return cleaned;
  }

  return '';
};

// Safe external URL opener that guarantees no HTML tag is ever opened as a relative browser path
export const openSafeExternalUrl = (url?: string, fallbackMessage?: string): boolean => {
  if (!url) {
    if (fallbackMessage) alert(fallbackMessage);
    return false;
  }
  const clean = extractCleanUrl(url);
  if (clean && clean !== '#' && (clean.startsWith('http://') || clean.startsWith('https://'))) {
    window.open(clean, '_blank', 'noopener,noreferrer');
    return true;
  }
  if (fallbackMessage) {
    alert(fallbackMessage);
  }
  return false;
};

// Help convert Google Drive downloadable links into automated trigger downloads
const convertDriveDownloadUrl = (url: string): string => {
  if (!url) return '#';
  const cleanUrl = extractCleanUrl(url);
  const trimmed = cleanUrl.trim();

  if (!trimmed || trimmed === '#') return '#';

  // 1. Raw file ID
  if (/^[a-zA-Z0-9_-]{20,80}$/.test(trimmed)) {
    return `https://docs.google.com/uc?export=download&id=${trimmed}`;
  }

  // 2. Google Drive / Docs URLs
  if (trimmed.includes('drive.google.com') || trimmed.includes('docs.google.com')) {
    const matches = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]{20,80})/i) ||
                    trimmed.match(/\/d\/([a-zA-Z0-9_-]{20,80})/i) ||
                    trimmed.match(/[?&]id=([a-zA-Z0-9_-]{20,80})/i) ||
                    trimmed.match(/\/open\?id=([a-zA-Z0-9_-]{20,80})/i) ||
                    trimmed.match(/\/uc\?id=([a-zA-Z0-9_-]{20,80})/i);
                    
    if (matches && matches[1]) {
      return `https://docs.google.com/uc?export=download&id=${matches[1]}`;
    }
  }

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }

  return '#';
};

// Comprehensive detector and builder for Video / Iframe embeds
export interface VideoEmbedData {
  isVideo: boolean;
  videoEmbedUrl: string;
  rawIframe: string;
  isIframeTag: boolean;
}

export const extractVideoEmbedData = (
  rawVal: string,
  category: string = '',
  itemType: string = ''
): VideoEmbedData => {
  if (!rawVal) {
    return { isVideo: false, videoEmbedUrl: '', rawIframe: '', isIframeTag: false };
  }

  let text = rawVal.trim();
  // Unescape common HTML entities if present
  if (text.includes('&lt;') || text.includes('&gt;') || text.includes('&quot;') || text.includes('&#39;') || text.includes('&amp;')) {
    text = text
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#34;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  // 1. Check if the cell contains an explicit <iframe tag
  if (text.includes('<iframe')) {
    const srcMatch = text.match(/src\s*=\s*(?:["'\\]+([^"'\\]+)["'\\]+|([^\s>]+))/i);
    let extractedSrc = srcMatch ? (srcMatch[1] || srcMatch[2] || '').trim() : '';
    if (extractedSrc.startsWith('//')) extractedSrc = `https:${extractedSrc}`;

    return {
      isVideo: true,
      videoEmbedUrl: extractedSrc,
      rawIframe: text,
      isIframeTag: true,
    };
  }

  // 2. Check if the value is a direct streaming URL or embed platform
  const cleanUrl = extractCleanUrl(text);
  if (!cleanUrl || cleanUrl === '#') {
    return { isVideo: false, videoEmbedUrl: '', rawIframe: '', isIframeTag: false };
  }

  const lower = cleanUrl.toLowerCase();
  
  // Real Streaming Video Host Providers (NOT Google Drive images/files)
  const isDedicatedVideoHost =
    lower.includes('playmogo.com') ||
    lower.includes('youtube.com') ||
    lower.includes('youtu.be') ||
    lower.includes('vimeo.com') ||
    lower.includes('dailymotion.com') ||
    lower.includes('streamtape') ||
    lower.includes('doodstream') ||
    lower.includes('dood.') ||
    lower.includes('ok.ru/video') ||
    lower.includes('streamwish') ||
    lower.includes('filemoon') ||
    lower.includes('vidhide') ||
    lower.includes('luluvdo') ||
    lower.includes('fembed') ||
    lower.includes('gounlimited') ||
    lower.includes('.mp4') ||
    lower.includes('.m3u8') ||
    lower.includes('/embed/') ||
    lower.includes('/e/');

  if (isDedicatedVideoHost) {
    let embedUrl = cleanUrl;
    
    // YouTube convert
    if (cleanUrl.includes('youtube.com/watch?v=')) {
      const vid = cleanUrl.match(/v=([a-zA-Z0-9_-]+)/);
      if (vid && vid[1]) embedUrl = `https://www.youtube.com/embed/${vid[1]}?autoplay=1`;
    } else if (cleanUrl.includes('youtu.be/')) {
      const vid = cleanUrl.match(/youtu\.be\/([a-zA-Z0-9_-]+)/);
      if (vid && vid[1]) embedUrl = `https://www.youtube.com/embed/${vid[1]}?autoplay=1`;
    }

    return {
      isVideo: true,
      videoEmbedUrl: embedUrl,
      rawIframe: `<iframe src="${embedUrl}" width="100%" height="100%" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen="true"></iframe>`,
      isIframeTag: false,
    };
  }

  return { isVideo: false, videoEmbedUrl: '', rawIframe: '', isIframeTag: false };
};

// Help handle image error fallback beautifully with multi-layered high-availability proxies
const handleImageError = (e: React.SyntheticEvent<HTMLImageElement, Event>) => {
  const img = e.currentTarget;
  const currentSrc = img.src;
  
  // สร้าง SVG Placeholder แบบ Base64 มั่นใจได้ว่าแสดงผลได้ 100% โดยไม่ติดขัดเรื่อง URL encoding
  const svgString = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400"><rect width="100%" height="100%" fill="#0b101c" stroke="#1f2937" stroke-width="2"/><circle cx="300" cy="180" r="40" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="6,4"/><path d="M280 180 L320 180 M300 160 L300 200" stroke="#f59e0b" stroke-width="2"/><text x="50%" y="270" dominant-baseline="middle" text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="600" fill="#9ca3af">รูปภาพสินค้า / Product Image</text></svg>`;
  const SVG_PLACEHOLDER = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svgString)))}`;

  const attempts = parseInt(img.getAttribute('data-fallback-attempts') || '0', 10);
  if (attempts >= 10) {
    img.src = SVG_PLACEHOLDER;
    return;
  }
  
  img.setAttribute('data-fallback-attempts', String(attempts + 1));
  const driveId = img.getAttribute('data-original-drive-id') || getGoogleDriveId(currentSrc);
  
  if (driveId) {
    // ลิสต์ Proxy สำรองความพร้อมใช้งานสูง (High-Availability CDN Proxies)
    const fallbacks = [
      // ลำดับที่ 1: ใช้ wsrv.nl ครอบ lh3.googleusercontent.com เสถียรและแคชภาพเร็วที่สุดโดยไม่ติด Referer Block บนทุกโดเมน
      `https://wsrv.nl/?url=${encodeURIComponent(`https://lh3.googleusercontent.com/d/${driveId}=s0`)}`,
      // ลำดับที่ 2: WordPress Jetpack/Photon CDN ช่วยแคชรูปภาพผ่านเซิร์ฟเวอร์ความเร็วสูง
      `https://i0.wp.com/lh3.googleusercontent.com/d/${driveId}=s0`,
      // ลำดับที่ 3: ใช้ wsrv.nl ครอบดึง Google Thumbnail ความละเอียดสูง
      `https://wsrv.nl/?url=${encodeURIComponent(`https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`)}`,
      // ลำดับที่ 4: Google User Content d/ (ดึงแบบดิบๆ)
      `https://lh3.googleusercontent.com/d/${driveId}=s0`,
      // ลำดับที่ 5: Google Thumbnail API แท้ ความละเอียดสูง w1200 (ตรงที่สุด ไม่ผ่าน proxy ใดๆ)
      `https://drive.google.com/thumbnail?id=${driveId}&sz=w1200`,
      // ลำดับที่ 6: ใช้ Express backend proxy เผื่อรันอยู่บน Full-Stack Server เติมเต็มความปลอดภัย
      `/api/drive-image?id=${driveId}`,
      // ลำดับที่ 7: SVG Placeholder เพื่อเป็นทางเลือกสุดท้าย
      SVG_PLACEHOLDER
    ];

    // กรองหาตัวถัดไปที่ไม่ซ้ำกับรูปภาพที่เพิ่งเกิด Error (ป้องกัน Infinite retrying URL เดิม)
    const activeFallbacks = fallbacks.filter(f => {
      if (f === currentSrc) return false;
      try {
        const url1 = new URL(f, window.location.href).href;
        const url2 = new URL(currentSrc, window.location.href).href;
        return url1 !== url2;
      } catch (e) {
        return f !== currentSrc;
      }
    });

    const nextSrc = activeFallbacks[attempts % activeFallbacks.length] || SVG_PLACEHOLDER;
    console.log(`[GoogleDriveProxy] Fallback triggered. Attempt: ${attempts + 1}, Next Src: ${nextSrc}`);
    img.src = nextSrc;
  } else {
    img.src = SVG_PLACEHOLDER;
  }
};

// RFC 4180 compliant high-performance CSV parser
function parseCSV(text: string): string[][] {
  const lines: string[][] = [];
  let row: string[] = [];
  let inQuotes = false;
  let currentVal = '';
  
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];
    
    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        currentVal += '"';
        i++; // skip next double quote
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      row.push(currentVal.trim());
      currentVal = '';
    } else if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && nextChar === '\n') {
        i++;
      }
      row.push(currentVal.trim());
      lines.push(row);
      row = [];
      currentVal = '';
    } else {
      currentVal += char;
    }
  }
  
  if (currentVal || row.length > 0) {
    row.push(currentVal.trim());
    lines.push(row);
  }
  
  return lines.filter(r => r.length > 0);
}


// Helper to strip HTML tags for card & hero displays
const getCleanPreviewText = (text?: string): string => {
  if (!text) return '';
  let cleaned = text.trim();
  
  // If it's a full HTML document, try to extract body or safe sections
  if (/<!DOCTYPE|<html>|<head>|<body>/i.test(cleaned)) {
    const bodyMatch = cleaned.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    if (bodyMatch && bodyMatch[1]) {
      cleaned = bodyMatch[1];
    }
    // Strip script and style tags to be completely safe
    cleaned = cleaned.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
    cleaned = cleaned.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
  }
  
  // Replace HTML tags with space
  cleaned = cleaned.replace(/<[^>]*>/g, ' ');
  // Clean entities and multiple spaces
  cleaned = cleaned.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  
  if (cleaned.length > 200) {
    return cleaned.slice(0, 200) + '...';
  }
  return cleaned;
};

// Component to dynamically and safely render plain text, rich HTML snippets, or isolated full HTML reports
interface SafeHtmlContentProps {
  htmlContent?: string;
  className?: string;
}

function SafeHtmlContent({ htmlContent, className = '' }: SafeHtmlContentProps) {
  if (!htmlContent) return null;

  let trimmed = htmlContent.trim();

  // If wrapped in HTML entities, decode them
  let unescaped = trimmed;
  if (unescaped.includes('&lt;') || unescaped.includes('&gt;') || unescaped.includes('&quot;') || unescaped.includes('&#39;')) {
    unescaped = unescaped
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#34;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }

  // 1. Check if contains an iframe or video embed
  const hasIframe = unescaped.includes('<iframe');
  let iframeSrc = '';
  let contentWithoutIframe = unescaped;

  if (hasIframe) {
    const srcMatch = unescaped.match(/src\s*=\s*(?:["'\\]+([^"'\\]+)["'\\]+|([^\s>]+))/i);
    if (srcMatch) {
      iframeSrc = (srcMatch[1] || srcMatch[2] || '').trim();
      if (iframeSrc.startsWith('//')) iframeSrc = `https:${iframeSrc}`;
    }
    // Remove the iframe tag from the remaining text
    contentWithoutIframe = unescaped.replace(/<iframe[\s\S]*?<\/iframe>/gi, '').replace(/<iframe[^>]*\/?>/gi, '').trim();
  }

  const isFullHtml = /<!DOCTYPE|<html>|<head>|<body>/i.test(contentWithoutIframe || unescaped);
  const hasTags = /<[a-z][\s\S]*>/i.test(contentWithoutIframe);

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Video Player if iframe is present */}
      {iframeSrc && (
        <div className="w-full bg-black rounded-2xl overflow-hidden border border-gray-800 shadow-2xl relative my-2">
          {/* Cloudflare notification banner for embedded iframe */}
          <div className="bg-amber-500/10 border-b border-amber-500/20 px-3.5 py-2 flex items-center justify-between text-xs text-amber-300">
            <div className="flex items-center gap-1.5 overflow-hidden">
              <span className="text-sm shrink-0">🛡️</span>
              <p className="text-[11px] font-sans truncate">
                หากตัวเล่นค้างหน้า <b>"Checking your browser"</b> (Cloudflare): ให้กดเปิดแท็บใหม่เพื่อรับชมทันที
              </p>
            </div>
            <button
              onClick={() => openSafeExternalUrl(iframeSrc)}
              className="shrink-0 ml-2 text-[10px] bg-amber-500 hover:bg-amber-600 text-black font-extrabold px-2.5 py-1 rounded cursor-pointer transition-all shadow-sm active:scale-95"
            >
              เปิดเต็มจอ ↗
            </button>
          </div>

          <div className="aspect-video w-full bg-black">
            <iframe
              src={iframeSrc}
              title="Embedded Video Player"
              className="w-full h-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation allow-downloads"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
              scrolling="no"
            />
          </div>
          <div className="bg-[#0e1424] px-4 py-2.5 border-t border-gray-800 flex items-center justify-between text-xs text-gray-300">
            <span className="flex items-center gap-1.5 text-amber-400 font-semibold text-[11px]">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              ตัวเล่นภาพยนตร์ออนไลน์ (Online Cinema Player)
            </span>
            <button
              onClick={() => openSafeExternalUrl(iframeSrc)}
              className="bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-[11px] font-bold px-3 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-all active:scale-95"
            >
              เปิดเต็มจอในแท็บใหม่ ↗
            </button>
          </div>
        </div>
      )}

      {/* Accompanying HTML Description */}
      {contentWithoutIframe && isFullHtml && (
        <div className="w-full bg-[#070b13] rounded-2xl border border-gray-850 overflow-hidden shadow-inner flex flex-col">
          <div className="flex items-center justify-between px-4 py-2 bg-[#0b101c] border-b border-gray-850 select-none">
            <span className="text-[10px] text-gray-400 flex items-center gap-1.5 font-sans">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              เนื้อหารายละเอียดภาพยนตร์ (Detailed Info)
            </span>
          </div>
          <iframe
            srcDoc={contentWithoutIframe}
            title="Isolated HTML View"
            className="w-full min-h-[400px] border-none bg-white"
            sandbox="allow-scripts allow-popups"
          />
        </div>
      )}

      {contentWithoutIframe && !isFullHtml && hasTags && (
        <div 
          className="text-xs sm:text-sm text-gray-300 leading-relaxed font-sans font-light bg-[#070b13] p-4 rounded-2xl border border-gray-850 shadow-inner html-content-container overflow-x-auto"
          dangerouslySetInnerHTML={{ __html: contentWithoutIframe }}
        />
      )}

      {contentWithoutIframe && !isFullHtml && !hasTags && (
        <p className="text-xs sm:text-sm text-gray-200 leading-relaxed font-sans font-light bg-[#070b13] p-3.5 rounded-2xl border border-gray-850 shadow-inner whitespace-pre-line">
          {contentWithoutIframe}
        </p>
      )}
    </div>
  );
}

// =========================================================================
// หมวดหมู่หลัก 3 หมวดที่ชัดเจนและตรงกับฐานข้อมูล:
// 1. คลังซอฟต์แวร์ (Software) — Freeware & Open Source
// 2. เครื่องมือ & บอทเทรด (Trading) — Forex/Gold EA, Indicators & Utilities
// 3. ศูนย์รวมความบันเทิง (Entertainment) — ลิงก์รวมความบันเทิงและสื่อส่วนตัว
// =========================================================================
export type MainCategoryKey = 'Software' | 'Trading' | 'Entertainment';
export type ActionLabelType = 'เว็บไซต์ผู้พัฒนา' | 'ดูข้อมูลเครื่องมือ' | 'ไปยังแหล่งเผยแพร่';

const LEGAL_PAGES: LegalPageKey[] = ['About', 'Contact', 'Privacy', 'Disclaimer'];
const isLegalPage = (tab: string): tab is LegalPageKey =>
  (LEGAL_PAGES as string[]).includes(tab);

const CATEGORY_META: Record<
  MainCategoryKey,
  {
    label: string;
    shortLabel: string;
    actionLabel: ActionLabelType;
    fallbackImage: string;
  }
> = {
  Software: {
    label: 'คลังซอฟต์แวร์',
    shortLabel: 'คลังซอฟต์แวร์',
    actionLabel: 'เว็บไซต์ผู้พัฒนา',
    fallbackImage: '/src/assets/images/hub_software_opensource_1796311368491.jpg',
  },
  Trading: {
    label: 'เครื่องมือ & บอทเทรด',
    shortLabel: 'เครื่องมือ & บอทเทรด',
    actionLabel: 'ดูข้อมูลเครื่องมือ',
    fallbackImage: '/src/assets/images/hub_trading_gold_1796311368436.jpg',
  },
  Entertainment: {
    label: 'ศูนย์รวมความบันเทิง',
    shortLabel: 'ศูนย์รวมความบันเทิง',
    actionLabel: 'ไปยังแหล่งเผยแพร่',
    fallbackImage: '/src/assets/images/hub_entertainment_media_1796311367720.jpg',
  },
};

const classifyItemCategory = (p: HubItem): MainCategoryKey => {
  const text = `${p.category || ''} ${p.type || ''} ${p.subCategory || ''}`.toLowerCase();
  const titleText = (p.title || '').toLowerCase();

  // 1. เครื่องมือ & บอทเทรด (Trading)
  if (
    text.includes('เทรด') ||
    text.includes('forex') ||
    text.includes('ea') ||
    text.includes('บอท') ||
    text.includes('trading') ||
    text.includes('trade') ||
    text.includes('indicator') ||
    text.includes('อินดิเคเตอร์') ||
    text.includes('xauusd') ||
    text.includes('mt4') ||
    text.includes('mt5') ||
    text.includes('robot') ||
    text.includes('deriv')
  ) {
    return 'Trading';
  }

  // 2. ศูนย์รวมความบันเทิง (Entertainment)
  if (
    text.includes('บันเทิง') ||
    text.includes('entertainment') ||
    text.includes('วิดีโอ') ||
    text.includes('video') ||
    text.includes('ดูหนัง') ||
    text.includes('หนัง') ||
    text.includes('movie') ||
    text.includes('cinema') ||
    text.includes('series') ||
    text.includes('ซีรี') ||
    text.includes('ซีรี่') ||
    text.includes('เพลง') ||
    text.includes('music') ||
    text.includes('สารคดี') ||
    text.includes('การ์ตูน') ||
    text.includes('อนิเมะ') ||
    p.isVideo
  ) {
    return 'Entertainment';
  }

  // 3. คลังซอฟต์แวร์ (Software) — Default for Freeware / Open Source / Utilities
  if (
    text.includes('ซอฟต์แวร์') ||
    text.includes('software') ||
    text.includes('freeware') ||
    text.includes('open source') ||
    text.includes('program') ||
    text.includes('โปรแกรม') ||
    text.includes('โหลด') ||
    text.includes('app') ||
    titleText.includes('open source') ||
    titleText.includes('freeware')
  ) {
    return 'Software';
  }

  return 'Software';
};

// Resolve real usable external URL from Google Sheets link/video columns (or null if missing)
const resolveItemActionUrl = (p: HubItem): string | null => {
  const candidates = [p.downloadUrl, p.videoEmbedUrl];
  for (const raw of candidates) {
    if (!raw) continue;
    const cleaned = extractCleanUrl(raw).trim();
    if (
      cleaned &&
      cleaned !== '#' &&
      (cleaned.startsWith('https://') || cleaned.startsWith('http://'))
    ) {
      return cleaned;
    }
  }
  return null;
};

// Consolidated, clean subcategories for each of the 3 main categories
const SOFTWARE_SUBCATEGORIES = [
  { id: 'All', name: 'ทั้งหมด', icon: Layout, keywords: [] as string[] },
  {
    id: 'desktop',
    name: 'โปรแกรมคอมพิวเตอร์',
    icon: Monitor,
    keywords: ['windows', 'win', 'mac', 'linux', 'pc', 'desktop', 'office', 'libreoffice', '7-zip', 'archive', 'vlc', 'utility'],
  },
  {
    id: 'creative',
    name: 'งานออกแบบ & สื่อ',
    icon: Palette,
    keywords: ['design', 'graphics', 'gimp', 'blender', 'obs', 'video', 'audio', 'audacity', 'music', 'media', '3d', 'font', 'กราฟิก', 'วิดีโอ', 'เสียง', 'แต่งภาพ'],
  },
  {
    id: 'dev',
    name: 'เครื่องมือพัฒนา & Open Source',
    icon: Code2,
    keywords: ['code', 'vs code', 'dev', 'open source', 'github', 'python', 'wordpress', 'web', 'resource', 'script', 'โปรแกรมมิ่ง', 'โอเพนซอร์ส'],
  },
  {
    id: 'mobile',
    name: 'แอปมือถือ & เทมเพลต',
    icon: Smartphone,
    keywords: ['android', 'ios', 'mobile', 'apk', 'app', 'template', 'sheet', 'notion', 'เทมเพลต', 'มือถือ', 'เอกสาร', 'e-book', 'ebook', 'pdf'],
  },
];

const TRADING_SUBCATEGORIES = [
  { id: 'All', name: 'ทั้งหมด', icon: Layout, keywords: [] as string[] },
  {
    id: 'ea_bots',
    name: 'บอทเทรดอัตโนมัติ (EA)',
    icon: Bot,
    keywords: ['ea', 'bot', 'robot', 'mt4', 'mt5', 'deriv', 'synthetic', 'บอท', 'อัตโนมัติ'],
  },
  {
    id: 'indicators',
    name: 'อินดิเคเตอร์วิเคราะห์กราฟ',
    icon: TrendingUp,
    keywords: ['indicator', 'smc', 'fibonacci', 'fibo', 'chart', 'tradingview', 'อินดิเคเตอร์', 'กราฟ', 'แนวรับ'],
  },
  {
    id: 'utilities',
    name: 'บริหารความเสี่ยง & สคริปต์',
    icon: Terminal,
    keywords: ['risk', 'trailing', 'breakeven', 'script', 'helper', 'session', 'manager', 'news', 'ความเสี่ยง', 'สคริปต์', 'เครื่องมือ'],
  },
];

const ENTERTAINMENT_SUBCATEGORIES = [
  { id: 'All', name: 'ทั้งหมด', icon: Layout, keywords: [] as string[] },
  {
    id: 'films',
    name: 'ภาพยนตร์ & หนังสั้น',
    icon: Film,
    keywords: ['film', 'movie', 'short', 'cinema', 'sci-fi', 'open movie', 'ภาพยนตร์', 'หนังสั้น', 'หนัง', 'วิดีโอ'],
  },
  {
    id: 'animation',
    name: 'แอนิเมชัน & การ์ตูน',
    icon: Clapperboard,
    keywords: ['animation', 'animated', 'cartoon', 'anime', 'blender', 'แอนิเมชัน', 'การ์ตูน', 'อนิเมะ'],
  },
  {
    id: 'series_docs',
    name: 'สารคดี & ซีรีส์',
    icon: Tv2,
    keywords: ['series', 'documentary', 'nasa', 'space', 'earth', 'ซีรีส์', 'ซีรี่ย์', 'สารคดี'],
  },
  {
    id: 'music',
    name: 'เพลง & สตรีมผ่อนคลาย',
    icon: Music,
    keywords: ['music', 'lofi', 'radio', 'audio', 'podcast', 'live', 'เพลง', 'ดนตรี', 'พอดแคสต์'],
  },
];

// =========================================================================
// การตั้งค่า Google Sheets & Google Apps Script Webhook เริ่มต้น
// =========================================================================
export const GLOBAL_DEFAULT_SPREADSHEET_ID =
  ((import.meta as any).env?.VITE_DEFAULT_SPREADSHEET_ID) || '1hi9o6Ek7cnGXpNOmu159fqGOxwPodWrVZoCcpZ7gjWw';
export const GLOBAL_DEFAULT_APPS_SCRIPT_URL = APPS_SCRIPT_URL;
export const GLOBAL_DEFAULT_FIREBASE_CONFIG =
  ((import.meta as any).env?.VITE_DEFAULT_FIREBASE_CONFIG) ||
  '{"apiKey":"AIzaSyA3cIS9OgIUmJqTh-B73p97HCjAWm9og9E","authDomain":"cultivated-clock-67k72.firebaseapp.com","projectId":"cultivated-clock-67k72","storageBucket":"cultivated-clock-67k72.firebasestorage.app","messagingSenderId":"930501346572","appId":"1:930501346572:web:e51f98283bc1782ff3f529"}';
export const GLOBAL_DEFAULT_GOOGLE_CLIENT_ID = ((import.meta as any).env?.VITE_DEFAULT_GOOGLE_CLIENT_ID) || '';

export default function App() {
  // Navigation tabs (Home, Articles, Hosting, Software, Trading, Entertainment, Donate, About, Contact, Privacy, Disclaimer, SheetsConfig)
  const [activeTab, setActiveTab] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('article')) return 'Articles';
    const pageParam = (params.get('page') || '').toLowerCase();
    const map: Record<string, string> = {
      articles: 'Articles',
      hosting: 'Hosting',
      software: 'Software',
      trading: 'Trading',
      entertainment: 'Entertainment',
      donate: 'Donate',
      about: 'About',
      contact: 'Contact',
      privacy: 'Privacy',
      disclaimer: 'Disclaimer',
    };
    return map[pageParam] || 'Home';
  });

  // Mobile hamburger navigation menu drawer state
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);

  // Active article reader slug (synced with ?article=<slug>)
  const [selectedArticleSlug, setSelectedArticleSlug] = useState<string | null>(() => {
    return new URLSearchParams(window.location.search).get('article');
  });

  // Sync active tab and article slug to browser URL query parameters & page title
  useEffect(() => {
    try {
      const url = new URL(window.location.href);
      if (activeTab === 'Home') {
        url.searchParams.delete('page');
        url.searchParams.delete('article');
      } else if (activeTab === 'Articles') {
        url.searchParams.set('page', 'articles');
        if (selectedArticleSlug) {
          url.searchParams.set('article', selectedArticleSlug);
        } else {
          url.searchParams.delete('article');
        }
      } else if (activeTab !== 'SheetsConfig') {
        url.searchParams.set('page', activeTab.toLowerCase());
        url.searchParams.delete('article');
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history API restrictions
    }

    const titleMap: Record<string, string> = {
      Home: 'All-in-One Hub — บทความการเทรด เครื่องมือคำนวณ และคลังซอฟต์แวร์ Open Source',
      Articles: 'บทความและคู่มือการเทรด Forex/Gold & Open Source | All-in-One Hub',
      Hosting: 'เช่า Web Hosting, VPS & จดโดเมน — NOINASHOP Cloud & Domain Hub | All-in-One Hub',
      Software: 'คลังซอฟต์แวร์ Freeware & Open Source | All-in-One Hub',
      Trading: 'เครื่องคำนวณ Lot Size, กำไรทองคำ XAUUSD & เครื่องมือเทรด | All-in-One Hub',
      Entertainment: 'ศูนย์รวมสื่อความบันเทิงและภาพยนตร์ Open Movie | All-in-One Hub',
      Donate: 'สนับสนุนโครงการ | All-in-One Hub',
      About: 'เกี่ยวกับเรา (About Us) | All-in-One Hub',
      Contact: 'ติดต่อเรา (Contact Us) | All-in-One Hub',
      Privacy: 'นโยบายความเป็นส่วนตัว (Privacy Policy) | All-in-One Hub',
      Disclaimer: 'ข้อจำกัดความรับผิดชอบ (Disclaimer) | All-in-One Hub',
    };
    if (activeTab === 'Articles' && selectedArticleSlug) {
      const foundArticle = ORIGINAL_ARTICLES.find((a) => a.slug === selectedArticleSlug);
      if (foundArticle) {
        document.title = `${foundArticle.title} | All-in-One Hub`;
        return;
      }
    }
    document.title = titleMap[activeTab] || titleMap.Home;
  }, [activeTab, selectedArticleSlug]);

  const navigateToTab = useCallback((tab: string, articleSlug: string | null = null) => {
    setActiveTab(tab);
    setSelectedArticleSlug(articleSlug);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Authentication states
  const [user, setUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Check if admin mode is active (either via query parameter ?admin=true, local storage, or logged-in user state)
  const [isAdminMode, setIsAdminMode] = useState<boolean>(() => {
    const hasAdminQuery = new URLSearchParams(window.location.search).get('admin') === 'true';
    const savedAdminMode = localStorage.getItem('hubfree_admin_mode') === 'true';
    if (hasAdminQuery) {
      localStorage.setItem('hubfree_admin_mode', 'true');
      return true;
    }
    return savedAdminMode;
  });

  // Ensure admin mode is activated when user is logged in
  useEffect(() => {
    if (user) {
      setIsAdminMode(true);
      localStorage.setItem('hubfree_admin_mode', 'true');
    }
  }, [user]);

  // Connection Mode: Starts with Sandbox, user can toggle to Google Sheets Cloud Mode
  const [isCloudMode, setIsCloudMode] = useState<boolean>(() => {
    const hasAdminQuery = new URLSearchParams(window.location.search).get('admin') === 'true';
    const savedAdminMode = localStorage.getItem('hubfree_admin_mode') === 'true';
    const currentIsAdmin = hasAdminQuery || savedAdminMode;
    if (!currentIsAdmin) {
      return true; // Force cloud/live sheet mode for non-admin visitors
    }
    const saved = localStorage.getItem('hubfree_is_cloud_mode');
    if (saved !== null) {
      return saved === 'true';
    }
    return true;
  });

  // Google Sheets file states
  const [files, setFiles] = useState<SpreadsheetFile[]>([]);
  const [isFilesLoading, setIsFilesLoading] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [newSheetTitle, setNewSheetTitle] = useState('');

  // Active Google Sheet state
  const [activeSpreadsheetId, setActiveSpreadsheetId] = useState<string | null>(() => {
    return localStorage.getItem('hubfree_active_spreadsheet_id') || GLOBAL_DEFAULT_SPREADSHEET_ID || null;
  });
  const [activeSpreadsheetName, setActiveSpreadsheetName] = useState<string | null>(() => {
    return localStorage.getItem('hubfree_active_spreadsheet_name') || (GLOBAL_DEFAULT_SPREADSHEET_ID ? 'ฐานข้อมูลหลัก (Google Sheet)' : null);
  });
  const [worksheets, setWorksheets] = useState<Worksheet[]>(() => {
    try {
      const saved = localStorage.getItem('hubfree_cached_worksheets');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [activeWorksheet, setActiveWorksheet] = useState<string | null>(() => {
    return localStorage.getItem('hubfree_active_worksheet') || (GLOBAL_DEFAULT_SPREADSHEET_ID ? 'All Products' : null);
  });
  const [sheetRows, setSheetRows] = useState<string[][]>(() => {
    try {
      const saved = localStorage.getItem('hubfree_cached_sheet_rows');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  }); // raw cell lines
  const [isGridLoading, setIsGridLoading] = useState(false);

  // Manual token input state (to handle iframe popup block cases)
  const [manualToken, setManualToken] = useState('');
  const [showTokenInput, setShowTokenInput] = useState(false);

  // Custom Firebase Configurations & Client-side OAuth settings
  const [customFirebaseJson, setCustomFirebaseJson] = useState(() => {
    return localStorage.getItem('custom_firebase_config') || GLOBAL_DEFAULT_FIREBASE_CONFIG || '';
  });
  const [customClientId, setCustomClientId] = useState(() => {
    return localStorage.getItem('custom_google_client_id') || GLOBAL_DEFAULT_GOOGLE_CLIENT_ID || '';
  });
  const [customAppsScriptUrl, setCustomAppsScriptUrl] = useState(() => {
    return localStorage.getItem('custom_apps_script_url') || GLOBAL_DEFAULT_APPS_SCRIPT_URL || '';
  });
  const [showCredentialsSettings, setShowCredentialsSettings] = useState(false);

  // System diagnostic logs
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  // Local/Offline spreadsheets loaded from localStorage (automatically refreshes if legacy mock data detected)
  const [localSpreadsheets, setLocalSpreadsheets] = useState(() => {
    try {
      const saved = localStorage.getItem('hubfree_sandbox_spreadsheets');
      if (saved) {
        const parsed = JSON.parse(saved);
        const defaultMock = mockSpreadsheets.find((s) => s.id === 'hubfree-products-database');
        const savedDefault = parsed.find((s: any) => s.id === 'hubfree-products-database');
        if (defaultMock && savedDefault) {
          const serialized = JSON.stringify(savedDefault.sheets?.['All Products'] || []);
          const hasLegacyMock =
            serialized.includes('Pre-activated') ||
            serialized.includes('24-hds') ||
            serialized.includes('Bypass Premium') ||
            serialized.includes('playmogo.com') ||
            serialized.includes('Coming Soon') ||
            serialized.includes('Personal Finance & Trade Journal');
          if (hasLegacyMock || (savedDefault.sheets?.['All Products']?.length || 0) < 2) {
            savedDefault.sheets['All Products'] = defaultMock.sheets['All Products'];
            savedDefault.sheets['Donation Logs'] = defaultMock.sheets['Donation Logs'];
            localStorage.setItem('hubfree_sandbox_spreadsheets', JSON.stringify(parsed));
          }
        }
        return parsed;
      }
      return mockSpreadsheets;
    } catch {
      return mockSpreadsheets;
    }
  });

  // Automatically persist localSpreadsheets updates
  useEffect(() => {
    try {
      localStorage.setItem('hubfree_sandbox_spreadsheets', JSON.stringify(localSpreadsheets));
    } catch (err) {
      console.error('Failed to save sandbox spreadsheets to localStorage:', err);
    }
  }, [localSpreadsheets]);

  // Toast notifications state
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
  const pushToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  // Real-time local click counters layered on top of spreadsheet downloads count
  const [localClickCounts, setLocalClickCounts] = useState<Record<string, number>>(() => {
    try {
      const saved = localStorage.getItem('hub_click_counts_v1');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Submitted donation logs (sent via POST to Google Apps Script + cached locally for instant UI feedback)
  const [submittedDonations, setSubmittedDonations] = useState<
    Array<{ name: string; amount: string; date: string; message: string; reference?: string }>
  >(() => {
    try {
      const saved = localStorage.getItem('hub_submitted_donations_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Donation form states
  const [donorName, setDonorName] = useState('');
  const [donationAmount, setDonationAmount] = useState('50');
  const [donationReference, setDonationReference] = useState('');
  const [donationMessage, setDonationMessage] = useState('');
  const [isSubmittingDonation, setIsSubmittingDonation] = useState(false);

  // Webhook URL quick settings UI states
  const [showWebhookConfig, setShowWebhookConfig] = useState(false);
  const [webhookUrlDraft, setWebhookUrlDraft] = useState(() => getActiveAppsScriptUrl());
  const [webhookCopied, setWebhookCopied] = useState(false);

  // Selected item state for detail view popup
  const [selectedProduct, setSelectedProduct] = useState<HubItem | null>(null);

  // Search filter query & active subcategory for the 3 main categories
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubcat, setSelectedSubcat] = useState<string>('All');

  // Reset subcategory filter when switching main menu tabs
  useEffect(() => {
    setSelectedSubcat('All');
  }, [activeTab]);

  // Customer Pagination State: 20, 50, 100 items per page with arrow navigation
  const [itemsPerPage, setItemsPerPage] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('hubfree_items_per_page');
      const num = saved ? Number(saved) : 20;
      return [20, 50, 100].includes(num) ? num : 20;
    } catch {
      return 20;
    }
  });
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Reset pagination to page 1 whenever user changes tab, search query, or sub-category
  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, searchQuery, selectedSubcat]);

  // New product input state (for DB cell appender)
  const [showAddForm, setShowAddForm] = useState(false);
  const [newProduct, setNewProduct] = useState({
    title: '',
    category: 'เครื่องมือ & บอทเทรด',
    description: '',
    detailedDescription: '',
    views: '0',
    downloads: '0',
    fileSize: '1.5 MB',
    imageUrl: '/src/assets/images/hub_trading_gold_1796311368436.jpg',
    downloadUrl: '',
    rating: '4.9'
  });

  // Cell editing states for spreadsheet table
  const [editingCell, setEditingCell] = useState<{ r: number; c: number } | null>(null);
  const [editValue, setEditValue] = useState('');

  // Diagnostic log helper
  const addLog = useCallback((type: ActivityLog['type'], message: string, details?: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs((prev) => [
      {
        id: Math.random().toString(36).substring(7),
        timestamp,
        type,
        message,
        details,
      },
      ...prev.slice(0, 49), // cap at 50 logs of history
    ]);
  }, []);

  // Generate & Download ZIP in client to bypass Iframe and Security Proxy sandboxing issues (No more corrupted 10KB files!)
  const [isZipping, setIsZipping] = useState(false);
  const handleClientDownloadZip = async () => {
    setIsZipping(true);
    addLog('info', 'กำลังดึงรายการไฟล์รหัสโปรเจกต์จากเซิร์ฟเวอร์...');
    try {
      const res = await fetch('/api/project-files');
      if (!res.ok) {
        throw new Error(`เซิร์ฟเวอร์ตอบกลับผิดพลาด: HTTP ${res.status}`);
      }
      const data = await res.json();
      if (!data.files || !Array.isArray(data.files)) {
        throw new Error('โครงสร้างข้อมูลระบบไม่ถูกต้อง');
      }

      addLog('info', `กำลังประกอบไฟล์ทั้งหมด ${data.files.length} รายการ และเข้ารหัสบีบอัด ZIP ชนิด Client-side...`);
      const zip = new JSZip();
      
      for (const file of data.files) {
        zip.file(file.path, file.content);
      }

      const blob = await zip.generateAsync({
        type: 'blob',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 }
      });

      addLog('success', 'ถอดรหัสรวบรวมไฟล์ .ZIP สำเร็จ! กำลังสตรีมดาวน์โหลดลงเครื่องคอมพิวเตอร์ของคุณ...');
      
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'google-sheets-connector-project.zip';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      console.error('Client-side ZIP generation error:', err);
      addLog('error', 'ไม่สามารถดาวน์โหลด ZIP แบบแปลงพิกัดต้นทางบนบราวเซอร์สำเร็จ', err.message || String(err));
      alert(`⚠️ เกิดข้อผิดพลาดในการดาวน์โหลดแบบ Client-Side: ${err.message || String(err)}\n\nแนะนำให้ท่านกด "ปุ่มเปิดแอปในหน้าต่างใหม่ (หรือเปิดแท็บใหม่)" เพื่อแก้ไขให้ทำงานได้ปกติ 100%`);
    } finally {
      setIsZipping(false);
    }
  };

  // Sync / Initialize Auth hooks
  useEffect(() => {
    addLog('info', 'ระบบ: กำลังเริ่มต้นประสานกลไกล็อกอิน...', 'กำลังตรวจสถานะ Firebase OAuth Web-App');

    // 1. Check if we have an incoming Google Implicit Flow hash url (e.g. #access_token=...)
    const hash = window.location.hash;
    if (hash && hash.includes('access_token=')) {
      const params = new URLSearchParams(hash.substring(1));
      const urlAccessToken = params.get('access_token');
      if (urlAccessToken) {
        addLog('info', 'ตรวจพบ Google Access Token จากการสำเร็จสิทธิ์ (Implicit Flow) กำลังประเมินข้อมูลบัญชี...');
        // Clean url hash
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        
        (async () => {
          try {
            const userProfile = await loginWithDirectAccessToken(urlAccessToken);
            if (userProfile) {
              setUser(userProfile);
              setNeedsAuth(false);
              setIsCloudMode(true);
              addLog('success', `เข้าสู่ระบบสำเร็จผ่าน Google Direct Token! บัญชี: ${userProfile.email}`);
            }
          } catch (err: any) {
            addLog('error', `การดึงข้อมูลบัญชีผ่าน Token ล้มเหลว: ${err.message || String(err)}`);
          }
        })();
        return; // Skip normal initialize auth for this cycle
      }
    }

    // 2. Check if we have an active saved direct login session in localStorage
    const savedToken = localStorage.getItem('direct_google_access_token');
    const savedUserStr = localStorage.getItem('direct_google_user');
    if (savedToken && savedUserStr) {
      try {
        const parsedUser = JSON.parse(savedUserStr);
        setCachedToken(savedToken);
        setUser(parsedUser);
        setNeedsAuth(false);
        setIsCloudMode(true);
        addLog(
          'success',
          `เซสชันใช้งานต่อได้ทันที: เข้าสู่ระบบฐานข้อมูลผ่านแอนิม่า Token บัญชี ${parsedUser.email}`,
          `โหลดคีย์ Access Token เดิมสำเร็จ`
        );
        return; // Skip typical Firebase check as Direct is active
      } catch (e) {
        console.error('Error loading saved direct auth:', e);
      }
    }

    // 3. Fallback to normal Firebase onAuthStateChanged subscribe
    const unsubscribe = initAuth(
      (currentUser, token) => {
        setUser(currentUser);
        setNeedsAuth(false);
        setIsCloudMode(true);
        addLog(
          'success',
          `เชื่อมต่อสำเร็จ: เข้าสู่ระบบฐานข้อมูล Google Sheets ผ่านบัญชี ${currentUser.email}`,
          `คีย์ Token เชื่อมต่อถูกจัดเก็บเรียบร้อย`
        );
      },
      (errorMsg) => {
        setUser(null);
        setNeedsAuth(true);
        setIsCloudMode(false);
        addLog('info', 'รันในโหมดแซนด์บอกซ์ (Sandbox Offline Mode)', errorMsg || 'ยังไม่เชื่อมต่อบัญชี Google');
      }
    );

    return () => unsubscribe();
  }, [addLog]);

  // Load Google Drive spreadsheets lists catalog
  const loadFilesCatalog = useCallback(async (token: string) => {
    setIsFilesLoading(true);
    addLog('info', 'กำลังค้นหาไฟล์ Google Spreadsheets บน Google Drive ของคุณ...');
    try {
      const gFiles = await fetchUserSpreadsheets(token);
      setFiles(gFiles);
      addLog('success', `ยินดีด้วย! ค้นพบชีตทั้งหมด ${gFiles.length} ไฟล์บนบัญชีของคุณ`);
    } catch (error: any) {
      addLog('error', 'ไม่สามารถเข้าถึงห้องไฟล์ใน Google Drive ได้', error.message);
    } finally {
      setIsFilesLoading(false);
    }
  }, [addLog]);

  // Sync catalogs or offline mocks based on login states
  useEffect(() => {
    if (isCloudMode && user) {
      const token = getAccessToken();
      if (token) {
        loadFilesCatalog(token);
      }
    } else {
      const offlineFiles = localSpreadsheets.map((g) => ({
        id: g.id,
        name: g.name,
        modifiedTime: g.modifiedTime,
      }));
      setFiles(offlineFiles);
    }
  }, [isCloudMode, user, localSpreadsheets, loadFilesCatalog]);

  // Grid loader core sequence (Supports both offline mocks & Google Sheets)
  const loadFileGrid = useCallback(async (spreadsheetId: string, customName?: string) => {
    setIsGridLoading(true);
    addLog('info', `กำลังเปิดนำเข้าฐานข้อมูลชีต ID: [${spreadsheetId}] ...`);

    if (!isCloudMode || spreadsheetId === 'hubfree-products-database') {
      const looksLikeSheetId = spreadsheetId && spreadsheetId.length > 25 && spreadsheetId !== 'hubfree-products-database';
      if (looksLikeSheetId) {
        addLog('info', `ตรวจพบการเปิดสเปรดชีตภายนอกในโหมดออฟไลน์: กำลังดึงข้อมูลผ่านช่องทางด่วน Google Sheets แบบสาธารณะ...`);
        try {
          // 1. Try to fetch All Products sheet (or previously active saved tab if found)
          let rows: string[][] = [];
          const savedTab = localStorage.getItem('hubfree_active_worksheet') || 'All Products';
          let loadedTab = savedTab;
          
          try {
            const res = await fetch(`https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(savedTab)}`);
            if (res.ok) {
              const text = await res.text();
              rows = parseCSV(text);
            }
          } catch (e) {
            console.error(`Error fetching CSV for ${savedTab}:`, e);
          }
          
          // 2. If details are sparse/empty and we didn't try All Products yet, try All Products or default export
          if (rows.length < 2 && savedTab !== 'All Products') {
            try {
              const res = await fetch(`https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent('All Products')}`);
              if (res.ok) {
                const text = await res.text();
                rows = parseCSV(text);
                loadedTab = 'All Products';
              }
            } catch (e) {
              console.error('Error fetching All Products fallback:', e);
            }
          }

          // 3. Fallback to default CSV export (Sheet1) if still empty
          if (rows.length < 2) {
            try {
              const res = await fetch(`https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv`);
              if (res.ok) {
                const text = await res.text();
                rows = parseCSV(text);
                loadedTab = 'Sheet1';
              }
            } catch (e) {
              console.error('Error fetching default CSV:', e);
            }
          }
          
          if (rows.length >= 1) {
            setActiveSpreadsheetId(spreadsheetId);
            setActiveSpreadsheetName(customName || `Google Sheet สาธารณะ (${spreadsheetId.substring(0, 6)}...)`);
            setWorksheets([
              { title: 'All Products', index: 0 },
              { title: 'Donation Logs', index: 1 }
            ]);
            setActiveWorksheet(loadedTab);
            setSheetRows(rows);
            addLog('success', `เชื่อมต่อ Google Sheet แบบสาธารณะสำเร็จ! นำเข้าข้อมูลทั้งหมด ${rows.length} แถว (ไม่ต้องเข้าหน้าเข้าสู่ระบบใดๆ)`);
            setIsGridLoading(false);
            return;
          } else {
            throw new Error('ไม่พบข้อมูลเนื้อหาในชีตสาธารณะ หรือชีตนี้ไม่ได้รับการแชร์สู่สาธารณะ');
          }
        } catch (err: any) {
          addLog('warning', `ไม่สามารถเข้าถึงแบบไม่ต้องล็อกอินได้: ${err.message || String(err)}`);
          addLog('info', 'กรุณากดเปิดสิทธิ์เข้าดูที่ตัวชีต (ตั้งค่าให้ "ทุกคนที่มีลิงก์มีสิทธิ์อ่าน") หรือดำเนินการเซตอัปเชื่อมต่อล็อกอิน');
        }
      }

      // Sandbox Offline Mode loading mock or lazily creating a sandbox copy
      let offlineSheet = localSpreadsheets.find((s) => s.id === spreadsheetId);
      if (!offlineSheet && spreadsheetId) {
        addLog('info', `ตรวจไม่พบวิชาชีตดั้งเดิมในระบบจำลอง กำลังสร้างช่องข้อมูลชีตจัดเก็บ Sandbox ชั่วคราวเฉพาะให้สําหรับไอดีนี้...`);
        const lazySheet = {
          id: spreadsheetId,
          name: customName || `Google Sheet แท้เชื่อมด่วน (${spreadsheetId.substring(0, 6)}...)`,
          modifiedTime: new Date().toISOString(),
          sheets: {
            'Sheet1': [
              ['Title', 'Category', 'Description', 'DetailedDescription', 'Views', 'Downloads', 'FileSize', 'ImageUrl', 'DownloadUrl', 'Rating'],
              ['XAUUSD Risk Manager EA (MT5)', 'เครื่องมือ & บอทเทรด', 'เครื่องมือช่วยคำนวณ Lot Size และตั้ง Stop Loss อัตโนมัติสำหรับ MT5', '<p>รองรับการบริหารความเสี่ยงแบบกำหนดเปอร์เซ็นต์ความเสี่ยงต่อออเดอร์</p>', '450', '25', '3.8 MB', '/src/assets/images/hub_trading_gold_1796311368436.jpg', '', '4.9']
            ]
          }
        };
        setLocalSpreadsheets((prev) => [...prev, lazySheet]);
        offlineSheet = lazySheet;
      }

      if (offlineSheet) {
        setActiveSpreadsheetId(offlineSheet.id);
        setActiveSpreadsheetName(offlineSheet.name);
        
        const tabs = Object.keys(offlineSheet.sheets).map((title, i) => ({
          title,
          index: i,
        }));
        setWorksheets(tabs);
        
        const firstTab = tabs[0]?.title || null;
        setActiveWorksheet(firstTab);
        
        if (firstTab) {
          setSheetRows(offlineSheet.sheets[firstTab] || []);
        } else {
          setSheetRows([]);
        }
        addLog('success', `เปิดฐานข้อมูลสเปรดชีตจำลองเฉพาะตัว "${offlineSheet.name}" แล้วในโหมด Sandbox (Local)`);
      } else {
        addLog('error', `ไม่สามารถวิเคราะห์ข้อมูลสารบบวิชาชีพสำหรับไอดีนี้: ${spreadsheetId}`);
      }
      setIsGridLoading(false);
      return;
    }

    // Google Sheets Cloud API Mode Loading
    const token = getAccessToken();
    if (!token) {
      const looksLikeSheetId = spreadsheetId && spreadsheetId.length > 25 && spreadsheetId !== 'hubfree-products-database';
      if (looksLikeSheetId) {
        addLog('info', 'คุณไม่ได้เข้าสู่ระบบ Google: กำลังดึงข้อมูลผ่านช่องทางด่วนแบบสาธารณะ (Public Access)...');
        try {
          const appsScriptUrl = localStorage.getItem('custom_apps_script_url') || GLOBAL_DEFAULT_APPS_SCRIPT_URL;
          let sheets: Worksheet[] = [
            { title: 'All Products', index: 0 },
            { title: 'Donation Logs', index: 1 }
          ];
          let title = customName || 'ฐานข้อมูล Google Sheet';
          
          if (appsScriptUrl) {
            try {
              addLog('info', 'กำลังดึงโครงสร้างหน้าชีตผ่าน Google Apps Script...');
              const res = await fetch(`${appsScriptUrl}?action=getMetadata&spreadsheetId=${encodeURIComponent(spreadsheetId)}`);
              if (res.ok) {
                const data = await res.json();
                if (data.status !== 'error') {
                  title = data.title || title;
                  sheets = data.sheets || sheets;
                }
              }
            } catch (e) {
              console.error('Apps Script public metadata error:', e);
            }
          }
          
          setActiveSpreadsheetId(spreadsheetId);
          setActiveSpreadsheetName(title);
          setWorksheets(sheets);
          
          const savedTab = localStorage.getItem('hubfree_active_worksheet');
          const hasSavedTab = savedTab && sheets.some((s) => s.title === savedTab);
          const activeTabName = hasSavedTab ? savedTab : (sheets[0]?.title || 'All Products');
          setActiveWorksheet(activeTabName);
          
          addLog('info', `กำลังดึงข้อมูลแผ่นงาน "${activeTabName}" จาก Google Sheet สาธารณะ...`);
          let rows: string[][] = [];
          
          // Try Apps Script first if set
          if (appsScriptUrl) {
            try {
              const res = await fetch(`${appsScriptUrl}?action=read&spreadsheetId=${encodeURIComponent(spreadsheetId)}&sheetTitle=${encodeURIComponent(activeTabName)}`);
              if (res.ok) {
                const data = await res.json();
                if (data.status !== 'error' && data.values) {
                  rows = data.values;
                }
              }
            } catch (e) {
              console.error('Apps Script public read error:', e);
            }
          }
          
          // If Apps Script failed or not set, try direct CSV fetch
          if (rows.length < 1) {
            try {
              const res = await fetch(`https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(activeTabName)}`);
              if (res.ok) {
                const text = await res.text();
                rows = parseCSV(text);
              }
            } catch (e) {
              console.error('Direct CSV public read error:', e);
            }
          }
          
          // Try default format fallback if still empty
          if (rows.length < 1 && activeTabName !== 'Sheet1') {
            try {
              const res = await fetch(`https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv`);
              if (res.ok) {
                const text = await res.text();
                rows = parseCSV(text);
              }
            } catch (e) {
              console.error('Direct CSV export public read error:', e);
            }
          }
          
          if (rows.length >= 1) {
            setSheetRows(rows);
            addLog('success', `ซิงค์ข้อมูลจากต้นทาง Google Sheets สาธารณะสำเร็จ! นำเข้าข้อมูลทั้งหมด ${rows.length} แถว`);
            setIsGridLoading(false);
            return;
          } else {
            throw new Error('ไม่สามารถดึงข้อมูลแถวจากตารางสาธารณะได้ (กรุณาตั้งค่าแชร์ชีตเป็น "ทุกคนที่มีลิงก์มีสิทธิ์อ่าน")');
          }
        } catch (err: any) {
          addLog('error', `เกิดข้อผิดพลาดในการโหลดแบบสาธารณะ: ${err.message || String(err)}`);
        }
      }
      
      const savedRows = localStorage.getItem('hubfree_cached_sheet_rows');
      if (savedRows) {
        try {
          const rows = JSON.parse(savedRows);
          setSheetRows(rows);
          addLog('info', 'เซสชันเดิมหมดสิทธิ์: ระบบได้โหลดข้อมูลจาก "แคชออฟไลน์สำรองล่าสุด" เพื่อแสดงผลหน้าเว็บให้คุณโดยไม่สะดุด');
          setIsGridLoading(false);
          return;
        } catch (e) {
          console.error('Error loading cached rows:', e);
        }
      } else {
        addLog('error', 'ไม่พบทั้งข้อมูลแคชและสิทธิ์เซสชันเชื่อมต่อ กรุณาระบุหรือล็อกอินดึงชีตใหม่อีกครั้ง');
      }
      
      setIsGridLoading(false);
      return;
    }

    try {
      const { title, sheets } = await fetchSpreadsheetMetadata(spreadsheetId, token);
      setActiveSpreadsheetId(spreadsheetId);
      setActiveSpreadsheetName(customName || title);
      setWorksheets(sheets);

      const savedTabName = localStorage.getItem('hubfree_active_worksheet');
      const hasSavedTabName = savedTabName && sheets.some((s) => s.title === savedTabName);
      const defaultTab = hasSavedTabName ? savedTabName : (sheets[0]?.title || null);
      setActiveWorksheet(defaultTab);

      if (defaultTab) {
        addLog('info', `กำลังเชื่อมข้อมูลจากแถบแผ่นงาน: "${defaultTab}" ...`);
        const rows = await fetchWorksheetValues(spreadsheetId, defaultTab, token);
        setSheetRows(rows);
        addLog('success', `อัปโหลดสดสำเร็จ! นำเข้าเนื้อหาทั้งหมดจำนวน ${rows.length} แถวจาก Google Sheets แล้ว`);
      } else {
        setSheetRows([]);
        addLog('warning', 'ไฟล์ชีตนี้ว่างเปล่า ไม่มีตารางแผ่นงานแสดงผลเลย');
      }
    } catch (err: any) {
      addLog('error', `เกิดข้อผิดพลาดในการโหลดชีต (${spreadsheetId}): ${err.message}`);
    } finally {
      setIsGridLoading(false);
    }
  }, [isCloudMode, localSpreadsheets, addLog]);

  // Save states to localStorage when they change to prevent losing connections on page refreshes
  useEffect(() => {
    localStorage.setItem('hubfree_is_cloud_mode', String(isCloudMode));
  }, [isCloudMode]);

  useEffect(() => {
    if (activeSpreadsheetId) {
      localStorage.setItem('hubfree_active_spreadsheet_id', activeSpreadsheetId);
    } else {
      localStorage.removeItem('hubfree_active_spreadsheet_id');
    }
  }, [activeSpreadsheetId]);

  useEffect(() => {
    if (activeSpreadsheetName) {
      localStorage.setItem('hubfree_active_spreadsheet_name', activeSpreadsheetName);
    } else {
      localStorage.removeItem('hubfree_active_spreadsheet_name');
    }
  }, [activeSpreadsheetName]);

  useEffect(() => {
    if (activeWorksheet) {
      localStorage.setItem('hubfree_active_worksheet', activeWorksheet);
    } else {
      localStorage.removeItem('hubfree_active_worksheet');
    }
  }, [activeWorksheet]);

  // Synchronize active spreadsheet configuration to the server whenever they are changed by the logged-in admin
  useEffect(() => {
    if (user && activeSpreadsheetId) {
      const saveServerConfig = async () => {
        try {
          const body = {
            DEFAULT_SPREADSHEET_ID: activeSpreadsheetId || '',
            DEFAULT_SPREADSHEET_NAME: activeSpreadsheetName || '',
            DEFAULT_WORKSHEET: activeWorksheet || '',
            DEFAULT_APPS_SCRIPT_URL: customAppsScriptUrl || '',
            DEFAULT_FIREBASE_CONFIG: customFirebaseJson || '',
            DEFAULT_GOOGLE_CLIENT_ID: customClientId || '',
            DEFAULT_IS_CLOUD_MODE: isCloudMode
          };
          await fetch('/api/save-config', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(body),
          });
          console.log('[App] Auto-saved active spreadsheet config server-side.');
        } catch (e) {
          console.error('[App] Failed to save active spreadsheet config to server:', e);
        }
      };
      saveServerConfig();
    }
  }, [user, activeSpreadsheetId, activeSpreadsheetName, activeWorksheet, customAppsScriptUrl, customFirebaseJson, customClientId, isCloudMode]);

  useEffect(() => {
    if (worksheets && worksheets.length > 0) {
      localStorage.setItem('hubfree_cached_worksheets', JSON.stringify(worksheets));
    } else {
      localStorage.removeItem('hubfree_cached_worksheets');
    }
  }, [worksheets]);

  useEffect(() => {
    if (sheetRows && sheetRows.length > 0) {
      localStorage.setItem('hubfree_cached_sheet_rows', JSON.stringify(sheetRows));
    } else {
      localStorage.removeItem('hubfree_cached_sheet_rows');
    }
  }, [sheetRows]);

  // Instantly load the saved spreadsheet or fallback to database mock on mount
  useEffect(() => {
    const initApp = async () => {
      let defaultSheetId = GLOBAL_DEFAULT_SPREADSHEET_ID || 'hubfree-products-database';
      let appsScriptUrl = GLOBAL_DEFAULT_APPS_SCRIPT_URL;
      let firebaseConfigStr = GLOBAL_DEFAULT_FIREBASE_CONFIG;
      let googleClientId = GLOBAL_DEFAULT_GOOGLE_CLIENT_ID;

      try {
        addLog('info', 'กำลังดึงการตั้งค่าสภาพแวดล้อมจากเซิร์ฟเวอร์...');
        const res = await fetch('/api/config');
        if (res.ok) {
          const data = await res.json();
          
          if (data.DEFAULT_SPREADSHEET_ID && data.DEFAULT_SPREADSHEET_ID !== 'Secret value') {
            defaultSheetId = data.DEFAULT_SPREADSHEET_ID;
            const isCloud = data.DEFAULT_IS_CLOUD_MODE !== undefined ? data.DEFAULT_IS_CLOUD_MODE : true;
            setIsCloudMode(isCloud);
            localStorage.setItem('hubfree_is_cloud_mode', String(isCloud));
            
            if (data.DEFAULT_SPREADSHEET_NAME) {
              localStorage.setItem('hubfree_active_spreadsheet_name', data.DEFAULT_SPREADSHEET_NAME);
              setActiveSpreadsheetName(data.DEFAULT_SPREADSHEET_NAME);
            }
            if (data.DEFAULT_WORKSHEET) {
              localStorage.setItem('hubfree_active_worksheet', data.DEFAULT_WORKSHEET);
              setActiveWorksheet(data.DEFAULT_WORKSHEET);
            }
          }
          if (data.DEFAULT_APPS_SCRIPT_URL && data.DEFAULT_APPS_SCRIPT_URL !== 'Secret value') {
            appsScriptUrl = data.DEFAULT_APPS_SCRIPT_URL;
            localStorage.setItem('custom_apps_script_url', data.DEFAULT_APPS_SCRIPT_URL);
            setCustomAppsScriptUrl(data.DEFAULT_APPS_SCRIPT_URL);
          }
          if (data.DEFAULT_FIREBASE_CONFIG && data.DEFAULT_FIREBASE_CONFIG !== 'Secret value') {
            firebaseConfigStr = data.DEFAULT_FIREBASE_CONFIG;
            localStorage.setItem('custom_firebase_config', data.DEFAULT_FIREBASE_CONFIG);
            setCustomFirebaseJson(data.DEFAULT_FIREBASE_CONFIG);
          }
          if (data.DEFAULT_GOOGLE_CLIENT_ID && data.DEFAULT_GOOGLE_CLIENT_ID !== 'Secret value') {
            googleClientId = data.DEFAULT_GOOGLE_CLIENT_ID;
            localStorage.setItem('custom_google_client_id', data.DEFAULT_GOOGLE_CLIENT_ID);
            setCustomClientId(data.DEFAULT_GOOGLE_CLIENT_ID);
          }
        }
      } catch (e) {
        console.error('Failed to fetch API config:', e);
      }

      // Prioritize the server-saved spreadsheet ID so visitors see the exact Google Sheet connected by the admin
      const savedId = defaultSheetId !== 'hubfree-products-database' ? defaultSheetId : (localStorage.getItem('hubfree_active_spreadsheet_id') || defaultSheetId);
      const savedName = localStorage.getItem('hubfree_active_spreadsheet_name') || 
        (savedId === defaultSheetId && defaultSheetId !== 'hubfree-products-database' ? 'ฐานข้อมูลหลัก (Google Sheet)' : undefined);
      
      loadFileGrid(savedId, savedName);
    };

    initApp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load worksheet tab change
  const handleTabChange = useCallback(async (tabTitle: string) => {
    if (!activeSpreadsheetId) return;
    setIsGridLoading(true);
    addLog('info', `กำลังเปลี่ยนแผ่นงานชีตสลับไปที่: "${tabTitle}" ...`);

    if (!isCloudMode) {
      const looksLikeSheetId = activeSpreadsheetId && activeSpreadsheetId.length > 25 && activeSpreadsheetId !== 'hubfree-products-database';
      if (looksLikeSheetId) {
        try {
          addLog('info', `กำลังรีดไฟล์ข้อมูลแผ่นงานสาธารณะ: "${tabTitle}" จาก Google Sheets...`);
          const res = await fetch(`https://docs.google.com/spreadsheets/d/${activeSpreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabTitle)}`);
          if (res.ok) {
            const text = await res.text();
            const rows = parseCSV(text);
            if (rows.length > 0) {
              setActiveWorksheet(tabTitle);
              setSheetRows(rows);
              addLog('success', `สลับแผ่นงานย่อยเสร็จสมบูรณ์! ดึงข้อมูลแถวแผ่นงาน ${tabTitle} สำเร็จจำนวน ${rows.length} แถว`);
              setIsGridLoading(false);
              return;
            }
          }
          throw new Error('ไม่พบแถวข้อมูลหรือแผ่นย่อยนี้ไม่ได้เปิดสาธารณะ');
        } catch (err: any) {
          addLog('warning', `การดึงแถบแผ่นงานย่อยไม่สำเร็จ: ${err.message || String(err)}`);
        }
      }

      const offlineSheet = localSpreadsheets.find((s) => s.id === activeSpreadsheetId);
      if (offlineSheet) {
        setActiveWorksheet(tabTitle);
        setSheetRows(offlineSheet.sheets[tabTitle] || []);
        addLog('success', `สลับแผ่นทดสอบ "${tabTitle}" เสร็จสิ้น`);
      }
      setIsGridLoading(false);
      return;
    }

    const token = getAccessToken();
    if (!token) {
      const looksLikeSheetId = activeSpreadsheetId && activeSpreadsheetId.length > 25 && activeSpreadsheetId !== 'hubfree-products-database';
      if (looksLikeSheetId) {
        try {
          addLog('info', `กำลังดึงแผ่นงาน "${tabTitle}" แบบสาธารณะ...`);
          const appsScriptUrl = localStorage.getItem('custom_apps_script_url') || GLOBAL_DEFAULT_APPS_SCRIPT_URL;
          let rows: string[][] = [];
          
          if (appsScriptUrl) {
            try {
              const res = await fetch(`${appsScriptUrl}?action=read&spreadsheetId=${encodeURIComponent(activeSpreadsheetId)}&sheetTitle=${encodeURIComponent(tabTitle)}`);
              if (res.ok) {
                const data = await res.json();
                if (data.status !== 'error' && data.values) {
                  rows = data.values;
                }
              }
            } catch (e) {
              console.error('Apps Script public read tab error:', e);
            }
          }
          
          if (rows.length < 1) {
            const res = await fetch(`https://docs.google.com/spreadsheets/d/${activeSpreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tabTitle)}`);
            if (res.ok) {
              const text = await res.text();
              rows = parseCSV(text);
            }
          }
          
          if (rows.length > 0) {
            setActiveWorksheet(tabTitle);
            setSheetRows(rows);
            addLog('success', `สลับแผ่นงานย่อยเสร็จสมบูรณ์! ดึงข้อมูลแผ่นงาน "${tabTitle}" สำเร็จจำนวน ${rows.length} แถว`);
          } else {
            throw new Error('ไม่พบข้อมูลเนื้อหาในแผ่นงานย่อยนี้ หรือชีตนี้ไม่ได้แชร์สาธารณะ');
          }
        } catch (err: any) {
          addLog('warning', `การดึงแถบแผ่นงานย่อยสาธารณะไม่สำเร็จ: ${err.message || String(err)}`);
        }
      } else {
        addLog('error', 'เซสชันของคุณหมดอายุแล้ว กรุณาล็อกอินใหม่เพื่อจัดการระบบ');
      }
      setIsGridLoading(false);
      return;
    }

    try {
      const rows = await fetchWorksheetValues(activeSpreadsheetId, tabTitle, token);
      setActiveWorksheet(tabTitle);
      setSheetRows(rows);
      addLog('success', `สลับแผ่นสำเร็จ นำเข้าข้อมูลแถวแผ่นงาน ${tabTitle} ได้ ${rows.length} แถว`);
    } catch (err: any) {
      addLog('error', `เปลี่ยนแผ่นงานขัดข้อง: ${err.message}`);
    } finally {
      setIsGridLoading(false);
    }
  }, [activeSpreadsheetId, isCloudMode, localSpreadsheets, addLog]);

  // Handle load via URL or Sheet ID input
  const handleCustomImportSubmit = (e: FormEvent) => {
    e.preventDefault();
    let text = customInput.trim();
    if (!text) return;

    if (text.includes('docs.google.com')) {
      const match = text.match(/\/d\/([a-zA-Z0-9-_]+)/);
      if (match && match[1]) {
        text = match[1];
        addLog('info', `ตรวจจับลิงก์ Google Sheets: แตกไอดีตัวชีตได้สำเร็จคือ ${text}`);
      } else {
        addLog('error', 'ที่อยู่ลิงก์ Google Sheets ดังกล่าวไม่ถูกต้องตามหลักสากล');
        return;
      }
    }
    loadFileGrid(text);
  };

  // Create new Spreadsheet inside Google Drive
  const handleCreateSheetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!newSheetTitle.trim()) return;

    if (!isCloudMode) {
      addLog('warning', 'กรุณาเชื่อมต่อในโหมด Cloud ก่อน จึงจะสร้างสเปรดชีตบนบัญชี Google ไดรฟ์จริงของคุณได้');
      return;
    }

    const token = getAccessToken();
    if (!token) {
      addLog('error', 'สิทธิ์โทเค็นถูกปฏิเสธกรุณาล็อกอินใหม่');
      return;
    }

    try {
      addLog('info', `เริ่มระบุหัวข้อสร้างสเปรดชีตชื่อ: "${newSheetTitle.trim()}"`);
      const response = await createNewSpreadsheet(newSheetTitle.trim(), token);

      // Initialize the columns headers in the brand new cloud sheet
      addLog('info', 'กำลังเซตชีตคอลัมน์มาตรฐาน HubFree อัตโนมัติ...');
      const standardHeaders = [
        'Title', 'Category', 'Description', 'DetailedDescription', 'Views', 'Downloads', 'FileSize', 'ImageUrl', 'DownloadUrl', 'Rating'
      ];
      await appendRowToSpreadsheet(response.spreadsheetId, 'Sheet1', standardHeaders, token);

      addLog('success', `สร้างสเปรดชีตรอบโครงข่ายหลักสำเร็จแล้ว! ไอดี: ${response.spreadsheetId}`);
      setNewSheetTitle('');
      await loadFilesCatalog(token);
      await loadFileGrid(response.spreadsheetId, response.title);
    } catch (err: any) {
      addLog('error', `ไม่สามารถสร้างไฟล์สเปรดชีตใหม่ได้: ${err.message}`);
    }
  };

  // Google Sheets Cell changes in Admin table editor
  const handleCellUpdateSubmit = useCallback(async (r: number, c: number, value: string) => {
    if (!activeSpreadsheetId || !activeWorksheet) return;

    addLog('info', `กำลังส่งคำสั่งแก้ไขเซลล์ตาราง [แถวที่ ${r + 1}, คอลัมน์ที่ ${c + 1}] -> ค่าใหม่เป็น "${value}"`);

    if (!isCloudMode) {
      // Sandbox local save
      setLocalSpreadsheets((prev) =>
        prev.map((sheet) => {
          if (sheet.id === activeSpreadsheetId) {
            const sheetValues = [...(sheet.sheets[activeWorksheet] || [])];
            while (sheetValues.length <= r) sheetValues.push([]);
            const row = [...(sheetValues[r] || [])];
            while (row.length <= c) row.push('');
            row[c] = value;
            sheetValues[r] = row;
            return {
              ...sheet,
              sheets: { ...sheet.sheets, [activeWorksheet]: sheetValues }
            };
          }
          return sheet;
        })
      );
      setSheetRows((prev) => {
        const updated = [...prev];
        while (updated.length <= r) updated.push([]);
        const row = [...(updated[r] || [])];
        while (row.length <= c) row.push('');
        row[c] = value;
        updated[r] = row;
        return updated;
      });
      addLog('success', 'บันทึกเซลล์ลงฐานความจำ Sandbox ชั่วคราวสำเร็จ');
      setEditingCell(null);
      return;
    }

    // Google Sheets Cloud update
    const token = getAccessToken();
    if (!token) {
      addLog('error', 'สิทธิ์เชื่อมต่อหมดลง ส่งข้อมูลเซฟไม่ได้');
      return;
    }

    try {
      await updateCellInSpreadsheet(activeSpreadsheetId, activeWorksheet, r, c, value, token);
      setSheetRows((prev) => {
        const updated = [...prev];
        while (updated.length <= r) updated.push([]);
        const row = [...(updated[r] || [])];
        while (row.length <= c) row.push('');
        row[c] = value;
        updated[r] = row;
        return updated;
      });
      addLog('success', `อัปเดตบรรจุลงในไฟล์ Google Sheet คลาวด์สำเร็จ! [แถวที่ ${r + 1}]`);
    } catch (err: any) {
      addLog('error', `บันทึกข้อมูลเซลล์ลง Google Sheet ขัดข้อง: ${err.message}`);
    } finally {
      setEditingCell(null);
    }
  }, [activeSpreadsheetId, activeWorksheet, isCloudMode, addLog]);

  // Insert a whole product row to the database
  const handleAddProductSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeSpreadsheetId || !activeWorksheet) {
      addLog('warning', 'กรุณาเปิดไฟล์สเปรดชีตก่อนกดยื่นค่านำร่องบันทึกเพิ่มรายการ');
      return;
    }

    const rowValues = [
      newProduct.title || 'ไม่มีชื่อหัวข้อ',
      newProduct.category,
      newProduct.description || 'ไม่มีรายละเอียดอธิบายสั้น',
      newProduct.detailedDescription || '',
      newProduct.views,
      newProduct.downloads,
      newProduct.fileSize,
      newProduct.imageUrl || '/src/assets/images/hub_software_opensource_1796311368491.jpg',
      newProduct.downloadUrl || '',
      newProduct.rating
    ];

    addLog('info', 'กำลังยื่นบันทึกชุดผลิตภัณฑ์แถวใหม่เข้าสู่ชีต...', JSON.stringify(rowValues));

    if (!isCloudMode) {
      setLocalSpreadsheets((prev) =>
        prev.map((sheet) => {
          if (sheet.id === activeSpreadsheetId) {
            const sheetValues = [...(sheet.sheets[activeWorksheet] || [])];
            sheetValues.push(rowValues);
            return {
              ...sheet,
              sheets: { ...sheet.sheets, [activeWorksheet]: sheetValues }
            };
          }
          return sheet;
        })
      );
      setSheetRows((prev) => [...prev, rowValues]);
      addLog('success', 'บันทึกตารางสินค้าสำเร็จ (ในโหมด Sandbox)');
      pushToast('success', 'เพิ่มรายการสำเร็จ', newProduct.title);
      setShowAddForm(false);
      // Reset form fields
      setNewProduct({
        title: '',
        category: 'เครื่องมือ & บอทเทรด',
        description: '',
        detailedDescription: '',
        views: '0',
        downloads: '0',
        fileSize: '5.0 MB',
        imageUrl: '/src/assets/images/hub_trading_gold_1796311368436.jpg',
        downloadUrl: '',
        rating: '4.9'
      });
      return;
    }

    const token = getAccessToken();
    if (!token) {
      addLog('error', 'ระบบขาดการอนุญาต (Token Expired) กรุณาเชื่อมบัญชีใหม่');
      return;
    }

    try {
      await appendRowToSpreadsheet(activeSpreadsheetId, activeWorksheet, rowValues, token);
      setSheetRows((prev) => [...prev, rowValues]);
      addLog('success', `อัปโหลดบันทึกแถวใหม่ใส่ Google Sheet สำเร็จแล้ว: "${newProduct.title}"`);
      pushToast('success', 'เพิ่มรายการลง Google Sheets สำเร็จ', newProduct.title);
      setShowAddForm(false);
      setNewProduct({
        title: '',
        category: 'เครื่องมือ & บอทเทรด',
        description: '',
        detailedDescription: '',
        views: '0',
        downloads: '0',
        fileSize: '5.0 MB',
        imageUrl: '/src/assets/images/hub_trading_gold_1796311368436.jpg',
        downloadUrl: '',
        rating: '4.9'
      });
    } catch (err: any) {
      addLog('error', `ไม่สามารถเสริมข้อมูลลงใน Google Sheet ได้: ${err.message}`);
    }
  };

  // Google OAuth triggers
  const handleSignIn = async () => {
    setIsLoggingIn(true);
    addLog('info', `กำลังเปิดหน้าต่างลงชื่อเข้าใช้ Google Accounts... (โครงการ Firebase ที่ใช้งานอยู่: "${firebaseConfig.projectId}")`);
    addLog('info', `ที่อยู่เว็บปัจจุบันที่รันอยู่: "${window.location.hostname}" (ต้องมีชื่อโดเมนนี้ในหัวข้อ Authorized Domains ในโครงการข้างต้นด้วย)`);
    try {
      const res = await googleSignIn();
      if (res) {
        setUser(res.user);
        setNeedsAuth(false);
        setIsCloudMode(true);
        addLog('success', `ยินดีต้อนรับ! เข้าใช้สำเร็จภายใต้บัญชี: ${res.user.email}`);
        await loadFilesCatalog(res.accessToken);
      }
    } catch (err: any) {
      addLog('error', `เกิดข้อผิดพลาดในการเรียกใช้ Google OAuth: ${err.message || String(err)}`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logoutUser();
      localStorage.removeItem('direct_google_access_token');
      localStorage.removeItem('direct_google_user');
      localStorage.removeItem('hubfree_admin_mode');
      setIsAdminMode(false);
      setUser(null);
      setNeedsAuth(true);
      
      addLog('success', 'ออกจากระบบบัญชีแอดมินเรียบร้อยแล้ว แต่หน้าเว็บยังคงแสดงผลข้อมูลจาก Google Sheet เดิมแบบสาธารณะ');
      
      // Keep displaying the current Google Sheet, but load it using public unauthenticated access
      if (activeSpreadsheetId && activeSpreadsheetId !== 'hubfree-products-database') {
        loadFileGrid(activeSpreadsheetId, activeSpreadsheetName || undefined);
      } else {
        const defaultSheetId = GLOBAL_DEFAULT_SPREADSHEET_ID || 'hubfree-products-database';
        loadFileGrid(defaultSheetId);
      }
    } catch (err: any) {
      addLog('error', 'ล็อกเอาท์ขัดข้อง:', err.message);
    }
  };

  // Handle manual token submission (critical backup for Iframe limitations inside AI Studio!)
  const handleManualTokenApplied = async (token: string) => {
    setIsLoggingIn(true);
    addLog('info', 'กำลังประเมินสิทธิ์คีย์ Google Access Token ของคุณ...');
    try {
      const userProfile = await loginWithDirectAccessToken(token);
      if (userProfile) {
        setUser(userProfile);
        setNeedsAuth(false);
        setIsCloudMode(true);
        addLog('success', 'เชื่อมโทเค็นลงชื่อเข้าใช้งานสิทธิ์แบบกำหนดเองสำเร็จ (Manual Token Approved)', `ยินดีต้อนรับคุณ ${userProfile.displayName || userProfile.email}`);
        await loadFilesCatalog(token);
        setManualToken('');
        setShowTokenInput(false);
      }
    } catch (err: any) {
      addLog('error', `ตรวจสอบโทเค็นล้มเหลว: โทเค็นนี้ไม่ถูกต้อง หมดอายุ หรือไม่มีสิทธิ์เข้าถึง (รายละเอียด: ${err.message || String(err)})`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  // Save credentials & optionally reload to apply
  const handleSaveCustomCredentials = (firebaseJsonStr: string, clientIdStr: string, appsScriptUrlStr: string) => {
    try {
      // 1. Firebase Config Check
      const trimmedJson = firebaseJsonStr.trim();
      if (trimmedJson) {
        // Try parsing JSON to ensure it's valid
        const parsed = JSON.parse(trimmedJson);
        if (!parsed.apiKey || !parsed.authDomain) {
          throw new Error('โครงสร้าง JSON ของ Firebase CONFIG ขาดค่าที่จำเป็น (เช่น apiKey, authDomain)');
        }
        localStorage.setItem('custom_firebase_config', JSON.stringify(parsed));
      } else {
        localStorage.removeItem('custom_firebase_config');
      }

      // 2. Client ID check
      const trimmedClientId = clientIdStr.trim();
      if (trimmedClientId) {
        localStorage.setItem('custom_google_client_id', trimmedClientId);
      } else {
        localStorage.removeItem('custom_google_client_id');
      }

      // 3. Apps Script URL check
      const trimmedUrl = appsScriptUrlStr.trim();
      if (trimmedUrl) {
        if (!trimmedUrl.startsWith('https://script.google.com/')) {
          throw new Error('ลิงก์ Google Apps Script ต้องเริ่มด้วย https://script.google.com/');
        }
        localStorage.setItem('custom_apps_script_url', trimmedUrl);
        
        // Login the user as Direct Apps Script connect instantly!
        const appsScriptUser: any = {
          uid: 'apps-script-user',
          email: 'apps-script-admin@noinahub.com',
          displayName: 'แผงควบคุม Google Apps Script (Bypass คลาวด์สด)',
          photoURL: null,
          isAnonymous: false,
          metadata: {},
          providerData: [],
          phoneNumber: null,
          emailVerified: true,
        };
        localStorage.setItem('direct_google_access_token', 'apps-script-bypass');
        localStorage.setItem('direct_google_user', JSON.stringify(appsScriptUser));
      } else {
        localStorage.removeItem('custom_apps_script_url');
      }

      addLog('success', 'บันทึกการตั้งค่าสิทธิ์เรียบร้อย!', 'กำลังรีโหลดหน้าเว็บเพื่อเริ่มระบบประสานงานด้วยวิธีที่กำหนดใหม่...');
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (err: any) {
      addLog('error', `การประมวลผลการตั้งค่าคีย์ขัดข้อง: ${err.message || String(err)}`);
      alert(`⚠️ เกิดข้อผิดพลาด: ${err.message || String(err)}`);
    }
  };

  // Google Direct Implicit Flow Login with Client-side Client ID
  const handleTriggerImplicitFlow = () => {
    const clientId = customClientId.trim();
    if (!clientId) {
      addLog('error', 'กรุณาระบุ Google OAuth Client ID ก่อนดำเนินการ!');
      alert('⚠️ กรุณากรอก Google OAuth Client ID ก่อนใช้งานวิธีการเชื่อมต่อนี้ค่ะ');
      return;
    }

    const redirectUri = encodeURIComponent(window.location.origin);
    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(clientId)}&redirect_uri=${redirectUri}&response_type=token&scope=https://www.googleapis.com/auth/spreadsheets%20https://www.googleapis.com/auth/drive.metadata.readonly%20https://www.googleapis.com/auth/userinfo.profile%20https://www.googleapis.com/auth/userinfo.email`;
    
    addLog('info', `กำลังเปิดนำทางไป OAuth Consent ของ Google (Client ID: ${clientId.substring(0, 15)}...)`);
    window.location.href = authUrl;
  };

  // -------------------------------------------------------------
  // Parse Spreadsheet Cells `sheetRows` into list of typed products
  // -------------------------------------------------------------
  const products: HubItem[] = useMemo(() => {
    // If we have rows, loosely parse headers or use ordinal indexes
    if (!sheetRows || sheetRows.length < 2) {
      // If spreadsheet has no values, fallback beautifully to mock files so it never looks blank!
      const defaultMock = mockSpreadsheets.find(s => s.id === 'hubfree-products-database');
      const mockRows = defaultMock ? defaultMock.sheets['All Products'] : [];
      return parseRawRowsToProducts(mockRows);
    }

    return parseRawRowsToProducts(sheetRows);
  }, [sheetRows]);

  // Helper parser
  function parseRawRowsToProducts(rows: string[][]): HubItem[] {
    if (rows.length < 2) return [];
    const headers = rows[0].map((h) => (h ? h.trim().toLowerCase() : ''));

    // Loose header finding - including 'type' and 'ชนิด' for categories
    const titleIdx = findHeaderIndex(headers, ['title', 'product_name', 'product name', 'productname', 'name', 'ชือ', 'หัวข้อ', 'ชื่อสินค้า', 'ชื่อ', 'ชื่อแบรนด์', 'ชื่อโปรแกรม', 'ชื่อผลิตภัณฑ์']);
    const catIdx = findHeaderIndex(headers, ['category', 'category name', 'category_name', 'group', 'หมวดหมู่', 'กลุ่ม', 'หมวด']);
    const typeIdx = findHeaderIndex(headers, ['type', 'ประเภท', 'ชนิด', 'main_category', 'main category', 'maincategory']);
    const subCatIdx = findHeaderIndex(headers, ['subcategory', 'sub_category', 'sub category', 'หมวดหมู่ย่อย', 'ย่อย', 'subcat']);
    const descIdx = findHeaderIndex(headers, ['description', 'short description', 'short_description', 'shortdescription', 'รายละเอียด', 'คำอธิบาย', 'คำโปรย', 'รายละเอียดสั้น', 'รายละเอียดแบบย่อ', 'สปอยล์']);
    const detailedDescIdx = findHeaderIndex(headers, ['detaileddescription', 'detailed_description', 'detailed description', 'รายละเอียดโดยละเอียด', 'รายละเอียดตัวเต็ม', 'รายละเอียดเต็ม', 'รายละเอียดเจาะลึก', 'รีวิว']);
    const viewsIdx = findHeaderIndex(headers, ['views', 'view_count', 'view', 'viewcount', 'view count', 'views count', 'views_count', 'วิว', 'ยอดวิว', 'คนดู']);
    const downloadsIdx = findHeaderIndex(headers, ['downloads', 'download_count', 'downloadcount', 'download count', 'downloads count', 'downloads_count', 'ดาวน์โหลด', 'ยอดดาวน์โหลด', 'คนโหลด', 'จำนวนดาวน์โหลด']);
    const sizeIdx = findHeaderIndex(headers, ['size', 'file_size', 'filesize', 'file size', 'ขนาด', 'ขนาดไฟล์', 'ความจุ']);
    const lUrlIdx = findHeaderIndex(headers, ['imageurl', 'image_url', 'image url', 'screenshot', 'url รูป', 'รูปภาพ', 'ลิงก์รูป', 'รูปภาพประกอบ', 'ภาพ', 'ลิงก์ภาพ', 'bannerimage', 'banner_image', 'banner image', 'banner']);
    const dUrlIdx = findHeaderIndex(headers, ['downloadurl', 'download_url', 'download url', 'link', 'ลิงก์ดาวน์โหลด', 'ดาวน์โหลด', 'ลิงก์โหลด', 'ลิงก์', 'โหลด']);
    const rIdx = findHeaderIndex(headers, ['rating', 'score', 'star', 'stars', 'คะแนน', 'เรตติ้ง']);
    const videoIdx = findHeaderIndex(headers, ['video', 'videourl', 'video_url', 'video url', 'iframe', 'embed', 'player', 'ดูหนัง', 'ลิงก์หนัง', 'ตัวเล่น', 'เล่นหนัง', 'stream', 'stream_url', 'stream url', 'movie_url', 'movie url', 'link_video', 'link video']);

    return rows.slice(1).map((row) => {
      const getCell = (r: string[], idx: number, defaultIdx: number, defVal: string): string => {
        if (idx !== -1 && r[idx] !== undefined) return r[idx];
        if (defaultIdx !== -1 && r[defaultIdx] !== undefined) return r[defaultIdx];
        return defVal;
      };

      const title = getCell(row, titleIdx, 0, 'No Name');
      const category = getCell(row, catIdx, 1, 'Uncategorized');
      const description = getCell(row, descIdx, 2, 'No description available.');
      const detailedDescription = getCell(row, detailedDescIdx, 3, '');
      const views = getCell(row, viewsIdx, 4, '0');
      const downloads = getCell(row, downloadsIdx, -1, '0');
      const size = getCell(row, sizeIdx, 5, 'N/A');
      const rawImageUrl = getCell(row, lUrlIdx, 6, '');
      const rawDownloadUrl = getCell(row, dUrlIdx, 7, '#');
      const rating = getCell(row, rIdx, 8, '4.8');
      const rawVideo = videoIdx !== -1 ? getCell(row, videoIdx, -1, '') : '';

      const extractedType = typeIdx !== -1 ? getCell(row, typeIdx, -1, '') : '';
      const extractedSubcat = subCatIdx !== -1 ? getCell(row, subCatIdx, -1, '') : '';

      const imageUrl = convertDriveImageUrl(rawImageUrl);
      let downloadUrl = convertDriveDownloadUrl(rawDownloadUrl);

      // 1. Scan EVERY cell in the row to find any real iframe or streaming video URL (Playmogo, YouTube, etc.)
      let videoData = { isVideo: false, videoEmbedUrl: '', rawIframe: '', isIframeTag: false };

      // Check explicit rawVideo cell if mapped
      if (rawVideo) {
        const v = extractVideoEmbedData(rawVideo, category, extractedType);
        if (v.isVideo && v.videoEmbedUrl) videoData = v;
      }

      // Check ALL cells in the row for <iframe or dedicated streaming service
      if (!videoData.videoEmbedUrl) {
        for (const cell of row) {
          if (!cell || typeof cell !== 'string') continue;
          const trimmedCell = cell.trim();
          if (
            trimmedCell.includes('<iframe') || 
            trimmedCell.includes('&lt;iframe') ||
            trimmedCell.includes('playmogo.com') ||
            trimmedCell.includes('youtube.com') ||
            trimmedCell.includes('youtu.be') ||
            trimmedCell.includes('vimeo.com') ||
            trimmedCell.includes('dailymotion.com') ||
            trimmedCell.includes('vidhide') ||
            trimmedCell.includes('streamtape') ||
            trimmedCell.includes('dood') ||
            trimmedCell.includes('streamwish') ||
            trimmedCell.includes('filemoon')
          ) {
            const v = extractVideoEmbedData(trimmedCell, category, extractedType);
            if (v.isVideo && v.videoEmbedUrl) {
              videoData = v;
              break;
            }
          }
        }
      }

      // Check detailedDescription & description
      if (!videoData.videoEmbedUrl && detailedDescription) {
        const v = extractVideoEmbedData(detailedDescription, category, extractedType);
        if (v.isVideo && v.videoEmbedUrl) videoData = v;
      }
      if (!videoData.videoEmbedUrl && description) {
        const v = extractVideoEmbedData(description, category, extractedType);
        if (v.isVideo && v.videoEmbedUrl) videoData = v;
      }

      const isVideo = videoData.isVideo || 
                      category.includes('ดูหนัง') || 
                      category.includes('หนัง') || 
                      category.includes('movie') || 
                      category.includes('cinema') || 
                      category.includes('series') || 
                      extractedType.includes('movie') || 
                      extractedType.includes('หนัง');

      let finalVideoEmbedUrl = videoData.videoEmbedUrl ? extractCleanUrl(videoData.videoEmbedUrl) : '';
      
      // Do NOT set finalVideoEmbedUrl to a Google Drive URL as that causes "ต้องมีสิทธิ์เข้าถึง" permission block
      if (!finalVideoEmbedUrl && isVideo && downloadUrl && downloadUrl !== '#' && 
          (downloadUrl.startsWith('http://') || downloadUrl.startsWith('https://')) &&
          !downloadUrl.includes('drive.google.com') && !downloadUrl.includes('docs.google.com')) {
        finalVideoEmbedUrl = downloadUrl;
      }

      // If downloadUrl was missing or is an iframe, but we have finalVideoEmbedUrl, provide it as direct link
      if ((!downloadUrl || downloadUrl === '#' || downloadUrl.includes('<')) && finalVideoEmbedUrl) {
        downloadUrl = finalVideoEmbedUrl;
      }

      // Double-check downloadUrl is never raw HTML
      if (downloadUrl.includes('<') || downloadUrl.includes('>')) {
        downloadUrl = extractCleanUrl(downloadUrl) || '#';
      }

      // ตรวจสอบและแปลงโค้ด HTML Image จาก Google Sheet โดยตรงตามที่ผู้ใช้ต้องการ
      let isHtmlImage = false;
      let htmlImage = '';
      const trimmedRaw = (rawImageUrl || '').trim();
      if (trimmedRaw.includes('<img')) {
        isHtmlImage = true;
        const srcMatch = trimmedRaw.match(/src=["']([^"']+)["']/i);
        if (srcMatch && srcMatch[1]) {
          const srcUrl = srcMatch[1].trim();
          const driveId = getGoogleDriveId(srcUrl);
          if (driveId) {
            const workingUrl = `https://wsrv.nl/?url=${encodeURIComponent(`https://lh3.googleusercontent.com/d/${driveId}=s0`)}`;
            htmlImage = trimmedRaw.replace(srcMatch[1], workingUrl);
          } else {
            htmlImage = trimmedRaw;
          }
        } else {
          htmlImage = trimmedRaw;
        }
      }

      return {
        id: Math.random().toString(36).substr(2, 9),
        title,
        category,
        description,
        detailedDescription,
        views,
        downloads,
        fileSize: size,
        imageUrl,
        downloadUrl,
        rating,
        type: extractedType,
        subCategory: extractedSubcat,
        isHtmlImage,
        htmlImage,
        isVideo,
        videoEmbedUrl: finalVideoEmbedUrl,
        rawIframe: videoData.rawIframe
      };
    }).filter((item) => resolveItemActionUrl(item) !== null);
  }

  // Category counts for the 3 main categories
  const categoryCounts = useMemo(() => {
    const counts: Record<'All' | MainCategoryKey, number> = {
      All: products.length,
      Software: 0,
      Trading: 0,
      Entertainment: 0,
    };
    products.forEach((p) => {
      const cat = classifyItemCategory(p);
      counts[cat]++;
    });
    return counts;
  }, [products]);

  // Active sub-categories list based on current main tab
  const activeSubcategories = useMemo(() => {
    if (activeTab === 'Software') return SOFTWARE_SUBCATEGORIES;
    if (activeTab === 'Trading') return TRADING_SUBCATEGORIES;
    if (activeTab === 'Entertainment') return ENTERTAINMENT_SUBCATEGORIES;
    return [];
  }, [activeTab]);

  // Sub-category counts for the currently selected main category
  const activeSubcatCounts = useMemo(() => {
    const counts: Record<string, number> = { All: 0 };
    if (activeTab !== 'Software' && activeTab !== 'Trading' && activeTab !== 'Entertainment') {
      return counts;
    }
    const subList =
      activeTab === 'Software'
        ? SOFTWARE_SUBCATEGORIES
        : activeTab === 'Trading'
          ? TRADING_SUBCATEGORIES
          : ENTERTAINMENT_SUBCATEGORIES;
    subList.forEach((s) => {
      counts[s.id] = 0;
    });

    products.forEach((p) => {
      if (classifyItemCategory(p) !== activeTab) return;
      counts.All++;
      const haystack = `${p.title || ''} ${p.description || ''} ${p.category || ''} ${p.type || ''} ${p.subCategory || ''}`.toLowerCase();
      subList.forEach((sub) => {
        if (sub.id === 'All') return;
        if (sub.keywords.some((kw) => haystack.includes(kw))) {
          counts[sub.id]++;
        }
      });
    });
    return counts;
  }, [products, activeTab]);

  // Clean 3-category + search + subcategory filtering
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return products.filter((p) => {
      const itemCat = classifyItemCategory(p);
      const haystack = `${p.title || ''} ${p.description || ''} ${p.category || ''} ${p.type || ''} ${p.subCategory || ''}`.toLowerCase();

      if (q && !haystack.includes(q)) {
        return false;
      }

      if (activeTab === 'Home') {
        return true;
      }

      if (activeTab === 'Software' || activeTab === 'Trading' || activeTab === 'Entertainment') {
        if (itemCat !== activeTab) return false;

        if (selectedSubcat !== 'All') {
          const subList =
            activeTab === 'Software'
              ? SOFTWARE_SUBCATEGORIES
              : activeTab === 'Trading'
                ? TRADING_SUBCATEGORIES
                : ENTERTAINMENT_SUBCATEGORIES;
          const activeSub = subList.find((s) => s.id === selectedSubcat);
          if (activeSub && activeSub.keywords.length > 0) {
            const matched = activeSub.keywords.some((kw) => haystack.includes(kw));
            if (!matched) return false;
          }
        }
        return true;
      }

      return true;
    });
  }, [products, activeTab, searchQuery, selectedSubcat]);

  // Parse Spreadsheet Cells `sheetRows` + locally submitted real-time donations into Donation Logs list
  const donations = useMemo(() => {
    const activeSheet = localSpreadsheets.find((s: any) => s.id === activeSpreadsheetId);
    let rawDonations: string[][] = [];

    if (isCloudMode && activeSpreadsheetId) {
      const found = worksheets.find((w) => w.title === 'Donation Logs');
      if (found && activeWorksheet === 'Donation Logs') {
        rawDonations = sheetRows;
      }
    } else if (activeSpreadsheetId === 'hubfree-products-database') {
      rawDonations = activeSheet?.sheets['Donation Logs'] || [];
    }

    const sheetEntries =
      rawDonations && rawDonations.length >= 2
        ? rawDonations.slice(1).map((row) => ({
            name: row[0] || 'ผู้สนับสนุนไม่ระบุนาม',
            amount: row[1] || '50 บาท',
            date: row[2] || 'เมื่อเร็วๆ นี้',
            message: row[3] || 'ร่วมสนับสนุนค่าดูแลระบบและเซิร์ฟเวอร์',
            reference: row[4] || '',
          }))
        : [
            {
              name: 'คุณสมศักดิ์',
              amount: '200 บาท',
              date: '02/12/2026',
              message: 'ขอบคุณสำหรับเครื่องมือคำนวณ Lot และอินดิเคเตอร์ฟรีครับ',
            },
            {
              name: 'คุณอัมพร',
              amount: '100 บาท',
              date: '01/12/2026',
              message: 'สนับสนุนค่าเช่าเซิร์ฟเวอร์และคลังซอฟต์แวร์ Open Source ดีๆ ครับ',
            },
            {
              name: 'คุณสุรีย์',
              amount: '50 บาท',
              date: '30/11/2026',
              message: 'เว็บใช้งานง่าย สะอาดตา แวะมาสนับสนุนกาแฟให้ผู้พัฒนาครับ',
            },
          ];

    return [...submittedDonations, ...sheetEntries];
  }, [sheetRows, activeWorksheet, activeSpreadsheetId, worksheets, isCloudMode, localSpreadsheets, submittedDonations]);

  // Customer Pagination Calculation (Max 100 items per page with choices 20 / 50 / 100)
  const totalCatalogItems = filteredProducts.length;
  const totalPages = Math.max(1, Math.ceil(totalCatalogItems / itemsPerPage));

  useEffect(() => {
    if (currentPage > totalPages && totalPages > 0) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const handleItemsPerPageChange = (size: number) => {
    setItemsPerPage(size);
    setCurrentPage(1);
    try {
      localStorage.setItem('hubfree_items_per_page', String(size));
    } catch (e) {
      console.error(e);
    }
  };

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages || newPage === currentPage) return;
    setCurrentPage(newPage);
    setTimeout(() => {
      const el = document.getElementById('catalog-products-top') || document.getElementById('catalog-view');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 50);
  };

  const paginationInfo = useMemo(() => {
    if (totalCatalogItems === 0) {
      return { startItem: 0, endItem: 0, totalPages: 1 };
    }
    const startItem = (currentPage - 1) * itemsPerPage + 1;
    const endItem = Math.min(currentPage * itemsPerPage, totalCatalogItems);
    return { startItem, endItem, totalPages };
  }, [totalCatalogItems, currentPage, itemsPerPage, totalPages]);

  const visiblePagePills = useMemo(() => {
    const total = totalPages;
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i + 1);
    }
    const pills: (number | string)[] = [];
    if (currentPage <= 4) {
      for (let i = 1; i <= 5; i++) pills.push(i);
      pills.push('...');
      pills.push(total);
    } else if (currentPage >= total - 3) {
      pills.push(1);
      pills.push('...');
      for (let i = total - 4; i <= total; i++) pills.push(i);
    } else {
      pills.push(1);
      pills.push('...');
      pills.push(currentPage - 1);
      pills.push(currentPage);
      pills.push(currentPage + 1);
      pills.push('...');
      pills.push(total);
    }
    return pills;
  }, [totalPages, currentPage]);

  // Featured product spotlight (shown on page 1 when not on Trading tab where Calculator leads)
  const featuredProduct = useMemo(() => {
    if (currentPage !== 1 || filteredProducts.length === 0 || activeTab === 'Trading') return null;
    return filteredProducts[0];
  }, [filteredProducts, currentPage, activeTab]);

  // Grid products for the current page view
  const gridProducts = useMemo(() => {
    if (filteredProducts.length === 0) return [];
    if (currentPage === 1 && featuredProduct) {
      return filteredProducts.slice(1, itemsPerPage);
    }
    const startIdx = (currentPage - 1) * itemsPerPage;
    const endIdx = startIdx + itemsPerPage;
    return filteredProducts.slice(startIdx, endIdx);
  }, [filteredProducts, currentPage, itemsPerPage, featuredProduct]);

  // Compute displayed click/download count combining sheet baseline + live clicks
  const getDisplayedClickCount = useCallback(
    (item: HubItem) => {
      const base = parseInt(String(item.downloads || '0').replace(/[^0-9]/g, ''), 10) || 0;
      const extra = localClickCounts[item.title] || 0;
      return base + extra;
    },
    [localClickCounts]
  );

  // Real POST (JSON) Webhook: Log click event to Google Sheets when user clicks card action link
  const handleTrackItemClick = useCallback(
    async (
      product: HubItem,
      clickType: ActionLabelType,
      targetUrl: string
    ) => {
      const catKey = classifyItemCategory(product);
      const catLabel = CATEGORY_META[catKey].label;

      // 1. Update local click counter immediately
      setLocalClickCounts((prev) => {
        const next = { ...prev, [product.title]: (prev[product.title] || 0) + 1 };
        try {
          localStorage.setItem('hub_click_counts_v1', JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });

      const now = new Date();
      addLog('info', `บันทึกการกด "${clickType}": ${product.title}`, `ปลายทาง: ${targetUrl}`);

      // 2. Dispatch real POST (JSON) to Google Apps Script Webhook
      const result = await postToAppsScriptWebhook(
        {
          action: 'log_click',
          type: 'click',
          timestamp: now.toISOString(),
          date: formatThaiTimestamp(now),
          itemId: product.id,
          itemTitle: product.title,
          category: catLabel,
          clickType,
          targetUrl,
          spreadsheetId: activeSpreadsheetId || GLOBAL_DEFAULT_SPREADSHEET_ID,
          sheetTitle: 'Click Logs',
        },
        customAppsScriptUrl || undefined
      );

      if (result.ok) {
        addLog('success', `บันทึกสถิติลง Google Sheets สำเร็จ (${clickType})`, product.title);
        pushToast(
          'success',
          `บันทึกสถิติ "${clickType}" สำเร็จ`,
          `${product.title} — ส่งข้อมูลไปยัง Google Sheets แล้ว`
        );
      } else if (result.mode === 'unconfigured') {
        pushToast(
          'info',
          `เปิดลิงก์ในแท็บใหม่แล้ว (${clickType})`,
          'ตั้งค่า APPS_SCRIPT_URL ในหน้าสนับสนุนเพื่อบันทึกสถิติลง Google Sheets'
        );
      } else {
        addLog('warning', `ส่งข้อมูลสถิติไม่สำเร็จ: ${result.message}`);
        pushToast('warning', 'เปิดลิงก์แล้ว แต่บันทึกสถิติไม่สำเร็จ', result.message);
      }
    },
    [activeSpreadsheetId, customAppsScriptUrl, addLog, pushToast]
  );

  // Real POST (JSON) Webhook: Submit Donation / Tea Fee Log to Google Sheets
  const handleDonationSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = donorName.trim();
    const numericAmount = parseFloat(donationAmount);

    if (!cleanName) {
      pushToast('warning', 'กรุณาระบุชื่อผู้สนับสนุนหรือนามแฝง', 'ข้อมูลชื่อจำเป็นสำหรับการบันทึกในตาราง');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      pushToast('warning', 'กรุณาระบุจำนวนเงินที่ถูกต้อง', 'จำนวนเงินต้องมากกว่า 0 บาท');
      return;
    }

    setIsSubmittingDonation(true);
    const now = new Date();
    const formattedDate = formatThaiTimestamp(now);
    const amountText = `${numericAmount.toLocaleString()} บาท`;
    const cleanMessage = donationMessage.trim() || 'ร่วมสนับสนุนค่าเซิร์ฟเวอร์และพัฒนาเครื่องมือฟรี';
    const cleanRef = donationReference.trim();

    try {
      const result = await postToAppsScriptWebhook(
        {
          action: 'log_donation',
          type: 'donation',
          timestamp: now.toISOString(),
          date: formattedDate,
          donorName: cleanName,
          amount: numericAmount,
          amountText,
          reference: cleanRef || undefined,
          message: cleanMessage,
          spreadsheetId: activeSpreadsheetId || GLOBAL_DEFAULT_SPREADSHEET_ID,
          sheetTitle: 'Donation Logs',
        },
        customAppsScriptUrl || undefined
      );

      const newEntry = {
        name: cleanName,
        amount: amountText,
        date: formattedDate,
        message: cleanMessage,
        reference: cleanRef,
      };

      setSubmittedDonations((prev) => {
        const next = [newEntry, ...prev].slice(0, 50);
        try {
          localStorage.setItem('hub_submitted_donations_v1', JSON.stringify(next));
        } catch {
          // Ignore storage error
        }
        return next;
      });

      if (result.ok) {
        addLog('success', `บันทึกข้อมูลสนับสนุนลง Google Sheets สำเร็จ: ${cleanName} (${amountText})`);
        pushToast(
          'success',
          'บันทึกข้อมูลการสนับสนุนสำเร็จ!',
          `ขอบคุณคุณ ${cleanName} (${amountText}) ข้อมูลถูกส่งไปยัง Google Sheets เรียบร้อยแล้ว`
        );
      } else if (result.mode === 'unconfigured') {
        pushToast(
          'warning',
          'บันทึกข้อมูลไว้ในเครื่องแล้ว (ยังไม่ได้ตั้งค่า Webhook)',
          'กรุณาวาง Google Apps Script Web App URL ในช่องตั้งค่าด้านล่างเพื่อส่งเข้า Google Sheets จริง'
        );
      } else {
        addLog('error', `ส่งข้อมูลสนับสนุนไปยัง Google Sheets ล้มเหลว: ${result.message}`);
        pushToast('error', 'ไม่สามารถส่งข้อมูลไปยัง Google Sheets ได้', result.message);
      }

      setDonorName('');
      setDonationAmount('50');
      setDonationReference('');
      setDonationMessage('');
    } finally {
      setIsSubmittingDonation(false);
    }
  };

  // Save Webhook URL quickly from the Donate / Webhook Settings panel
  const handleQuickSaveWebhookUrl = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = webhookUrlDraft.trim();
    if (trimmed && !trimmed.startsWith('https://')) {
      pushToast('error', 'รูปแบบลิงก์ไม่ถูกต้อง', 'Google Apps Script Web App URL ต้องขึ้นต้นด้วย https://');
      return;
    }
    saveAppsScriptUrl(trimmed);
    setCustomAppsScriptUrl(trimmed || APPS_SCRIPT_URL);
    pushToast(
      'success',
      'บันทึก Google Apps Script URL เรียบร้อย',
      trimmed ? 'ระบบพร้อมส่งข้อมูลแบบ POST (JSON) ไปยังสคริปต์ของคุณแล้ว' : 'รีเซ็ตกลับไปใช้ค่าเริ่มต้นแล้ว'
    );
  };

  const handleCopyWebhookTemplate = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_WEBHOOK_TEMPLATE);
      setWebhookCopied(true);
      pushToast('success', 'คัดลอกโค้ด Google Apps Script แล้ว', 'นำไปวางใน Extensions > Apps Script และ Deploy เป็น Web App');
      window.setTimeout(() => setWebhookCopied(false), 2500);
    } catch {
      pushToast('warning', 'ไม่สามารถคัดลอกอัตโนมัติได้', 'กรุณาคลิกเลือกโค้ดในกล่องและกด Ctrl+C');
    }
  };

  return (
    <div className="min-h-screen bg-[#070b13] text-slate-100 flex flex-col font-sans selection:bg-amber-500 selection:text-slate-950">
      {/* Main Header & Navigation */}
      <header className="bg-[#0b101c]/95 border-b border-slate-800/80 sticky top-0 z-40 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
          {/* Brand Logo Group */}
          <button
            type="button"
            onClick={() => {
              navigateToTab('Home');
              setSearchQuery('');
              setSelectedSubcat('All');
            }}
            className="flex items-center gap-3 text-left cursor-pointer group shrink-0 bg-transparent border-none p-0"
          >
            <div className="w-9 h-9 bg-amber-500 rounded-xl flex items-center justify-center font-black text-slate-950 text-base tracking-tight group-hover:bg-amber-400 transition-colors shrink-0">
              AH
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap">
                All-in-One <span className="text-amber-400">Hub</span>
              </h1>
              <p className="hidden xl:block text-[11px] text-slate-400 leading-tight whitespace-nowrap">
                บทความความรู้การเทรด Forex/Gold, Hosting &amp; โดเมน และซอฟต์แวร์ Open Source
              </p>
            </div>
          </button>

          {/* Desktop Main Navigation */}
          <nav
            aria-label="เมนูหมวดหมู่หลัก"
            className="hidden lg:flex items-center gap-1 bg-slate-950/90 p-1 rounded-xl border border-slate-800/90 overflow-x-auto whitespace-nowrap"
          >
            <button
              type="button"
              onClick={() => navigateToTab('Home')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === 'Home'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <span>หน้าแรก</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('Articles', null)}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === 'Articles'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>บทความ &amp; คู่มือ</span>
              <span
                className={`font-mono tabular-nums text-[10px] ${
                  activeTab === 'Articles' ? 'text-slate-900/80' : 'text-slate-500'
                }`}
              >
                {ORIGINAL_ARTICLES.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('Hosting')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === 'Hosting'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Server className="w-3.5 h-3.5 shrink-0" />
              <span>เช่า Hosting &amp; โดเมน</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('Trading')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === 'Trading'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span>เครื่องมือ &amp; บอทเทรด</span>
              <span
                className={`font-mono tabular-nums text-[10px] ${
                  activeTab === 'Trading' ? 'text-slate-900/80' : 'text-slate-500'
                }`}
              >
                {categoryCounts.Trading}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('Software')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === 'Software'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Package className="w-3.5 h-3.5 shrink-0" />
              <span>คลังซอฟต์แวร์</span>
              <span
                className={`font-mono tabular-nums text-[10px] ${
                  activeTab === 'Software' ? 'text-slate-900/80' : 'text-slate-500'
                }`}
              >
                {categoryCounts.Software}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('Entertainment')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === 'Entertainment'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Compass className="w-3.5 h-3.5 shrink-0" />
              <span>ศูนย์รวมความบันเทิง</span>
              <span
                className={`font-mono tabular-nums text-[10px] ${
                  activeTab === 'Entertainment' ? 'text-slate-900/80' : 'text-slate-500'
                }`}
              >
                {categoryCounts.Entertainment}
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('Donate')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeTab === 'Donate'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Heart className="w-3.5 h-3.5 shrink-0" />
              <span>สนับสนุน</span>
            </button>

            {isAdminMode && (
              <button
                type="button"
                onClick={() => setActiveTab('SheetsConfig')}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  activeTab === 'SheetsConfig'
                    ? 'bg-indigo-600 text-white font-bold'
                    : 'text-indigo-400 hover:text-white hover:bg-indigo-950/50 border border-indigo-900/60'
                }`}
              >
                <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                <span>จัดการ Google Sheets</span>
              </button>
            )}
          </nav>

          {/* Mobile Quick Controls & Hamburger Menu Toggle */}
          <div className="flex lg:hidden items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigateToTab('Hosting')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                activeTab === 'Hosting'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'bg-slate-900 border border-slate-800 text-amber-400 hover:bg-slate-800'
              }`}
            >
              <Server className="w-3.5 h-3.5 shrink-0" />
              <span>Hosting</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'ปิดเมนูนำทาง' : 'เปิดเมนูนำทาง'}
              className="w-11 h-11 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Hamburger Dropdown Navigation Menu */}
        {mobileMenuOpen && (
          <nav
            aria-label="เมนูนำทางมือถือ"
            className="lg:hidden border-t border-slate-800/90 bg-[#0b101c] px-4 py-3 space-y-1.5"
          >
            <button
              type="button"
              onClick={() => navigateToTab('Home')}
              className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center justify-between ${
                activeTab === 'Home'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Home className="w-4 h-4 shrink-0" />
                <span>หน้าแรก</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('Articles', null)}
              className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center justify-between ${
                activeTab === 'Articles'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 shrink-0" />
                <span>บทความ &amp; คู่มือ</span>
              </span>
              <span className="font-mono tabular-nums text-xs opacity-75">{ORIGINAL_ARTICLES.length}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('Hosting')}
              className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center justify-between ${
                activeTab === 'Hosting'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-200 hover:text-white hover:bg-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Server className="w-4 h-4 shrink-0" />
                <span>เช่า Hosting &amp; โดเมน</span>
              </span>
              <span className="text-[11px] opacity-75">NOINASHOP</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('Trading')}
              className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center justify-between ${
                activeTab === 'Trading'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <TrendingUp className="w-4 h-4 shrink-0" />
                <span>เครื่องมือ &amp; บอทเทรด</span>
              </span>
              <span className="font-mono tabular-nums text-xs opacity-75">{categoryCounts.Trading}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('Software')}
              className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center justify-between ${
                activeTab === 'Software'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Package className="w-4 h-4 shrink-0" />
                <span>คลังซอฟต์แวร์</span>
              </span>
              <span className="font-mono tabular-nums text-xs opacity-75">{categoryCounts.Software}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('Entertainment')}
              className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center justify-between ${
                activeTab === 'Entertainment'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Compass className="w-4 h-4 shrink-0" />
                <span>ศูนย์รวมความบันเทิง</span>
              </span>
              <span className="font-mono tabular-nums text-xs opacity-75">{categoryCounts.Entertainment}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToTab('Donate')}
              className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center justify-between ${
                activeTab === 'Donate'
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Heart className="w-4 h-4 shrink-0" />
                <span>สนับสนุน</span>
              </span>
            </button>

            <a
              href={HOSTING_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold text-amber-400 hover:bg-slate-900 border border-slate-800/90 flex items-center justify-between no-underline transition-colors"
            >
              <span>ไปที่หน้าร้าน NOINASHOP Hosting &amp; Domain</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>

            {isAdminMode && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('SheetsConfig');
                  setMobileMenuOpen(false);
                }}
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer flex items-center gap-2.5 ${
                  activeTab === 'SheetsConfig'
                    ? 'bg-indigo-600 text-white font-bold'
                    : 'text-indigo-400 hover:text-white hover:bg-indigo-950/50 border border-indigo-900/60'
                }`}
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span>จัดการ Google Sheets</span>
              </button>
            )}
          </nav>
        )}
      </header>

      {/* Primary Dashboard Container */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Admin Cloud/Sandbox quick bar */}
        {isAdminMode && activeTab !== 'SheetsConfig' && (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-[#0b101c] border border-slate-800 rounded-xl text-xs text-slate-400">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                แหล่งข้อมูลฐานข้อมูลปัจจุบัน:
                <strong className={isCloudMode ? 'text-emerald-400 ml-1.5' : 'text-amber-400 ml-1.5'}>
                  {isCloudMode
                    ? `Google Sheets ออนไลน์ (${activeSpreadsheetName || 'ฐานข้อมูลหลัก'})`
                    : 'ฐานข้อมูลตัวอย่างภายในแอป (Sandbox)'}
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('SheetsConfig')}
              className="bg-slate-900 hover:bg-slate-800 text-amber-400 hover:text-white px-3 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-800 cursor-pointer transition-colors"
            >
              จัดการฐานข้อมูล Google Sheets
            </button>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 1: CATALOG VIEW (Home, Software, Trading, Entertainment) */}
        {/* ------------------------------------------------------------- */}
        {(activeTab === 'Home' ||
          activeTab === 'Software' ||
          activeTab === 'Trading' ||
          activeTab === 'Entertainment') && (
          <div className="space-y-6" id="catalog-view">
            {/* Worksheets switcher if connected Google Sheet has multiple tabs */}
            {worksheets.length > 1 && (
              <div className="bg-[#0b101c] px-4 py-3.5 rounded-2xl border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="text-center sm:text-left">
                  <span className="text-xs font-bold text-slate-200 block">
                    เลือกแผ่นงานฐานข้อมูล (Worksheet)
                  </span>
                  <p className="text-[11px] text-slate-400">
                    กำลังแสดงข้อมูลจากแผ่นงาน <strong className="text-amber-400">"{activeWorksheet}"</strong>
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 bg-slate-950 border border-slate-800 p-1 rounded-xl max-w-full overflow-x-auto">
                  {worksheets.map((w, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleTabChange(w.title)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                        activeWorksheet === w.title
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-slate-400 hover:text-white hover:bg-slate-900'
                      }`}
                    >
                      {w.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* HOMEPAGE DOMAIN SEARCH BOX — Placed above featured articles on Home page */}
            {activeTab === 'Home' && currentPage === 1 && !searchQuery.trim() && (
              <DomainSearchBox
                variant="home"
                onViewHostingPage={() => navigateToTab('Hosting')}
                onDomainCheck={(domain) =>
                  pushToast(
                    'info',
                    `กำลังตรวจสอบโดเมน ${domain}`,
                    'ระบบส่งคำค้นหาไปยังหน้าผลลัพธ์ของ NOINASHOP ในแท็บใหม่แล้ว'
                  )
                }
                onValidationError={(msg) => pushToast('warning', msg)}
              />
            )}

            {/* FEATURED EDITORIAL ARTICLES PREVIEW — Shown at top of Home page 1 */}
            {activeTab === 'Home' && currentPage === 1 && !searchQuery.trim() && (
              <section
                aria-label="บทความและคู่มือแนะนำ"
                className="bg-[#0b101c] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
              >
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-400">
                      <BookOpen className="w-4 h-4" />
                      <span>บทความและคู่มือต้นฉบับโดยทีมงาน potnuengshop.com</span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                      คลังความรู้การเทรด Forex/Gold และคู่มือซอฟต์แวร์ Open Source
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
                      ศึกษาแนวทางการบริหารความเสี่ยง คำนวณขนาด Lot สำหรับทองคำ (XAUUSD) และวิธีใช้งานโปรแกรม Open Source ที่ปลอดภัยพร้อมเครื่องคำนวณออนไลน์ฟรี
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => navigateToTab('Trading')}
                      className="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold px-3.5 py-2 rounded-xl cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                    >
                      <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                      <span>เครื่องคำนวณการเทรด</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToTab('Articles', null)}
                      className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-4 py-2 rounded-xl cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                    >
                      <span>อ่านบทความทั้งหมด ({ORIGINAL_ARTICLES.length})</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {[ORIGINAL_ARTICLES[0], ORIGINAL_ARTICLES[1], ORIGINAL_ARTICLES[6], ORIGINAL_ARTICLES[7]]
                    .filter(Boolean)
                    .map((article) => (
                      <article
                        key={article.id}
                        className="bg-[#070b13] border border-slate-800 hover:border-amber-500/40 rounded-xl overflow-hidden flex flex-col justify-between transition-colors group"
                      >
                        <div className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span className="text-amber-400 font-semibold truncate">{article.category}</span>
                            <span className="shrink-0 font-mono">{article.readMinutes} นาที</span>
                          </div>
                          <h3 className="text-sm font-bold text-white group-hover:text-amber-400 transition-colors leading-snug line-clamp-2">
                            <button
                              type="button"
                              onClick={() => navigateToTab('Articles', article.slug)}
                              className="text-left bg-transparent border-none p-0 text-inherit cursor-pointer"
                            >
                              {article.title}
                            </button>
                          </h3>
                          <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed">
                            {article.summary}
                          </p>
                        </div>
                        <div className="px-4 pb-4 pt-2 border-t border-slate-800/70 flex items-center justify-between text-[11px]">
                          <span className="text-slate-500">{article.publishedAt}</span>
                          <button
                            type="button"
                            onClick={() => navigateToTab('Articles', article.slug)}
                            className="text-amber-400 hover:text-amber-300 font-semibold inline-flex items-center gap-0.5 cursor-pointer bg-transparent border-none p-0"
                          >
                            <span>อ่านต่อ</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    ))}
                </div>
              </section>
            )}

            {/* INTERACTIVE TRADING CALCULATOR — Top of Trading Tab */}
            {activeTab === 'Trading' && <TradingCalculator />}

            {/* Search & Section Header Bar */}
            <div className="bg-[#0b101c] p-5 rounded-2xl border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-lg font-bold text-white tracking-tight">
                  {activeTab === 'Home' && 'สารบัญแหล่งข้อมูล Open Source, เครื่องมือเทรด และสื่อสร้างสรรค์'}
                  {activeTab === 'Software' && 'คลังข้อมูลซอฟต์แวร์ (Freeware & Open Source)'}
                  {activeTab === 'Trading' && 'แหล่งข้อมูลเครื่องมือวิเคราะห์กราฟ & บอท EA (MT4 / MT5 / TradingView)'}
                  {activeTab === 'Entertainment' && 'รวมลิงก์สื่อความรู้ ภาพยนตร์ Open Movie และเพลงผ่อนคลาย'}
                </h2>
                <p className="text-xs text-slate-400">
                  {activeTab === 'Home' &&
                    'รวบรวมข้อมูลรีวิวเบื้องต้นและลิงก์เชื่อมต่อไปยังเว็บไซต์ทางการของผู้พัฒนาและแหล่งเผยแพร่ที่ถูกต้องตามกฎหมาย'}
                  {activeTab === 'Software' &&
                    'คัดสรรซอฟต์แวร์ใช้งานฟรีและโอเพนซอร์สพร้อมลิงก์ตรงไปยังหน้าเว็บไซต์ทางการของผู้พัฒนา'}
                  {activeTab === 'Trading' &&
                    'รวมเครื่องคำนวณการเทรดและแหล่งศึกษาโค้ด MQL/อินดิเคเตอร์เพื่อฝึกวิเคราะห์และบริหารความเสี่ยง'}
                  {activeTab === 'Entertainment' &&
                    'แนะนำภาพยนตร์สั้น Open Movie ภายใต้สัญญาอนุญาตเปิด สารคดี และเพลย์ลิสต์ฟังผ่อนคลายจากช่องทางทางการ'}
                </p>
              </div>
              <div className="relative w-full md:w-96 shrink-0">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
                <input
                  type="text"
                  placeholder="ค้นหาชื่อรายการ, โปรแกรม, EA หรือหมวดหมู่..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#070b13] border border-slate-800 text-white rounded-xl py-2.5 pl-10 pr-16 text-xs focus:outline-none focus:border-amber-500 transition-colors"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white px-2 py-0.5 rounded-md cursor-pointer"
                  >
                    ล้างคำ
                  </button>
                )}
              </div>
            </div>

            {/* Compact Segmented Sub-Category Filter Bar (Consolidated per Main Category) */}
            {activeSubcategories.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0b101c] px-4 py-3 rounded-2xl border border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeSubcategories.map((subcat) => {
                    const isSelected = selectedSubcat === subcat.id;
                    const count = activeSubcatCounts[subcat.id] || 0;
                    const IconComponent = subcat.icon;
                    return (
                      <button
                        key={subcat.id}
                        type="button"
                        onClick={() => setSelectedSubcat(subcat.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                          isSelected
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'bg-slate-950/80 text-slate-300 hover:text-white hover:bg-slate-900 border border-slate-800/80'
                        }`}
                      >
                        <IconComponent className="w-3.5 h-3.5 shrink-0" />
                        <span>{subcat.name}</span>
                        <span
                          className={`font-mono tabular-nums text-[11px] ${
                            isSelected ? 'text-slate-900/80' : 'text-slate-500'
                          }`}
                        >
                          ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>
                {selectedSubcat !== 'All' && (
                  <button
                    type="button"
                    onClick={() => setSelectedSubcat('All')}
                    className="text-xs text-amber-400 hover:text-amber-300 font-semibold cursor-pointer"
                  >
                    แสดงทั้งหมดในหมวดนี้
                  </button>
                )}
              </div>
            )}

            {/* Empty Search State */}
            {filteredProducts.length === 0 && (
              <div className="bg-[#0b101c] text-center p-14 rounded-2xl border border-slate-800 space-y-3">
                <FolderLock className="w-12 h-12 text-slate-600 mx-auto" />
                <h3 className="text-base font-bold text-white">ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา</h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  ลองเปลี่ยนคำค้นหา ล้างตัวกรองหมวดหมู่ย่อย หรือตรวจสอบรายการในฐานข้อมูล Google Sheets
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedSubcat('All');
                    setActiveTab('Home');
                  }}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer transition-colors"
                >
                  กลับสู่รายการทั้งหมด
                </button>
              </div>
            )}

            {/* Featured Spotlight Card (Page 1 on Home / Software / Entertainment) */}
            {featuredProduct && (() => {
              const featCatKey = classifyItemCategory(featuredProduct);
              const featMeta = CATEGORY_META[featCatKey];
              const featUrl = resolveItemActionUrl(featuredProduct);
              const featClicks = getDisplayedClickCount(featuredProduct);
              return (
                <div
                  className="bg-[#0f1626] rounded-2xl overflow-hidden border border-slate-800 hover:border-slate-700 transition-colors grid grid-cols-1 lg:grid-cols-5"
                  id="hero-showcase"
                >
                  <div className="lg:col-span-3 p-6 sm:p-8 flex flex-col justify-between space-y-5">
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span className="text-amber-400 font-semibold">{featMeta.label}</span>
                        <span>•</span>
                        <span>รายการแนะนำ</span>
                        <span>•</span>
                        <span className="font-mono tabular-nums text-amber-400 flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          {featuredProduct.rating}
                        </span>
                      </div>

                      <h3 className="text-2xl sm:text-3xl font-bold text-white leading-tight tracking-tight">
                        {featuredProduct.title}
                      </h3>

                      <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                        {getCleanPreviewText(featuredProduct.description)}
                      </p>
                    </div>

                    {/* Clean Key Metrics Row */}
                    <div className="grid grid-cols-3 gap-3 bg-[#070b13] border border-slate-800/80 p-4 rounded-xl text-center">
                      <div>
                        <span className="text-[11px] text-slate-500 block">ยอดเข้าชม</span>
                        <p className="text-sm font-bold text-slate-200 font-mono tabular-nums mt-0.5">
                          {(Number(String(featuredProduct.views).replace(/[^0-9]/g, '')) || 0).toLocaleString()}
                        </p>
                      </div>
                      <div className="border-x border-slate-800">
                        <span className="text-[11px] text-slate-500 block">ยอดเข้าชมลิงก์</span>
                        <p className="text-sm font-bold text-emerald-400 font-mono tabular-nums mt-0.5">
                          {featClicks.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-500 block">ขนาด / รูปแบบ</span>
                        <p className="text-sm font-bold text-amber-400 mt-0.5 truncate">
                          {featuredProduct.fileSize}
                        </p>
                      </div>
                    </div>

                    {/* Primary & Secondary Actions */}
                    <div className="flex flex-wrap items-center gap-3">
                      {featUrl && (
                        <a
                          href={featUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleTrackItemClick(featuredProduct, featMeta.actionLabel, featUrl)}
                          className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-5 py-3 rounded-xl inline-flex items-center gap-2 transition-colors no-underline"
                        >
                          {featCatKey === 'Entertainment' ? (
                            <Compass className="w-4 h-4" />
                          ) : featCatKey === 'Trading' ? (
                            <Wrench className="w-4 h-4" />
                          ) : (
                            <Globe className="w-4 h-4" />
                          )}
                          <span>{featMeta.actionLabel}</span>
                          <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => setSelectedProduct(featuredProduct)}
                        className="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 py-3 px-5 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 transition-colors"
                      >
                        <HelpCircle className="w-4 h-4 text-slate-400" />
                        <span>ดูรายละเอียดเพิ่มเติม</span>
                      </button>
                    </div>
                  </div>

                  {/* Hero Cover Image */}
                  <div className="lg:col-span-2 relative min-h-[260px] bg-slate-950 overflow-hidden">
                    {featuredProduct.isHtmlImage && featuredProduct.htmlImage ? (
                      <div
                        className="w-full h-full [&>img]:w-full [&>img]:h-full [&>img]:object-cover"
                        dangerouslySetInnerHTML={{ __html: featuredProduct.htmlImage }}
                      />
                    ) : (
                      <img
                        src={featuredProduct.imageUrl || featMeta.fallbackImage}
                        alt={featuredProduct.title}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                        data-original-drive-id={getGoogleDriveId(featuredProduct.imageUrl || '') || undefined}
                        onError={handleImageError}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f1626] via-transparent to-transparent pointer-events-none" />
                  </div>
                </div>
              );
            })()}

            {/* Catalog Grid Section with Top & Bottom Pagination Controls */}
            {totalCatalogItems > 0 && (
              <div className="space-y-5" id="catalog-products-section">
                {/* Scroll Target Anchor */}
                <div id="catalog-products-top" className="scroll-mt-24" />

                {/* Top Pagination & Controls Bar */}
                <div className="bg-[#0b101c] px-4 py-3.5 rounded-2xl border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h4 className="text-sm font-bold text-white">รายการทั้งหมดในหมวดนี้</h4>
                      <span className="text-xs font-mono tabular-nums text-amber-400 font-semibold">
                        {totalCatalogItems.toLocaleString()} รายการ
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      แสดงลำดับที่{' '}
                      <strong className="text-slate-200 font-mono tabular-nums">
                        {paginationInfo.startItem}–{paginationInfo.endItem}
                      </strong>{' '}
                      (หน้า {currentPage}/{paginationInfo.totalPages})
                    </p>
                  </div>

                  {/* Per-Page Selector (20 / 50 / 100) & Quick Arrows */}
                  <div className="flex flex-wrap items-center gap-2.5 justify-between sm:justify-end">
                    <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                      <span className="text-[11px] text-slate-400 px-2 select-none">ต่อหน้า:</span>
                      {[20, 50, 100].map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => handleItemsPerPageChange(size)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold font-mono tabular-nums transition-colors cursor-pointer ${
                            itemsPerPage === size
                              ? 'bg-amber-500 text-slate-950 font-bold'
                              : 'text-slate-400 hover:text-white hover:bg-slate-900'
                          }`}
                          title={`แสดง ${size} รายการต่อหน้า`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800">
                      <button
                        type="button"
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage <= 1}
                        className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-900 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        title="หน้าก่อนหน้า"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <span className="text-xs font-semibold px-2 text-slate-300 font-mono tabular-nums select-none">
                        {currentPage}/{paginationInfo.totalPages}
                      </span>
                      <button
                        type="button"
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage >= paginationInfo.totalPages}
                        className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-900 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                        title="หน้าถัดไป"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Grid Products Cards */}
                {gridProducts.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {gridProducts.map((p, index) => {
                      const catKey = classifyItemCategory(p);
                      const catMeta = CATEGORY_META[catKey];
                      const actionUrl = resolveItemActionUrl(p);
                      const displayedClicks = getDisplayedClickCount(p);

                      return (
                        <article
                          key={p.id || index}
                          className="bg-[#0b101c] rounded-2xl overflow-hidden border border-slate-800 hover:border-amber-500/40 transition-all duration-200 flex flex-col justify-between group"
                        >
                          {/* Image Cover Header */}
                          <div className="relative h-44 bg-slate-950 overflow-hidden">
                            {p.isHtmlImage && p.htmlImage ? (
                              <div
                                className="w-full h-full [&>img]:w-full [&>img]:h-full [&>img]:object-cover group-hover:scale-105 transition-transform duration-500"
                                dangerouslySetInnerHTML={{ __html: p.htmlImage }}
                              />
                            ) : (
                              <img
                                src={p.imageUrl || catMeta.fallbackImage}
                                alt={p.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                referrerPolicy="no-referrer"
                                data-original-drive-id={getGoogleDriveId(p.imageUrl || '') || undefined}
                                onError={handleImageError}
                              />
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-[#0b101c] via-[#0b101c]/20 to-transparent pointer-events-none" />
                          </div>

                          {/* Card Body */}
                          <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                                <span className="text-amber-400 font-semibold truncate">{catMeta.label}</span>
                                <span className="font-mono tabular-nums flex items-center gap-1 shrink-0 text-slate-300">
                                  <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                                  {p.rating}
                                </span>
                              </div>

                              <h4 className="text-base font-bold text-white group-hover:text-amber-400 transition-colors line-clamp-1">
                                {p.title}
                              </h4>

                              <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                                {getCleanPreviewText(p.description)}
                              </p>
                            </div>

                            {/* Compact Stats Row */}
                            <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 font-mono tabular-nums">
                              <span className="flex items-center gap-1 text-emerald-400" title="ยอดเข้าชมลิงก์">
                                <ExternalLink className="w-3 h-3" />
                                {displayedClicks.toLocaleString()}
                              </span>
                              <span className="flex items-center gap-1">
                                <Eye className="w-3 h-3 text-slate-500" />
                                {(Number(String(p.views).replace(/[^0-9]/g, '')) || 0).toLocaleString()}
                              </span>
                              <span className="text-slate-300 truncate max-w-[90px]">{p.fileSize}</span>
                            </div>

                            {/* Action Buttons */}
                            <div className="grid grid-cols-5 gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedProduct(p)}
                                className="col-span-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-200 text-xs font-semibold py-2.5 px-2.5 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1"
                              >
                                <span>รายละเอียด</span>
                              </button>

                              {actionUrl && (
                                <a
                                  href={actionUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => handleTrackItemClick(p, catMeta.actionLabel, actionUrl)}
                                  className="col-span-3 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold py-2.5 px-3 rounded-xl transition-colors flex items-center justify-center gap-1.5 no-underline"
                                >
                                  {catKey === 'Entertainment' ? (
                                    <Compass className="w-3.5 h-3.5 shrink-0" />
                                  ) : catKey === 'Trading' ? (
                                    <Wrench className="w-3.5 h-3.5 shrink-0" />
                                  ) : (
                                    <Globe className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                  <span className="truncate">{catMeta.actionLabel}</span>
                                  <ExternalLink className="w-3 h-3 opacity-75 shrink-0" />
                                </a>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {/* Bottom Full Pagination Navigator */}
                <div className="bg-[#0b101c] p-4 sm:p-5 rounded-2xl border border-gray-800 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-4 select-none">
                  
                  {/* Page Summary */}
                  <div className="text-xs text-gray-400 text-center sm:text-left font-sans">
                    แสดงหน้า <span className="font-bold text-amber-400 font-mono">{currentPage}</span> จากทั้งหมด <span className="font-bold text-white font-mono">{paginationInfo.totalPages}</span> หน้า (รวม <span className="font-bold text-amber-400 font-mono">{totalCatalogItems}</span> รายการ)
                  </div>

                  {/* Primary Navigation Controls with Arrows & Number Pills */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5 max-w-full">
                    {/* First Page button */}
                    <button
                      type="button"
                      onClick={() => handlePageChange(1)}
                      disabled={currentPage <= 1}
                      className="flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold bg-gray-950 border border-gray-850 text-gray-300 hover:text-white hover:bg-gray-900 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                      title="ไปหน้าแรกสุด"
                    >
                      <ChevronsLeft className="w-4 h-4" />
                      <span className="hidden sm:inline">หน้าแรก</span>
                    </button>

                    {/* Previous Page arrow button */}
                    <button
                      type="button"
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage <= 1}
                      className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-gray-950 border border-gray-850 text-amber-400 hover:bg-gray-900 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                      title="หน้าก่อนหน้า"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>ก่อนหน้า</span>
                    </button>

                    {/* Page Numbers */}
                    <div className="flex items-center gap-1 overflow-x-auto max-w-full py-1">
                      {visiblePagePills.map((pill, idx) => {
                        if (pill === '...') {
                          return (
                            <span key={`dots-${idx}`} className="px-2 py-1 text-gray-500 font-mono text-xs select-none">
                              •••
                            </span>
                          );
                        }
                        const pageNum = Number(pill);
                        const isActive = pageNum === currentPage;
                        return (
                          <button
                            key={`page-${pageNum}`}
                            type="button"
                            onClick={() => handlePageChange(pageNum)}
                            className={`min-w-[36px] h-9 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              isActive
                                ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/25 ring-2 ring-amber-400 font-black'
                                : 'bg-gray-950 border border-gray-800 text-gray-300 hover:text-white hover:bg-gray-900 hover:border-gray-700'
                            }`}
                          >
                            {pageNum}
                          </button>
                        );
                      })}
                    </div>

                    {/* Next Page arrow button */}
                    <button
                      type="button"
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage >= paginationInfo.totalPages}
                      className="flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-400 text-black font-black shadow-md shadow-amber-500/10 disabled:opacity-30 disabled:cursor-not-allowed disabled:bg-gray-950 disabled:text-gray-500 transition-all cursor-pointer"
                      title="หน้าถัดไป"
                    >
                      <span>ถัดไป</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    {/* Last Page button */}
                    <button
                      type="button"
                      onClick={() => handlePageChange(paginationInfo.totalPages)}
                      disabled={currentPage >= paginationInfo.totalPages}
                      className="flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold bg-gray-950 border border-gray-850 text-gray-300 hover:text-white hover:bg-gray-900 disabled:opacity-30 disabled:cursor-not-allowed transition-all cursor-pointer"
                      title="ไปหน้าสุดท้าย"
                    >
                      <span className="hidden sm:inline">หน้าสุดท้าย</span>
                      <ChevronsRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Items Per Page Selector (Bottom) & Jump to Page */}
                  <div className="flex items-center gap-3 flex-wrap justify-center sm:justify-end">
                    
                    {/* Jump to page dropdown if more than 3 pages */}
                    {paginationInfo.totalPages > 3 && (
                      <div className="flex items-center gap-1.5 text-xs text-gray-400 bg-gray-950 px-2 py-1.5 rounded-xl border border-gray-800">
                        <span className="text-[11px]">ไปที่หน้า:</span>
                        <select
                          value={currentPage}
                          onChange={(e) => handlePageChange(Number(e.target.value))}
                          className="bg-transparent text-amber-400 font-bold font-mono outline-none cursor-pointer text-xs"
                        >
                          {Array.from({ length: paginationInfo.totalPages }, (_, i) => i + 1).map((num) => (
                            <option key={num} value={num} className="bg-gray-900 text-white">
                              {num}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {/* Per-Page selector */}
                    <div className="flex items-center gap-1.5 bg-gray-950 p-1 rounded-xl border border-gray-800">
                      <span className="text-[11px] text-gray-400 pl-2 pr-1 font-medium select-none">
                        ต่อหน้า:
                      </span>
                      {[20, 50, 100].map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => handleItemsPerPageChange(size)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                            itemsPerPage === size
                              ? 'bg-amber-500 text-black font-black shadow-md shadow-amber-500/20'
                              : 'text-gray-400 hover:text-white hover:bg-gray-900'
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>

                  </div>

                </div>

              </div>
            )}

          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 1B: ORIGINAL EDITORIAL ARTICLES & GUIDES HUB             */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'Articles' && (
          <ArticlesSection
            selectedArticleSlug={selectedArticleSlug}
            onSelectArticle={(slug) => navigateToTab('Articles', slug)}
            onOpenTradingTools={() => navigateToTab('Trading')}
          />
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 1B-2: NOINASHOP CLOUD & DOMAIN HUB (Hosting & Domain)    */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'Hosting' && (
          <HostingDomainPage
            onBackHome={() => navigateToTab('Home')}
            onToast={pushToast}
          />
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 1C: LEGAL & TRUST PAGES (About/Contact/Privacy/Disclaimer) */}
        {/* ------------------------------------------------------------- */}
        {isLegalPage(activeTab) && (
          <LegalPagesView
            page={activeTab}
            onNavigatePage={(p) => navigateToTab(p)}
            onBackHome={() => navigateToTab('Home')}
            onToast={pushToast}
            customAppsScriptUrl={customAppsScriptUrl || undefined}
            spreadsheetId={activeSpreadsheetId || GLOBAL_DEFAULT_SPREADSHEET_ID}
          />
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 2: SUPPORT, DONATION FORM & APPS SCRIPT WEBHOOK SETTINGS */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'Donate' && (
          <div className="max-w-5xl mx-auto space-y-6" id="donate-view">
            {/* Header Summary */}
            <div className="bg-[#0b101c] p-6 rounded-2xl border border-slate-800 space-y-2">
              <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2.5">
                <Heart className="w-5 h-5 text-amber-400" />
                <span>สนับสนุนผู้พัฒนา &amp; เชื่อมต่อ Google Apps Script Webhook</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                All-in-One Hub รวบรวมซอฟต์แวร์ Freeware/Open Source, เครื่องมือคำนวณการเทรด Forex/Gold และสื่อความบันเทิงคุณภาพให้ใช้งานฟรี
                ท่านสามารถร่วมสนับสนุนค่าดูแลเซิร์ฟเวอร์และแจ้งบันทึกยอดสนับสนุนลง Google Sheets ได้โดยตรงจากแบบฟอร์มด้านล่าง
              </p>
            </div>

            {/* Two-column: Donation Submission Form + Usage & Risk Guidelines */}
            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
              {/* Real POST (JSON) Donation Form */}
              <form
                onSubmit={handleDonationSubmit}
                className="lg:col-span-3 bg-[#0b101c] p-6 rounded-2xl border border-slate-800 space-y-4"
                id="donation-submit-form"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-white">แบบฟอร์มแจ้งสนับสนุน / ค่าน้ำชา</h3>
                    <p className="text-[11px] text-slate-400">
                      ส่งข้อมูลแบบ POST (JSON) ไปยัง Google Apps Script เพื่อบันทึกลงชีต Donation Logs
                    </p>
                  </div>
                </div>

                {/* Preset Amounts */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 block">
                    จำนวนเงินที่สนับสนุน (บาท)
                  </label>
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {[20, 50, 100, 200, 500].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDonationAmount(String(preset))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                          donationAmount === String(preset)
                            ? 'bg-amber-500 text-slate-950 font-bold'
                            : 'bg-slate-900 text-slate-300 border border-slate-800 hover:text-white hover:border-slate-700'
                        }`}
                      >
                        {preset} ฿
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    required
                    value={donationAmount}
                    onChange={(e) => setDonationAmount(e.target.value)}
                    placeholder="ระบุจำนวนเงิน เช่น 50"
                    className="w-full bg-[#070b13] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* Donor Name + Reference */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label htmlFor="donor-name-input" className="text-xs font-semibold text-slate-300 block">
                      ชื่อผู้สนับสนุน / นามแฝง <span className="text-rose-400">*</span>
                    </label>
                    <input
                      id="donor-name-input"
                      type="text"
                      required
                      value={donorName}
                      onChange={(e) => setDonorName(e.target.value)}
                      placeholder="เช่น คุณสมชาย หรือ TraderX"
                      className="w-full bg-[#070b13] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="donor-ref-input" className="text-xs font-semibold text-slate-300 block">
                      เลขอ้างอิง / เวลาโอน (ถ้ามี)
                    </label>
                    <input
                      id="donor-ref-input"
                      type="text"
                      value={donationReference}
                      onChange={(e) => setDonationReference(e.target.value)}
                      placeholder="เช่น PromptPay 14:30 หรือ REF1234"
                      className="w-full bg-[#070b13] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-mono text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>

                {/* Message */}
                <div className="space-y-1.5">
                  <label htmlFor="donor-message-input" className="text-xs font-semibold text-slate-300 block">
                    ข้อความถึงผู้พัฒนา / เครื่องมือที่อยากให้เพิ่ม
                  </label>
                  <textarea
                    id="donor-message-input"
                    rows={3}
                    value={donationMessage}
                    onChange={(e) => setDonationMessage(e.target.value)}
                    placeholder="เช่น ขอบคุณสำหรับเครื่องมือคำนวณ Lot Size หรือแนะนำซอฟต์แวร์ Open Source เพิ่มเติม..."
                    className="w-full bg-[#070b13] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingDonation}
                  className="w-full bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs py-3 px-5 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {isSubmittingDonation ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>กำลังส่งข้อมูลไปยัง Google Sheets...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>ส่งข้อมูลแจ้งสนับสนุนลง Google Sheets</span>
                    </>
                  )}
                </button>
              </form>

              {/* Guidelines & Support Channels */}
              <div className="lg:col-span-2 bg-[#0b101c] p-6 rounded-2xl border border-slate-800 flex flex-col justify-between space-y-5">
                <div className="space-y-4">
                  <h3 className="text-base font-bold text-white border-b border-slate-800 pb-3">
                    ช่องทางสนับสนุนและแนวทางการใช้งาน
                  </h3>

                  <div className="bg-[#070b13] border border-slate-800 rounded-xl p-4 space-y-1.5">
                    <span className="text-[11px] font-semibold text-amber-400 block">
                      ช่องทางโอนสนับสนุน (PromptPay / TrueMoney)
                    </span>
                    <p className="text-sm font-bold text-white font-mono tabular-nums">
                      PromptPay: 089-XXX-XXXX
                    </p>
                    <p className="text-[11px] text-slate-400">
                      ร่วมสนับสนุนได้ตามสะดวก ไม่มีข้อผูกมัด ทุกฟีเจอร์บนเว็บไซต์เปิดให้ใช้งานฟรีทั้งหมด
                    </p>
                  </div>

                  <ol className="space-y-3 text-xs text-slate-300 leading-relaxed">
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-amber-500/15 text-amber-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <span>
                        <strong className="text-white block">เลือกหมวดหมู่และตรวจสอบรายละเอียด</strong>
                        ลิงก์ทุกใบเปิดจากแหล่งทางการในแท็บใหม่โดยตรง เพื่อความปลอดภัยของผู้ใช้งาน
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-md bg-amber-500/15 text-amber-400 font-mono text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <span>
                        <strong className="text-white block">บันทึกสถิติและการสนับสนุนอัตโนมัติ</strong>
                        เมื่อคลิกดาวน์โหลดหรือส่งฟอร์มแจ้งสนับสนุน ระบบจะส่ง JSON ไปยัง Google Apps Script Web App URL ที่ตั้งค่าไว้
                      </span>
                    </li>
                  </ol>
                </div>

                <div className="bg-amber-500/10 border border-amber-500/20 p-3.5 rounded-xl text-[11px] text-amber-200 flex items-start gap-2 leading-relaxed">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-amber-300">คำเตือนความเสี่ยงด้านการลงทุน:</strong> การใช้ EA, อินดิเคเตอร์ และเครื่องคำนวณการเทรดเป็นเพียงเครื่องมือช่วยวิเคราะห์เชิงเทคนิค ควรทดสอบบนบัญชีทดลอง (Demo) และบริหารความเสี่ยงอย่างเหมาะสมเสมอ
                  </span>
                </div>
              </div>
            </div>

            {/* Easy Google Apps Script Webhook URL Configuration Panel */}
            <div className="bg-[#0b101c] p-6 rounded-2xl border border-slate-800 space-y-4" id="webhook-settings-card">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-white flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-emerald-400" />
                    <span>ตั้งค่า Google Apps Script Web App URL (APPS_SCRIPT_URL)</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    วางลิงก์ Web App จาก Google Apps Script เพื่อเปิดใช้งานการบันทึกยอดคลิกและฟอร์มแจ้งสนับสนุนลง Google Sheets จริง
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowWebhookConfig(!showWebhookConfig)}
                  className="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold px-3.5 py-2 rounded-xl cursor-pointer transition-colors shrink-0"
                >
                  {showWebhookConfig ? 'ซ่อนโค้ด Google Apps Script' : 'ดูโค้ด Google Apps Script (doPost)'}
                </button>
              </div>

              <form onSubmit={handleQuickSaveWebhookUrl} className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="url"
                  value={webhookUrlDraft}
                  onChange={(e) => setWebhookUrlDraft(e.target.value)}
                  placeholder="https://script.google.com/macros/s/.../exec"
                  className="flex-1 bg-[#070b13] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs font-mono text-emerald-300 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-xl cursor-pointer transition-colors shrink-0"
                >
                  บันทึก URL Webhook
                </button>
              </form>

              {showWebhookConfig && (
                <div className="bg-[#070b13] border border-slate-800 rounded-xl p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <p className="text-xs text-slate-300">
                      คัดลอกโค้ดด้านล่างไปวางใน Google Sheets &rarr; <strong>Extensions &rarr; Apps Script</strong> แล้วกด <strong>Deploy &rarr; New deployment &rarr; Web app (Anyone)</strong>
                    </p>
                    <button
                      type="button"
                      onClick={handleCopyWebhookTemplate}
                      className="bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {webhookCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{webhookCopied ? 'คัดลอกแล้ว' : 'คัดลอกโค้ด'}</span>
                    </button>
                  </div>
                  <pre className="bg-slate-950 border border-slate-800 rounded-lg p-3 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-60">
                    {APPS_SCRIPT_WEBHOOK_TEMPLATE}
                  </pre>
                </div>
              )}
            </div>

            {/* Donation Logs Table */}
            <div className="bg-[#0b101c] p-6 rounded-2xl border border-slate-800 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">บันทึกผู้สนับสนุนล่าสุด (Donation Logs)</h3>
                  <p className="text-xs text-slate-400">
                    แสดงรายการแจ้งสนับสนุนที่ส่งผ่านฟอร์มและข้อมูลจากแผ่นงาน Donation Logs
                  </p>
                </div>
                <span className="text-[11px] text-slate-400 font-mono bg-slate-950 border border-slate-800 px-3 py-1.5 rounded-lg">
                  Sheet: Donation Logs
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="w-full text-xs text-left text-slate-300">
                  <thead className="bg-[#070b13] text-slate-400 text-[11px] font-semibold">
                    <tr>
                      <th className="p-3.5 border-b border-slate-800">ชื่อผู้สนับสนุน</th>
                      <th className="p-3.5 border-b border-slate-800">จำนวนเงิน</th>
                      <th className="p-3.5 border-b border-slate-800">วันเวลา</th>
                      <th className="p-3.5 border-b border-slate-800 text-right">ข้อความ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 bg-slate-950/30">
                    {donations.map((d, i) => (
                      <tr key={i} className="hover:bg-slate-900/40 transition-colors">
                        <td className="p-3.5 font-semibold text-white">{d.name}</td>
                        <td className="p-3.5 text-emerald-400 font-mono tabular-nums font-semibold">{d.amount}</td>
                        <td className="p-3.5 text-slate-400 font-mono tabular-nums">{d.date}</td>
                        <td className="p-3.5 text-slate-300 text-right">{d.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* VIEW 3: COMPLEX ADMIN GOOGLE SHEETS SETTINGS MANAGER 🛰️ */}
        {/* ------------------------------------------------------------- */}
        {activeTab === 'SheetsConfig' && isAdminMode && (
          <div className="space-y-8 animate-fadeIn" id="sheets-config-view">
            
            {/* Header Settings */}
            <div className="bg-[#121829] p-6 sm:p-8 rounded-3xl border border-gray-800 shadow-2xl relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="space-y-1 md:max-w-xl">
                <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-2 font-sans">
                  <Settings className="w-5 h-5 text-indigo-400" />
                  ระบบนำทางคลังแอดมิน: แผงควบคุมการเชื่อมต่อ Google Sheets API
                </h2>
                <p className="text-xs text-gray-400 leading-relaxed font-sans">
                  จัดการข้อมูลสินค้า ซอฟต์แวร์ Freeware/Open Source เครื่องมือช่วยเทรด Forex/Gold และลิงก์สื่อความบันเทิงผ่าน Google Sheets ได้แบบเรียลไทม์
                </p>
              </div>

              {/* Status Indicator */}
              <div className="shrink-0 flex items-center gap-3 font-mono bg-black/60 border border-gray-850 p-4 rounded-2xl select-none">
                <div className="space-y-1">
                  <span className="text-[9px] text-gray-500 uppercase font-sans">โหมดฐานข้อมูล</span>
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${isCloudMode ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                    <span className="text-xs font-bold text-white">
                      {isCloudMode ? 'CLOUD (Live Sheets)' : 'SANDBOX (Local)'}
                    </span>
                  </div>
                </div>
                
                {/* Reset button */}
                <button
                  onClick={() => {
                    setIsCloudMode(!isCloudMode);
                    addLog('info', `ผู้ดูแลระบบ: สลับโหมดเป็น ${!isCloudMode ? 'Cloud Live Sheets' : 'Sandbox'}`);
                  }}
                  className="bg-gray-900 hover:bg-gray-800 text-gray-300 px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider border border-gray-800 cursor-pointer transition-all shrink-0"
                >
                  สลับโหมดด่วน
                </button>
              </div>
            </div>

            {/* สำหรับผู้พัฒนา: ดาวน์โหลดซอร์สโค้ด ZIP สำรอง */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6" id="dev-download-github-grid">
              
              {/* Direct ZIP Download */}
              <div className="bg-[#121829] p-6 rounded-3xl border border-indigo-500/20 shadow-xl flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest inline-block font-sans">
                      วิธีที่ 1 สำหรับผู้พัฒนา
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-white font-sans">
                    ดาวน์โหลดซอร์สโค้ดของโปรเจกต์ (.ZIP)
                  </h3>
                  <p className="text-[11px] text-gray-400 leading-relaxed font-sans">
                    บีบอัดไฟล์ React + Vite + Tailwind CSS สำหรับนำไปรันบนเครื่องของคุณและเชื่อมต่อฐานข้อมูลส่วนตัว
                  </p>
                </div>
                <button
                  onClick={handleClientDownloadZip}
                  disabled={isZipping}
                  className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-850 disabled:text-gray-500 text-white border-none py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-all shadow-lg hover:shadow-indigo-500/20 text-xs font-sans"
                >
                  {isZipping ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-white" />
                      กำลังสร้างไฟล์ ZIP สำรอง...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4 text-white" />
                      สร้างและดาวน์โหลด Source .ZIP
                    </>
                  )}
                </button>
              </div>

              {/* GitHub Repo Card */}
              <div className="bg-[#121829] p-6 rounded-3xl border border-emerald-500/20 shadow-xl flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest inline-block font-sans">
                      วิธีที่ 2 สำหรับ Deploy ขึ้นเว็บ
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-white font-sans">
                    อัปเดตซอร์สโค้ดขึ้น GitHub / Vercel
                  </h3>
                  <p className="text-[11px] text-gray-400 leading-relaxed font-sans">
                    สามารถส่งออกซอร์สโค้ดและเชื่อมต่อ Google Sheets + Google Apps Script Webhook เพื่อใช้งานบนโดเมนจริงได้ทันที
                  </p>
                </div>
              </div>

            </div>

            {/* Iframe Tips & Manual OAuth Token Panel */}
            <div className="bg-indigo-950/20 border border-indigo-900/40 p-6 rounded-3xl space-y-4">
              <h3 className="text-sm font-bold text-indigo-400 flex items-center gap-2 font-sans">
                <AlertCircle className="w-5 h-5 shrink-0" />
                คำแนะนำสำหรับการเชื่อมต่อในโหมด Iframe
              </h3>
              
              <div className="text-xs text-gray-300 leading-relaxed font-sans space-y-3">
                <p>
                  หากเปิดเว็บผ่านกรอบ Iframe และบราวเซอร์บล็อกหน้าต่างป๊อปอัป Google OAuth สามารถใช้วิธีเชื่อมต่อผ่าน Google Apps Script Web App URL หรือเปิดเว็บในแท็บใหม่โดยตรง
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <div className="bg-black/50 p-4 rounded-xl border border-gray-850 space-y-2">
                    <h4 className="font-extrabold text-white">1. เปิดแอปในแท็บใหม่ของบราวเซอร์</h4>
                    <p className="text-gray-400 text-[11px] leading-relaxed">
                      เปิดเว็บแยกอิสระเพื่อให้หน้าต่างยืนยันบัญชี Google ทำงานได้ตามปกติ
                    </p>
                    <a
                      href={typeof window !== 'undefined' ? window.location.href : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 w-full bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 no-underline transition-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      เปิดระบบในแท็บใหม่แยกอิสระ
                    </a>
                  </div>

                  <div className="bg-black/50 p-4 rounded-xl border border-gray-850 space-y-2">
                    <h4 className="font-extrabold text-white">2. เชื่อมต่อด้วย OAuth Token ด้วยตนเอง</h4>
                    <p className="text-gray-400 text-[11px] leading-relaxed">
                      วาง Google OAuth Access Token เพื่อดึงข้อมูลจาก Google Sheets ได้โดยไม่ต้องเปิดหน้าต่างป๊อปอัป
                    </p>
                    <button
                      onClick={() => setShowTokenInput(!showTokenInput)}
                      className="mt-2 w-full bg-gray-900 hover:bg-gray-800 text-amber-500 hover:text-white text-[11px] font-bold py-2 px-3 border border-gray-800 rounded-lg cursor-pointer transition-all"
                    >
                      {showTokenInput ? 'ซ่อนช่องกรอก Token' : 'กรอก OAuth Access Token'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Toggleable Manual Token Form */}
              {showTokenInput && (
                <div className="bg-black/80 rounded-2xl p-5 border border-amber-500/30 text-xs text-gray-300 space-y-3 animate-slideDown">
                  <h4 className="text-sm font-bold text-amber-500">ป้อน OAuth Access Token</h4>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (manualToken.trim()) {
                        handleManualTokenApplied(manualToken.trim());
                      }
                    }}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      type="password"
                      placeholder="ป้อน OAuth Access Bearer Token..."
                      value={manualToken}
                      onChange={(e) => setManualToken(e.target.value)}
                      className="bg-gray-950 border border-gray-800 text-white py-2 px-3 rounded-lg flex-1 text-xs font-mono focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="submit"
                      className="bg-amber-500 hover:bg-amber-600 text-black py-2 px-4 rounded-lg font-bold text-xs cursor-pointer"
                    >
                      อัปเดตโทเค็น
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* Quick Template Structure Help Panel */}
            <div className="bg-[#0b101c] p-6 rounded-3xl border border-gray-800">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-white flex items-center gap-1.5 font-sans">
                    <Database className="w-5 h-5 text-amber-500" />
                    โครงสร้างคอลัมน์มาตรฐานของ Google Sheets
                  </h3>
                  <p className="text-xs text-gray-400 font-sans">
                    สร้างหัวตารางแถวที่ 1 ด้วยชื่อคอลัมน์ต่อไปนี้ เพื่อให้ระบบดึงรายการและลิงก์มาแสดงผลได้อย่างถูกต้อง
                  </p>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText("Title\tCategory\tDescription\tDetailedDescription\tViews\tDownloads\tFileSize\tImageUrl\tDownloadUrl\tRating");
                    pushToast('success', 'คัดลอกหัวคอลัมน์แล้ว', 'นำไปวางในแถวที่ 1 ของแผ่นงาน Google Sheets ได้ทันที');
                  }}
                  className="bg-gray-900 border border-gray-800 hover:bg-gray-800 text-gray-300 text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-1.5 cursor-pointer select-none transition-all font-sans"
                >
                  <Copy className="w-3.5 h-3.5 text-gray-400" />
                  คัดลอกแถวหัวข้อชีต
                </button>
              </div>

              {/* Column labels visuals flow */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-10 gap-3 text-center">
                {[
                  { k: 'Title', d: 'ชื่อรายการ' },
                  { k: 'Category', d: 'คลังซอฟต์แวร์ / เครื่องมือ & บอทเทรด / ศูนย์รวมความบันเทิง' },
                  { k: 'Description', d: 'คำอธิบายย่อ' },
                  { k: 'DetailedDescription', d: 'รายละเอียดเพิ่มเติม (HTML)' },
                  { k: 'Views', d: 'จำนวนผู้เข้าชม' },
                  { k: 'Downloads', d: 'จำนวนคลิกใช้งาน' },
                  { k: 'FileSize', d: 'ขนาดไฟล์ / รูปแบบ' },
                  { k: 'ImageUrl', d: 'ลิงก์ภาพปก' },
                  { k: 'DownloadUrl', d: 'ลิงก์ปลายทางจริง' },
                  { k: 'Rating', d: 'คะแนนรีวิว (เช่น 4.9)' }
                ].map((item, i) => (
                  <div key={i} className="bg-black/50 p-2.5 rounded-xl border border-gray-850 space-y-1 text-center font-mono">
                    <span className="text-amber-500 text-xs font-bold block">{item.k}</span>
                    <span className="text-[10px] text-gray-400 leading-tight block">{item.d}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Core Manager Section Grid Block */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Column 3.1: Account Log In Flow & Spreads file explorer */}
              <div className="lg:col-span-1 space-y-6">
                
                {/* Account card credentials */}
                <div className="bg-[#0b101c] p-6 rounded-3xl border border-gray-800 space-y-5">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wide">
                      สถานะบัญชีและสิทธิ์เชื่อมคลาวด์
                    </h3>
                    <p className="text-[11px] text-gray-500 font-sans">
                      จัดการลิงก์อนุญาตการเข้าถึงข้อมูล Sheets, Drive เพื่อดึงข้อมูลของคุณจริง
                    </p>
                  </div>

                  {!user ? (
                    <div className="bg-[#070b13] p-4 rounded-2xl border border-dashed border-gray-800 space-y-3.5 text-center">
                      <div className="w-10 h-10 bg-indigo-500/10 text-indigo-400 rounded-full flex items-center justify-center mx-auto shadow-inner">
                        <FolderLock className="w-4.5 h-4.5" />
                      </div>
                      <p className="text-xs text-gray-400">ยังไม่ลงชื่อเข้าใช้สิทธิ์ Google Drive</p>
                      
                      <button
                        onClick={handleSignIn}
                        disabled={isLoggingIn}
                        className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-850 disabled:text-gray-500 text-white text-xs font-bold py-2.5 px-4 w-full rounded-xl cursor-pointer flex items-center justify-center gap-2 transform active:scale-95 transition-all shadow-lg shadow-indigo-600/10"
                      >
                        {isLoggingIn ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            กำลังส่งสิทธิ์...
                          </>
                        ) : (
                          <>
                            <Globe className="w-4 h-4 text-white" />
                            เชื่อมบัญชีด้วย Google
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="bg-gray-950 p-4 border border-emerald-500/20 rounded-2xl space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/45 flex items-center justify-center text-emerald-400 font-bold font-sans">
                          {user.email ? user.email[0].toUpperCase() : 'G'}
                        </div>
                        <div className="overflow-hidden">
                          <p className="text-xs text-white font-bold truncate">{user.displayName || 'แอดมิน Google Sheets'}</p>
                          <p className="text-[10px] text-emerald-400 truncate">{user.email}</p>
                        </div>
                      </div>

                      <button
                        onClick={handleSignOut}
                        className="w-full bg-[#1e293b] hover:bg-rose-950/20 text-gray-300 hover:text-rose-400 border border-[#334155]/60 hover:border-rose-900/40 text-[11px] font-bold py-2 px-3 rounded-xl transition-all flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        ตัดการเชื่อมต่อคลาวด์
                      </button>
                    </div>
                  )}

                  <div className="pt-1 border-t border-gray-900">
                    <button
                      onClick={() => setShowCredentialsSettings(!showCredentialsSettings)}
                      className="w-full bg-gray-900/60 hover:bg-gray-900 border border-gray-850 hover:border-gray-800 text-gray-400 hover:text-white text-[10px] font-bold py-1.5 px-3 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Settings className="w-3.5 h-3.5" />
                      {showCredentialsSettings ? 'ซ่อนพาเนลตั้งค่าคีย์พิเศษ' : '⚙️ ตั้งค่าพิเศษ (สำหรับ Vercel / โดเมนส่วนตัว)'}
                    </button>
                  </div>
              {/* Toggleable Credentials Settings Input Panel */}
                  {showCredentialsSettings && (
                    <div className="bg-black/60 border border-gray-850 p-4 rounded-2xl space-y-4 text-[11px] leading-relaxed max-h-[500px] overflow-y-auto">
                      <div className="space-y-1">
                        <span className="text-emerald-400 font-extrabold block">✨ วิธีที่ 3: ระบบเชื่อมทางตรงด้วย Google Apps Script (แนะนำที่สุด! เสถียร 100%)</span>
                        <p className="text-[10px] text-gray-400 font-sans">
                          แก้ปัญหา "auth/unauthorized-domain" หรือปัญหากล่องป๊อปอัป Google ค้างบนมือถือและ Vercel ได้อย่างถาวรโดยไม่ต้องทำ Google/Firebase OAuth เลย!
                        </p>
                        <div className="bg-gray-950 p-2 border border-gray-855 rounded-xl space-y-1">
                          <span className="text-[9px] text-amber-500 font-bold block">💡 ขั้นตอนการทำเพียง 2 นาที:</span>
                          <ol className="list-decimal list-inside text-[9px] text-gray-400 space-y-0.5">
                            <li>เปิด <a href="https://script.google.com" target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">script.google.com</a> แล้วกด "โครงการใหม่"</li>
                            <li>คัดลอกสคริปต์ในตารางด้านล่างนี้ไปวางแทนที่ของเดิมทั้งหมด</li>
                            <li>กด "ทำให้จัดใช้งาน" (Deploy) และเลือก "การจัดวางจำหน่ายใหม่" (New Deployment)</li>
                            <li>เลือกประเภทเป็น "เว็บแอป" (Web App)</li>
                            <li>ตั้งค่าสิทธิ์ผู้มีสิทธิ์เข้าถึงเป็น "ทุกคน" (Anyone) แล้วกดจัดใช้งาน</li>
                            <li>คัดลอก URL เว็บแอปที่ระบุ (เช่น https://script.google.com/.../exec) มาวางในช่องด้านล่างนี้ได้เลย!</li>
                          </ol>
                        </div>
                        <textarea
                          readOnly
                          onClick={(e) => (e.target as HTMLTextAreaElement).select()}
                          value={APPS_SCRIPT_WEBHOOK_TEMPLATE}
                          className="w-full h-24 bg-gray-950 border border-gray-850 rounded-xl p-2 text-[9px] font-mono text-gray-400 focus:outline-none focus:border-amber-500"
                          title="คลิกเพื่อเลือกโค้ดทั้งหมดแล้วคัดลอก (Ctrl+C)"
                        />
                        <input
                          type="text"
                          placeholder="วางลิงก์ Google Apps Script URL ที่จัดใช้งานแล้ว..."
                          value={customAppsScriptUrl}
                          onChange={(e) => setCustomAppsScriptUrl(e.target.value)}
                          className="w-full bg-gray-950 border border-gray-850 rounded-xl p-2 text-[10px] font-mono text-gray-300 focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div className="h-px bg-gray-900" />

                      <div className="space-y-1">
                        <span className="text-amber-500 font-extrabold block">วิธีที่ 1) ผูก Firebase โครงการของคุณเอง</span>
                        <p className="text-[10px] text-gray-500 font-sans">
                          หากใช้งานบนโดเมน Vercel/ผู้ให้บริการภายนอกแล้วต้องการใช้ OAuth, ให้คัดลอก JSON Config จากคอนโซล Firebase ของคุณวางเพื่อผูกสิทธิ์ได้ทันที
                        </p>
                        <textarea
                          placeholder='ตัวอย่าง: { "apiKey": "...", "authDomain": "..." }'
                          value={customFirebaseJson}
                          onChange={(e) => setCustomFirebaseJson(e.target.value)}
                          className="w-full h-16 bg-gray-950 border border-gray-850 rounded-xl p-2 text-[10px] font-mono text-gray-300 focus:outline-none focus:border-amber-500"
                        />
                      </div>

                      <div className="h-px bg-gray-900" />

                      <div className="space-y-1">
                        <span className="text-amber-500 font-extrabold block">วิธีที่ 2) เข้าใช้ด้วย Google Client ID ของคุณ</span>
                        <p className="text-[10px] text-gray-500 font-sans">
                          ระบุ Google OAuth Client ID เพื่อใช้ระบบล็อกอินด่านทาง Google Direct โดยไม่ใช้ Firebase
                        </p>
                        <input
                          type="text"
                          placeholder="วาง Google Client ID ที่ได้รับ..."
                          value={customClientId}
                          onChange={(e) => setCustomClientId(e.target.value)}
                          className="w-full bg-gray-950 border border-gray-850 rounded-xl p-2 text-[10px] font-mono text-gray-300 focus:outline-none focus:border-amber-500"
                        />
                        <button
                          type="button"
                          onClick={handleTriggerImplicitFlow}
                          disabled={!customClientId.trim()}
                          className="mt-1 w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-850 disabled:text-gray-500 text-white text-[10px] font-extrabold py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-all"
                        >
                          <Globe className="w-3 h-3" />
                          ล็อกอินข้ามผ่านทาง Client ID
                        </button>
                      </div>

                      <div className="pt-1 flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleSaveCustomCredentials(customFirebaseJson, customClientId, customAppsScriptUrl)}
                          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-1.5 rounded-lg transition-all text-center text-[11px]"
                        >
                          บันทึก / อัปเดตการตั้งค่า
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm('คุณต้องการรีเซ็ตสิทธิ์การตั้งค่าพิเศษนี้และกลับไปใช้ค่าเริ่มต้นโครงการดั้งเดิมใช่หรือไม่?')) {
                              localStorage.removeItem('custom_firebase_config');
                              localStorage.removeItem('custom_google_client_id');
                              localStorage.removeItem('custom_apps_script_url');
                              window.location.reload();
                            }
                          }}
                          className="bg-rose-950/40 hover:bg-rose-950 text-rose-300 hover:text-rose-100 px-3 py-1.5 rounded-lg text-center font-bold text-[11px]"
                        >
                          ล้างค่าทั้งหมด
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Spreadsheet files list explorer selection */}
                <div className="bg-[#0b101c] p-6 rounded-3xl border border-gray-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wide">
                        รายการคลังสเปรดชีต
                      </h3>
                      <p className="text-[11px] text-gray-500 font-sans">
                        เลือกดึงข้อมูลจากสมุดจดใดๆ
                      </p>
                    </div>
                    {isFilesLoading && <RefreshCw className="w-3.5 h-3.5 text-gray-400 animate-spin" />}
                  </div>

                  {/* Load ID / URL paste box */}
                  <form onSubmit={handleCustomImportSubmit} className="space-y-2">
                    <label className="text-[10px] text-gray-400 font-bold uppercase tracking-wider block">ความยาวลิงก์สเปรดชีต หรือ ID สารบบ</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="วางไฟล์ ID หรือ ลิงก์ชีตหน้านี้..."
                        value={customInput}
                        onChange={(e) => setCustomInput(e.target.value)}
                        className="bg-gray-950 border border-gray-800 text-white p-2 rounded-lg flex-1 text-xs focus:outline-none focus:border-amber-500"
                        id="sheet-id-input"
                      />
                      <button
                        type="submit"
                        className="bg-gray-900 border border-gray-850 hover:bg-gray-855 text-amber-500 hover:text-white px-3.5 rounded-lg text-xs font-bold shrink-0 cursor-pointer"
                      >
                        เปิดสด
                      </button>
                    </div>
                  </form>

                  <div className="h-px bg-gray-850" />

                  {/* Spreadsheets directory items */}
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {files.map((file, i) => (
                      <button
                        key={file.id || i}
                        onClick={() => loadFileGrid(file.id, file.name)}
                        className={`w-full text-left p-2.5 rounded-xl border flex items-center justify-between text-xs transition-all cursor-pointer ${
                          activeSpreadsheetId === file.id
                            ? 'bg-indigo-600/10 border-indigo-500/50 text-white font-extrabold'
                            : 'bg-black/20 border-gray-850 text-gray-400 hover:text-white hover:bg-black/40'
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <FileSpreadsheet className={`w-4 h-4 shrink-0 ${activeSpreadsheetId === file.id ? 'text-indigo-400' : 'text-gray-500'}`} />
                          <span className="truncate">{file.name}</span>
                        </div>
                        <ChevronRight className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                      </button>
                    ))}
                    {files.length === 0 && (
                      <p className="text-[10px] text-gray-500 italic py-2 text-center select-none">ไม่พบคลังไฟล์สเปรดชีตใดๆ ขณะนี้</p>
                    )}
                  </div>

                  {/* Create New sheet option */}
                  {isCloudMode && (
                    <form onSubmit={handleCreateSheetSubmit} className="space-y-1.5 pt-2 border-t border-gray-850">
                      <label className="text-[10px] text-gray-500 uppercase block">สร้างสมุดสเปรดชีตว่างเปล่าอันใหม่</label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="พิมพ์ชื่อชีตผลิตภัณฑ์ใหม่..."
                          value={newSheetTitle}
                          onChange={(e) => setNewSheetTitle(e.target.value)}
                          className="bg-gray-950 border border-gray-800 text-white p-2 text-xs rounded-lg flex-1"
                        />
                        <button
                          type="submit"
                          className="bg-indigo-600 hover:bg-indigo-700 text-white p-2 rounded-lg cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </form>
                  )}
                </div>

              </div>

              {/* Column 3.2: Interactive Database Rows Editor & Logger status (Grid table) */}
              <div className="lg:col-span-2 space-y-6">

                {/* Core Live Product Grid Cells Editor */}
                <div className="bg-[#0b101c] p-6 rounded-3xl border border-gray-800 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-850 pb-4">
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-white flex items-center gap-1.5 font-sans">
                        <Database className="w-4.5 h-4.5 text-amber-500" />
                        ตารางแก้ไขข้อมูลสดแผ่นงาน: {activeSpreadsheetName || 'Sandbox'}
                      </h3>
                      <p className="text-xs text-gray-400 font-sans">
                        สแกนข้อมูลแถว ดับเบิ้ลคลิกเพื่อแก้ไขเซลล์ย่อย ตารางจะบันทึกลง Google Sheet และอัปเดตหน้าร้านพอร์ทัลทันที
                      </p>
                    </div>

                    {/* Worksheets tabs options selector */}
                    {worksheets.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 bg-black/40 border border-gray-850 p-1.5 rounded-xl max-w-full overflow-x-auto">
                        {worksheets.map((w, i) => (
                          <button
                            key={i}
                            onClick={() => handleTabChange(w.title)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                              activeWorksheet === w.title
                                ? 'bg-amber-500 text-black font-black'
                                : 'text-gray-400 hover:text-white hover:bg-gray-900'
                            }`}
                          >
                            <span>📄</span>
                            <span>{w.title}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {isGridLoading ? (
                    <div className="flex items-center justify-center p-12 text-gray-400 gap-2 bg-gray-950/20 rounded-xl border border-gray-850">
                      <RefreshCw className="w-5 h-5 animate-spin text-amber-500" />
                      <span className="text-xs font-bold font-sans text-gray-400">กำลังดึงข้อมูลแผ่นงาน...</span>
                    </div>
                  ) : (
                      <div className="overflow-x-auto rounded-xl border border-gray-850 max-h-96">
                        <table className="w-full text-left border-collapse text-xs font-mono">
                          <thead className="bg-[#070b13] sticky top-0 text-gray-400 text-[10px] uppercase font-bold tracking-wide shadow-sm">
                            <tr>
                              <th className="p-3 border-r border-b border-gray-850 text-center w-12 select-none select-none">#</th>
                              {sheetRows[0] && sheetRows[0].map((header, cIdx) => (
                                <th key={cIdx} className="p-3 border-r border-b border-gray-850 text-amber-500 font-extrabold font-sans">
                                  {header}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-850 bg-gray-950/20">
                            {sheetRows.slice(1).map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-gray-900/30 transition-colors">
                                <td className="p-3 border-r border-gray-850 text-center text-gray-600 font-sans font-bold select-none">{rIdx + 2}</td>
                                {sheetRows[0].map((_, cIdx) => {
                                  const cellValue = row[cIdx] || '';
                                  const isEditing = editingCell?.r === rIdx + 1 && editingCell?.c === cIdx;
                                  
                                  return (
                                    <td 
                                      key={cIdx} 
                                      className="p-3 border-r border-gray-850 text-gray-300 min-w-[120px] relative max-w-[200px] truncate"
                                      onDoubleClick={() => {
                                        setEditingCell({ r: rIdx + 1, c: cIdx });
                                        setEditValue(cellValue);
                                      }}
                                    >
                                      {isEditing ? (
                                        <input
                                          type="text"
                                          value={editValue}
                                          onChange={(e) => setEditValue(e.target.value)}
                                          onBlur={() => handleCellUpdateSubmit(rIdx + 1, cIdx, editValue)}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') handleCellUpdateSubmit(rIdx + 1, cIdx, editValue);
                                            if (e.key === 'Escape') setEditingCell(null);
                                          }}
                                          autoFocus
                                          className="absolute inset-0 w-full bg-[#1e293b] text-white py-1 px-3 text-xs border border-amber-500 select-all outline-none font-mono"
                                        />
                                      ) : (
                                        <span className="cursor-pointer block min-h-[1.5rem] w-full" title="ดับเบิ้ลคลิกเพื่อเปิดตารางพิมพ์แก้ไขโดยตรง">
                                          {cellValue || <em className="text-gray-600 text-[10px] font-sans italic">ว่างเปล่า</em>}
                                        </span>
                                      )}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {sheetRows.length < 2 && (
                          <div className="p-10 text-center text-xs text-gray-500 italic select-none">
                            ไม่มีแสดงผลตารางคลังสินค้าเลย กรุณากรอกคอร์มูลเสริมแถวด้านล่าง
                          </div>
                        )}
                      </div>
                    )}

                    {/* Row Append Form option */}
                    {activeSpreadsheetId && (
                      <div className="space-y-4">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setShowAddForm(!showAddForm)}
                            className="bg-indigo-600 hover:bg-indigo-700 font-sans text-white text-xs font-bold py-2.5 px-4 rounded-xl flex items-center gap-1.5 cursor-pointer select-none transition-all shadow-md active:scale-95"
                          >
                            <Plus className="w-4 h-4" />
                            {showAddForm ? 'ปิดหน้าต่างกรอก' : 'เพิ่มรายการแถวผลิตภัณฑ์ใหม่'}
                          </button>
                          <span className="text-[10px] text-gray-500">ยึดตามหัวข้อชีต: {activeWorksheet}</span>
                        </div>

                        {showAddForm && (
                          <form onSubmit={handleAddProductSubmit} className="bg-gray-950 p-5 rounded-2xl border border-gray-800 grid grid-cols-1 sm:grid-cols-2 gap-4 animate-slideDown">
                            <h4 className="text-sm font-bold text-white sm:col-span-2 border-b border-gray-850 pb-2 mb-2">ช่องกรอกเพิ่มสินค้าเข้ารายการแผ่นงานชีต</h4>
                            
                            <div className="space-y-1">
                              <label className="text-[10px] text-gray-400 uppercase tracking-wider block font-bold">ชื่อผลงาน / หัวข้อสินค้า</label>
                              <input
                                type="text"
                                required
                                value={newProduct.title}
                                onChange={(e) => setNewProduct({ ...newProduct, title: e.target.value })}
                                className="w-full bg-[#070b13] border border-gray-850 text-white rounded-lg p-2 text-xs focus:border-amber-500 outline-none"
                                placeholder="เช่น Gold Expert EA v2.0"
                              />
                            </div>
                            
                            <div className="space-y-1">
                              <label className="text-[10px] text-gray-400 uppercase tracking-wider block font-bold">หมวดหมู่ของสินค้า</label>
                              <select
                                value={newProduct.category}
                                onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}
                                className="w-full bg-[#070b13] border border-gray-850 text-white rounded-lg p-2 text-xs focus:border-amber-500 outline-none font-sans cursor-pointer"
                              >
                                <option value="คลังซอฟต์แวร์">คลังซอฟต์แวร์</option>
                                <option value="เครื่องมือ & บอทเทรด">เครื่องมือ &amp; บอทเทรด</option>
                                <option value="ศูนย์รวมความบันเทิง">ศูนย์รวมความบันเทิง</option>
                              </select>
                            </div>

                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-[10px] text-gray-400 uppercase tracking-wider block font-bold">สปอยล์/คำอธิบายย่อ (Description)</label>
                              <textarea
                                value={newProduct.description}
                                onChange={(e) => setNewProduct({ ...newProduct, description: e.target.value })}
                                className="w-full h-16 bg-[#070b13] border border-gray-850 text-white rounded-lg p-2 text-xs focus:border-amber-500 outline-none resize-none"
                                placeholder="รายละเอียดข้อความสั้นที่ใช้อธิบายเกี่ยวกับผลิตภัณฑ์ (คำโปรย)..."
                              />
                            </div>

                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-[10px] text-gray-400 uppercase tracking-wider block font-bold">รายละเอียดแบบเจาะลึก (Detailed Description - รองรับ HTML Code)</label>
                              <textarea
                                value={newProduct.detailedDescription}
                                onChange={(e) => setNewProduct({ ...newProduct, detailedDescription: e.target.value })}
                                className="w-full h-28 bg-[#070b13] border border-gray-850 text-white rounded-lg p-2 text-xs focus:border-amber-500 outline-none font-mono"
                                placeholder="สามารถจัดแต่งด้วยแท็ก HTML ได้ เช่น <p>เนื้อหาวินาทีเทรนเด่น</p> <ul><li>ฟีเจอร์เด่น 1</li></ul> <b>หนา</b>"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] text-gray-400 uppercase tracking-wider block font-bold">จำนวนยอดดาวน์โหลดสมมุติ</label>
                              <input
                                type="text"
                                value={newProduct.downloads}
                                onChange={(e) => setNewProduct({ ...newProduct, downloads: e.target.value })}
                                className="w-full bg-[#070b13] border border-gray-855 text-white rounded-lg p-2 text-xs"
                                placeholder="เช่น 1,200"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-[10px] text-gray-400 uppercase tracking-wider block font-bold">ขนาดไฟล์สินค้า (เช่น MB, GB)</label>
                              <input
                                type="text"
                                value={newProduct.fileSize}
                                onChange={(e) => setNewProduct({ ...newProduct, fileSize: e.target.value })}
                                className="w-full bg-[#070b13] border border-gray-855 text-white rounded-lg p-2 text-xs"
                                placeholder="เช่น 5.2 MB"
                              />
                            </div>

                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-[10px] text-gray-400 uppercase tracking-wider block font-bold">ลิงก์ที่อยู่ไฟล์รูปปกสากล (ImageUrl)</label>
                              <input
                                type="text"
                                value={newProduct.imageUrl}
                                onChange={(e) => setNewProduct({ ...newProduct, imageUrl: e.target.value })}
                                className="w-full bg-[#070b13] border border-gray-855 text-white rounded-lg p-2 text-xs"
                              />
                            </div>

                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-[10px] text-gray-400 uppercase tracking-wider block font-bold">ที่อยู่ลิงก์สำหรับดาวน์โหลดรับไฟล์ (DownloadUrl)</label>
                              <input
                                type="text"
                                value={newProduct.downloadUrl}
                                onChange={(e) => setNewProduct({ ...newProduct, downloadUrl: e.target.value })}
                                className="w-full bg-[#070b13] border border-gray-855 text-white rounded-lg p-2 text-xs focus:border-amber-500 outline-none"
                                placeholder="เช่น https://github.com/..."
                              />
                            </div>

                            <div className="sm:col-span-2 pt-2 flex justify-end gap-2 border-t border-gray-850">
                              <button
                                type="button"
                                onClick={() => setShowAddForm(false)}
                                className="bg-gray-900 hover:bg-gray-800 text-gray-400 py-2 px-4 rounded-lg font-bold text-xs"
                              >
                                ยกเลิกการกรอก
                              </button>
                              <button
                                type="submit"
                                className="bg-amber-500 hover:bg-amber-600 text-black py-2 px-6 rounded-lg font-bold text-xs cursor-pointer flex items-center gap-1.5 shadow-md active:scale-95"
                              >
                                <CheckCircle2 className="w-4 h-4 text-black" />
                                บันทึกลงตารางชีตตารางคลาวด์
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    )}
                  </div>

                {/* Status Diagnostic Logs Window Console (System Tracker logs) */}
                <div className="bg-[#0b101c] p-6 rounded-3xl border border-gray-800 space-y-4">
                  <div className="flex items-center justify-between border-b border-gray-850 pb-3">
                    <div className="space-y-0.5">
                      <h3 className="text-sm font-bold text-gray-300 uppercase tracking-wide">
                        แผงคอนโซลตรวจวัดระบบ (System Log Monitor)
                      </h3>
                      <p className="text-[10px] text-gray-500 font-sans">
                        ติดตามความถูกต้องของคำขอ API การดึงข้อมูล เพื่อความเข้าใจในกรณีระบบตอบสนองช้า
                      </p>
                    </div>
                    <button
                      onClick={() => setLogs([])}
                      className="text-[10px] text-gray-500 hover:text-white bg-black/40 border border-gray-800 px-3 py-1.5 rounded-lg select-none hover:bg-red-950/20 active:scale-95 transition-all"
                    >
                      ล้างประวัติล็อก
                    </button>
                  </div>

                  <div className="bg-[#070b13] p-4 rounded-2xl border border-gray-850 max-h-48 overflow-y-auto space-y-2.5 font-mono text-[11px]">
                    {logs.map((log) => (
                      <div key={log.id} className="flex items-start gap-2 leading-relaxed">
                        <span className="text-gray-500 shrink-0 select-none">[{log.timestamp}]</span>
                        <div className="flex-1">
                          <span className={`font-bold mr-1.5 capitalize ${
                            log.type === 'success' ? 'text-emerald-400' :
                            log.type === 'warning' ? 'text-amber-400' :
                            log.type === 'error' ? 'text-rose-400' :
                            'text-indigo-400'
                          }`}>
                            • [{log.type}]
                          </span>
                          <span className="text-gray-200">{log.message}</span>
                          {log.details && <p className="text-gray-500 text-[10px] mt-0.5 ml-2">รายละเอียด: {log.details}</p>}
                        </div>
                      </div>
                    ))}
                    {logs.length === 0 && (
                      <p className="text-[10px] text-gray-500 italic py-2 text-center select-none font-sans">คลังสถานะปกติและปลอดภัย ยังไม่มีคำขอเครือข่ายส่งค่านอกหลัก</p>
                    )}
                  </div>
                </div>

              </div>

            </div>

          </div>
        )}

      </main>

      {/* ------------------------------------------------------------- */}
      {/* GLOBAL DIALOG: ITEM DETAIL MODAL                              */}
      {/* ------------------------------------------------------------- */}
      {selectedProduct && (() => {
        const modalCatKey = classifyItemCategory(selectedProduct);
        const modalMeta = CATEGORY_META[modalCatKey];
        const modalUrl = resolveItemActionUrl(selectedProduct);
        const modalClicks = getDisplayedClickCount(selectedProduct);

        return (
          <div
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
            id="detail-modal"
            onClick={(e) => {
              if (e.target === e.currentTarget) setSelectedProduct(null);
            }}
          >
            <div className="bg-[#0b101c] w-full max-w-4xl rounded-2xl overflow-hidden border border-slate-800 shadow-2xl relative max-h-[92vh] flex flex-col">
              {/* Header Cover or Embedded Video Preview */}
              {selectedProduct.isVideo && selectedProduct.videoEmbedUrl && (selectedProduct.videoEmbedUrl.includes('youtube.com/embed') || selectedProduct.videoEmbedUrl.includes('vimeo.com/video')) ? (
                <div className="bg-black">
                  <div className="px-4 py-2.5 bg-[#090d16] border-b border-slate-800 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white flex items-center gap-1.5 truncate">
                      <Film className="w-4 h-4 text-amber-400 shrink-0" />
                      <span className="truncate">{selectedProduct.title}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(null)}
                      className="bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white w-7 h-7 rounded-full flex items-center justify-center text-xs border border-slate-800 cursor-pointer shrink-0"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="w-full aspect-video max-h-[50vh] bg-black">
                    <iframe
                      src={selectedProduct.videoEmbedUrl}
                      title={selectedProduct.title}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                      referrerPolicy="no-referrer-when-downgrade"
                      allowFullScreen
                    />
                  </div>
                </div>
              ) : (
                <div className="relative h-48 sm:h-56 bg-slate-950">
                  {selectedProduct.isHtmlImage && selectedProduct.htmlImage ? (
                    <div
                      className="w-full h-full [&>img]:w-full [&>img]:h-full [&>img]:object-cover opacity-80"
                      dangerouslySetInnerHTML={{ __html: selectedProduct.htmlImage }}
                    />
                  ) : (
                    <img
                      src={selectedProduct.imageUrl || modalMeta.fallbackImage}
                      alt={selectedProduct.title}
                      className="w-full h-full object-cover opacity-80"
                      referrerPolicy="no-referrer"
                      data-original-drive-id={getGoogleDriveId(selectedProduct.imageUrl || '') || undefined}
                      onError={handleImageError}
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0b101c] via-[#0b101c]/40 to-transparent" />

                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className="absolute top-4 right-4 bg-black/70 hover:bg-black text-slate-300 hover:text-white w-8 h-8 rounded-full flex items-center justify-center text-sm border border-slate-700 cursor-pointer"
                  >
                    ✕
                  </button>

                  <div className="absolute bottom-4 left-6 right-6 space-y-1">
                    <span className="text-xs font-semibold text-amber-400 block">
                      {modalMeta.label}
                    </span>
                    <h3 className="text-xl sm:text-2xl font-bold text-white leading-tight tracking-tight">
                      {selectedProduct.title}
                    </h3>
                  </div>
                </div>
              )}

              {/* Body Details */}
              <div className="p-6 space-y-5 overflow-y-auto flex-1">
                <div className="space-y-1.5">
                  <h4 className="text-[11px] font-semibold text-amber-400 uppercase tracking-wider">
                    คำอธิบายเบื้องต้น
                  </h4>
                  <SafeHtmlContent htmlContent={selectedProduct.description} />
                </div>

                {selectedProduct.detailedDescription && (
                  <div className="space-y-1.5">
                    <h4 className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      รายละเอียดเพิ่มเติม
                    </h4>
                    <SafeHtmlContent htmlContent={selectedProduct.detailedDescription} />
                  </div>
                )}

                {/* Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="bg-[#070b13] p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-500 block">คะแนนรีวิว</span>
                    <p className="text-xs font-bold text-amber-400 flex items-center justify-center gap-1 mt-1 font-mono tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {selectedProduct.rating} / 5.0
                    </p>
                  </div>
                  <div className="bg-[#070b13] p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-500 block">ยอดเข้าชมลิงก์</span>
                    <p className="text-xs font-bold text-emerald-400 mt-1 font-mono tabular-nums">
                      {modalClicks.toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-[#070b13] p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-500 block">ยอดเข้าชม</span>
                    <p className="text-xs font-bold text-slate-200 mt-1 font-mono tabular-nums">
                      {(Number(String(selectedProduct.views).replace(/[^0-9]/g, '')) || 0).toLocaleString()}
                    </p>
                  </div>
                  <div className="bg-[#070b13] p-3 rounded-xl border border-slate-800">
                    <span className="text-[10px] text-slate-500 block">ขนาด / รูปแบบ</span>
                    <p className="text-xs font-bold text-indigo-300 mt-1 truncate">
                      {selectedProduct.fileSize}
                    </p>
                  </div>
                </div>

                {/* Safety Notice */}
                <div className="bg-emerald-950/20 border border-emerald-500/20 p-3.5 rounded-xl text-xs text-emerald-300 flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                  <p className="text-slate-300 text-[11px] leading-relaxed">
                    ลิงก์ปลายทางจะนำท่านไปยังเว็บไซต์ของผู้พัฒนาหรือแหล่งเผยแพร่ต้นทางโดยตรงในแท็บใหม่ (<code className="text-emerald-300">noopener, noreferrer</code>) เว็บไซต์นี้ไม่ได้โฮสต์ไฟล์ติดตั้งหรือสตรีมวิดีโอที่มีลิขสิทธิ์ไว้บนเซิร์ฟเวอร์
                  </p>
                </div>

                {/* Modal Footer Actions */}
                <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(null)}
                    className="bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold py-2.5 px-5 rounded-xl cursor-pointer transition-colors"
                  >
                    ปิดหน้าต่าง
                  </button>

                  {modalUrl && (
                    <a
                      href={modalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleTrackItemClick(selectedProduct, modalMeta.actionLabel, modalUrl)}
                      className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold py-2.5 px-6 rounded-xl inline-flex items-center gap-2 transition-colors no-underline"
                    >
                      {modalCatKey === 'Entertainment' ? (
                        <Compass className="w-4 h-4" />
                      ) : modalCatKey === 'Trading' ? (
                        <Wrench className="w-4 h-4" />
                      ) : (
                        <Globe className="w-4 h-4" />
                      )}
                      <span>{modalMeta.actionLabel}</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Toast Notification Stack */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Structured Multi-Column Footer with Legal & Trust Pages */}
      <footer className="mt-auto bg-[#0b101c] border-t border-slate-800/80 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid grid-cols-1 md:grid-cols-12 gap-8">
          {/* Site Identity & Editorial Mission */}
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 bg-amber-500 rounded-lg flex items-center justify-center font-black text-slate-950 text-sm">
                AH
              </div>
              <div>
                <p className="text-sm font-bold text-white leading-tight">
                  All-in-One <span className="text-amber-400">Hub</span>
                </p>
                <p className="text-[11px] text-slate-500">potnuengshop.com</p>
              </div>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              แหล่งเผยแพร่บทความให้ความรู้ด้านการบริหารความเสี่ยงในการเทรด Forex/ทองคำ (XAUUSD) เครื่องคำนวณการเทรดออนไลน์ และสารบัญแนะนำซอฟต์แวร์ Open Source ถูกลิขสิทธิ์ที่เชื่อมต่อไปยังเว็บไซต์ทางการของผู้พัฒนาโดยตรง
            </p>
            <p className="text-[11px] text-slate-500">
              ติดต่อผู้ดูแลเว็บไซต์:{' '}
              <a
                href="mailto:pnmall4u@gmail.com"
                className="text-amber-400 hover:text-amber-300 underline"
              >
                pnmall4u@gmail.com
              </a>
            </p>
          </div>

          {/* Main Content Navigation */}
          <div className="md:col-span-3 space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">หมวดหมู่เนื้อหา</h3>
            <ul className="space-y-2">
              <li>
                <a
                  href="?page=articles"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToTab('Articles', null);
                  }}
                  className="text-slate-400 hover:text-amber-400 transition-colors"
                >
                  บทความ &amp; คู่มือ ({ORIGINAL_ARTICLES.length})
                </a>
              </li>
              <li>
                <a
                  href="?page=hosting"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToTab('Hosting');
                  }}
                  className="text-slate-400 hover:text-amber-400 transition-colors"
                >
                  เช่า Hosting &amp; โดเมน (NOINASHOP)
                </a>
              </li>
              <li>
                <a
                  href="?page=trading"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToTab('Trading');
                  }}
                  className="text-slate-400 hover:text-amber-400 transition-colors"
                >
                  เครื่องคำนวณ &amp; เครื่องมือเทรด
                </a>
              </li>
              <li>
                <a
                  href="?page=software"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToTab('Software');
                  }}
                  className="text-slate-400 hover:text-amber-400 transition-colors"
                >
                  คลังซอฟต์แวร์ Open Source
                </a>
              </li>
              <li>
                <a
                  href="?page=entertainment"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToTab('Entertainment');
                  }}
                  className="text-slate-400 hover:text-amber-400 transition-colors"
                >
                  ศูนย์รวมความบันเทิง Open Movie
                </a>
              </li>
            </ul>
          </div>

          {/* Policy & Trust Pages (Required for AdSense Transparency) */}
          <div className="md:col-span-4 space-y-3">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              ข้อมูลเว็บไซต์ &amp; นโยบาย (Policies)
            </h3>
            <ul className="space-y-2">
              <li>
                <a
                  href="?page=about"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToTab('About');
                  }}
                  className="text-slate-400 hover:text-amber-400 transition-colors"
                >
                  เกี่ยวกับเรา (About Us)
                </a>
              </li>
              <li>
                <a
                  href="?page=contact"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToTab('Contact');
                  }}
                  className="text-slate-400 hover:text-amber-400 transition-colors"
                >
                  ติดต่อเรา (Contact Us)
                </a>
              </li>
              <li>
                <a
                  href="?page=privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToTab('Privacy');
                  }}
                  className="text-slate-400 hover:text-amber-400 transition-colors"
                >
                  นโยบายความเป็นส่วนตัว (Privacy Policy)
                </a>
              </li>
              <li>
                <a
                  href="?page=disclaimer"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToTab('Disclaimer');
                  }}
                  className="text-slate-400 hover:text-amber-400 transition-colors"
                >
                  ข้อจำกัดความรับผิดชอบ (Disclaimer)
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-800/80 py-4 px-4 text-center text-[11px] text-slate-500">
          &copy; {new Date().getFullYear()} All-in-One Hub (potnuengshop.com) — สงวนลิขสิทธิ์ • เนื้อหาและเครื่องมือทั้งหมดจัดทำขึ้นเพื่อการศึกษาและข้อมูลอ้างอิงเท่านั้น
        </div>
      </footer>
    </div>
  );
}
