import React, { useState, useMemo, useRef, FormEvent } from 'react';
import { Globe, Search, ExternalLink, ChevronRight, Server, AlertCircle } from 'lucide-react';

export const HOSTING_STORE_URL = 'http://hosting.potnuengshop.com';

const DOMAIN_EXTENSIONS = ['.com', '.net', '.org', '.shop', '.info', '.biz'] as const;
type DomainExtension = (typeof DOMAIN_EXTENSIONS)[number];

interface DomainSearchBoxProps {
  variant?: 'home' | 'hero';
  onViewHostingPage?: () => void;
  onDomainCheck?: (fullDomain: string) => void;
  onValidationError?: (message: string) => void;
}

function sanitizeDomainLabel(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/^https?:\/\//i, '')
    .replace(/^www\./i, '')
    .split(/[/?#]/)[0];

  if (!cleaned) return '';

  // Strip trailing TLD if user already typed one matching our dropdown extensions
  let base = cleaned;
  for (const ext of DOMAIN_EXTENSIONS) {
    if (base.endsWith(ext)) {
      base = base.slice(0, -ext.length);
      break;
    }
  }

  // Keep valid domain label characters and trim stray leading/trailing hyphens
  return base.replace(/[^a-z0-9-]/g, '').replace(/^-+|-+$/g, '');
}

export const DomainSearchBox: React.FC<DomainSearchBoxProps> = ({
  variant = 'home',
  onViewHostingPage,
  onDomainCheck,
  onValidationError,
}) => {
  const [domainInput, setDomainInput] = useState('');
  const [selectedTld, setSelectedTld] = useState<DomainExtension>('.com');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [lastCheckedDomain, setLastCheckedDomain] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const storeLinkRef = useRef<HTMLAnchorElement>(null);

  const sanitizedLabel = useMemo(() => sanitizeDomainLabel(domainInput), [domainInput]);

  const fullDomain = useMemo(() => {
    return sanitizedLabel ? `${sanitizedLabel}${selectedTld}` : '';
  }, [sanitizedLabel, selectedTld]);

  const handleInputChange = (val: string) => {
    setDomainInput(val);
    if (validationError) setValidationError(null);
  };

  const handleFormSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!fullDomain) {
      const msg = 'กรุณากรอกชื่อโดเมนที่ต้องการตรวจสอบ';
      setValidationError(msg);
      setLastCheckedDomain(null);
      inputRef.current?.focus();
      if (onValidationError) {
        onValidationError(msg);
      }
      return;
    }

    setValidationError(null);
    setLastCheckedDomain(fullDomain);

    // Copy full domain to clipboard silently so user can paste & click GO right away on the store homepage
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(fullDomain).catch(() => {
        // Ignore clipboard permission denials
      });
    }

    if (onDomainCheck) {
      onDomainCheck(fullDomain);
    }

    // Open http://hosting.potnuengshop.com cleanly via anchor click (avoids HTTPS->HTTP mixed-form warnings)
    storeLinkRef.current?.click();
  };

  if (variant === 'hero') {
    return (
      <div className="w-full max-w-3xl mx-auto">
        <a
          ref={storeLinkRef}
          href={HOSTING_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden"
          aria-hidden="true"
          tabIndex={-1}
        >
          NOINASHOP Hosting Store
        </a>

        <form
          onSubmit={handleFormSubmit}
          noValidate
          className="bg-[#0b101c]/95 border border-slate-700/80 rounded-2xl p-2.5 sm:p-3 shadow-2xl"
        >
          <div className="flex flex-col sm:flex-row items-stretch gap-2">
            {/* Domain Name Input */}
            <div className="relative flex-1 min-w-0">
              <Globe
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={domainInput}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder="พิมพ์ชื่อเว็บไซต์ที่ต้องการ เช่น myshop"
                aria-label="พิมพ์ชื่อเว็บไซต์ที่ต้องการ"
                aria-invalid={Boolean(validationError)}
                className={`w-full h-12 bg-[#070b13] border rounded-xl pl-10 pr-4 text-sm text-white placeholder:text-slate-500 outline-none transition-colors ${
                  validationError
                    ? 'border-rose-500 focus:border-rose-400'
                    : 'border-slate-800 focus:border-amber-500'
                }`}
              />
            </div>

            {/* TLD Dropdown */}
            <div className="sm:w-32 shrink-0">
              <select
                value={selectedTld}
                onChange={(e) => setSelectedTld(e.target.value as DomainExtension)}
                aria-label="เลือกนามสกุลโดเมน"
                className="w-full h-12 bg-[#070b13] border border-slate-800 focus:border-amber-500 rounded-xl px-3.5 text-sm font-mono font-semibold text-amber-400 outline-none cursor-pointer transition-colors"
              >
                {DOMAIN_EXTENSIONS.map((ext) => (
                  <option key={ext} value={ext} className="bg-[#0b101c] text-white">
                    {ext}
                  </option>
                ))}
              </select>
            </div>

            {/* Primary CTA Submit Button */}
            <button
              type="submit"
              className="h-12 px-6 bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-bold text-sm rounded-xl inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span>ตรวจสอบชื่อโดเมน</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
            </button>
          </div>

          <div className="mt-2.5 px-1 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>นามสกุลยอดนิยม:</span>
              {DOMAIN_EXTENSIONS.map((ext) => (
                <button
                  key={ext}
                  type="button"
                  onClick={() => setSelectedTld(ext)}
                  className={`font-mono transition-colors cursor-pointer bg-transparent border-none p-0 ${
                    selectedTld === ext
                      ? 'text-amber-400 font-bold underline underline-offset-4'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {ext}
                </button>
              ))}
            </div>
            {fullDomain && (
              <span className="font-mono text-slate-300">
                โดเมนที่จะตรวจสอบ: <strong className="text-amber-400">{fullDomain}</strong>
              </span>
            )}
          </div>
        </form>

        {validationError && (
          <p
            role="alert"
            className="mt-2.5 text-center text-xs text-rose-400 font-medium inline-flex items-center justify-center gap-1.5 w-full"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{validationError}</span>
          </p>
        )}

        {lastCheckedDomain && !validationError && (
          <p className="mt-2.5 text-center text-xs text-emerald-400">
            เปิดหน้าแรกหน้าร้าน NOINASHOP ในแท็บใหม่ และคัดลอก{' '}
            <span className="font-mono font-semibold">{lastCheckedDomain}</span> ให้พร้อมวางตรวจสอบแล้ว
          </p>
        )}
      </div>
    );
  }

  // Homepage Standalone Centered Box
  return (
    <section
      aria-label="ค้นหาชื่อโดเมนโดย NOINASHOP"
      className="bg-[#0b101c] border border-slate-800 rounded-2xl p-5 sm:p-7"
    >
      <a
        ref={storeLinkRef}
        href={HOSTING_STORE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="hidden"
        aria-hidden="true"
        tabIndex={-1}
      >
        NOINASHOP Hosting Store
      </a>

      <div className="max-w-4xl mx-auto space-y-5">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center gap-2 text-xs font-medium text-amber-400">
            <Server className="w-3.5 h-3.5 shrink-0" />
            <span>NOINASHOP Cloud &amp; Domain Hub</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-slate-400">ระบบจดโดเมนและเช่า Hosting มาตรฐานสากล</span>
          </div>
          <h2 className="text-lg sm:text-2xl font-bold text-white tracking-tight text-balance">
            ค้นหาชื่อโดเมน (Domain) ที่คุณต้องการ — จดโดเมนราคาส่งโดย NOINASHOP
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl mx-auto leading-relaxed">
            พิมพ์ชื่อแบรนด์หรือชื่อเว็บไซต์ที่ต้องการแล้วเลือกนามสกุลโดเมน เพื่อตรวจสอบสถานะว่างและสั่งซื้อได้ทันทีที่หน้าร้าน NOINASHOP
          </p>
        </div>

        <form
          onSubmit={handleFormSubmit}
          noValidate
          className="bg-[#070b13] border border-slate-800 rounded-xl p-2 sm:p-2.5"
        >
          <div className="flex flex-col md:flex-row items-stretch gap-2">
            {/* Domain Name Input */}
            <div className="relative flex-1 min-w-0">
              <Globe
                className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="text"
                value={domainInput}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder="พิมพ์ชื่อเว็บไซต์ที่ต้องการ เช่น myshop"
                aria-label="พิมพ์ชื่อเว็บไซต์ที่ต้องการ"
                aria-invalid={Boolean(validationError)}
                className={`w-full h-11 sm:h-12 bg-[#0b101c] border rounded-lg pl-10 pr-4 text-sm text-white placeholder:text-slate-500 outline-none transition-colors ${
                  validationError
                    ? 'border-rose-500 focus:border-rose-400'
                    : 'border-slate-800 focus:border-amber-500'
                }`}
              />
            </div>

            {/* Extension Dropdown */}
            <div className="md:w-32 shrink-0">
              <select
                value={selectedTld}
                onChange={(e) => setSelectedTld(e.target.value as DomainExtension)}
                aria-label="เลือกนามสกุลโดเมน"
                className="w-full h-11 sm:h-12 bg-[#0b101c] border border-slate-800 focus:border-amber-500 rounded-lg px-3.5 text-sm font-mono font-semibold text-amber-400 outline-none cursor-pointer transition-colors"
              >
                {DOMAIN_EXTENSIONS.map((ext) => (
                  <option key={ext} value={ext} className="bg-[#0b101c] text-white">
                    {ext}
                  </option>
                ))}
              </select>
            </div>

            {/* Search Action Button */}
            <button
              type="submit"
              className="h-11 sm:h-12 px-6 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm rounded-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span>ตรวจสอบชื่อโดเมน</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
            </button>
          </div>
        </form>

        {/* Validation Warning */}
        {validationError && (
          <p
            role="alert"
            className="text-center text-xs text-rose-400 font-medium inline-flex items-center justify-center gap-1.5 w-full"
          >
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{validationError}</span>
          </p>
        )}

        {/* Quick TLD Bar & Secondary Navigation to Full Hosting Page */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1 text-xs text-slate-400">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1.5">
            <span className="text-slate-500">เลือกนามสกุลด่วน:</span>
            {DOMAIN_EXTENSIONS.map((ext) => (
              <button
                key={ext}
                type="button"
                onClick={() => setSelectedTld(ext)}
                className={`font-mono transition-colors cursor-pointer bg-transparent border-none p-0 ${
                  selectedTld === ext
                    ? 'text-amber-400 font-bold underline underline-offset-4'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {ext}
              </button>
            ))}
            {fullDomain && (
              <span className="text-slate-500 hidden sm:inline">
                | ตรวจสอบ: <strong className="font-mono text-slate-200">{fullDomain}</strong>
              </span>
            )}
          </div>

          {onViewHostingPage && (
            <button
              type="button"
              onClick={onViewHostingPage}
              className="text-amber-400 hover:text-amber-300 font-semibold inline-flex items-center gap-1 cursor-pointer bg-transparent border-none p-0 whitespace-nowrap shrink-0 transition-colors"
            >
              <span>ดูแพ็กเกจ Web Hosting &amp; VPS</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {lastCheckedDomain && !validationError && (
          <p className="text-center text-xs text-emerald-400 pt-1">
            เปิดหน้าแรกหน้าร้าน NOINASHOP ในแท็บใหม่ และคัดลอก{' '}
            <span className="font-mono font-semibold">{lastCheckedDomain}</span> ให้พร้อมวางตรวจสอบแล้ว
          </p>
        )}
      </div>
    </section>
  );
};
