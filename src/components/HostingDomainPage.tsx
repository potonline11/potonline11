import React, { useState } from 'react';
import {
  Cloud,
  Server,
  Globe,
  Check,
  ExternalLink,
  ShieldCheck,
  Cpu,
  HelpCircle,
  CreditCard,
  ArrowLeft,
} from 'lucide-react';
import { DomainSearchBox, HOSTING_STORE_URL } from './DomainSearchBox';

interface HostingDomainPageProps {
  onBackHome?: () => void;
  onToast?: (type: 'success' | 'info' | 'warning' | 'error', title: string, description?: string) => void;
}

const HOSTING_HERO_IMAGE = '/src/assets/images/noinashop_cloud_hosting_hero_1797409040482.jpg';

interface HostingPlan {
  id: string;
  name: string;
  subtitle: string;
  priceMain: string;
  priceSub: string;
  highlightLabel?: string;
  featured?: boolean;
  features: string[];
  ctaLabel: string;
}

const HOSTING_PLANS: HostingPlan[] = [
  {
    id: 'free-hosting',
    name: 'แพ็กเกจเริ่มต้นฟรี (FREE Hosting)',
    subtitle: 'ทดลองสร้างเว็บไซต์และระบบเบื้องต้นได้โดยไม่มีค่าใช้จ่าย',
    priceMain: 'ฟรี $0.00',
    priceSub: '/ เดือน',
    features: [
      'เหมาะสำหรับผู้เริ่มต้นทดลองสร้างเว็บไซต์',
      'พื้นที่จัดเก็บเพียงพอสำหรับเว็บขนาดเล็ก',
      'ระบบจัดการ Control Panel ใช้งานง่าย',
    ],
    ctaLabel: 'สมัครใช้งานฟรี',
  },
  {
    id: 'personal-hosting',
    name: 'แพ็กเกจส่วนตัว (Personal Hosting)',
    subtitle: 'สมดุลที่สุดระหว่างความเร็ว ความเสถียร และราคาสุดคุ้ม',
    priceMain: '$2.99',
    priceSub: '/ เดือน (ประมาณ 105 บาท/เดือน)',
    highlightLabel: 'แนะนำ / ขายดี',
    featured: true,
    features: [
      'เหมาะสำหรับเว็บไซต์ร้านค้า บล็อก และธุรกิจขนาดเล็ก',
      'ความเร็วสูง เสถียร รองรับทราฟฟิกได้ต่อเนื่อง',
      'ฟรีระบบสำรองข้อมูลและการจัดการครบครัน',
    ],
    ctaLabel: 'เลือกแพ็กเกจนี้',
  },
  {
    id: 'business-hosting',
    name: 'แพ็กเกจธุรกิจ (Business Hosting)',
    subtitle: 'ทรัพยากรจัดเต็มสำหรับเว็บไซต์องค์กรและธุรกิจออนไลน์',
    priceMain: '$3.99',
    priceSub: '/ เดือน (ประมาณ 140 บาท/เดือน)',
    features: [
      'สำหรับเว็บไซต์องค์กร อีคอมเมิร์ซ หรือเว็บที่มีผู้เข้าชมจำนวนมาก',
      'ทรัพยากรสูง รองรับหลายเว็บไซต์',
      'ประสิทธิภาพสูงสุดพร้อมระบบความปลอดภัยระดับมาตรฐาน',
    ],
    ctaLabel: 'เลือกแพ็กเกจนี้',
  },
];

const ORDER_STEPS = [
  {
    step: '01.',
    title: 'เลือกแพ็กเกจหรือชื่อโดเมนที่ต้องการ',
    description:
      'พิมพ์ชื่อโดเมนที่ต้องการในช่องค้นหาด้านบน หรือเลือกแพ็กเกจ Web Hosting / VPS ที่เหมาะกับขนาดเว็บไซต์ของคุณ',
  },
  {
    step: '02.',
    title: 'ระบบจะพาไปยังหน้าชำระเงินสากลของ NOINASHOP',
    description:
      'ตรวจสอบสถานะชื่อโดเมนว่าง ปรับแต่งระยะเวลาการใช้งาน และตรวจสอบรายละเอียดคำสั่งซื้อบนหน้าระบบหลักอย่างโปร่งใส',
  },
  {
    step: '03.',
    title: 'ชำระเงินและรับข้อมูลเข้าใช้งานทางอีเมลทันที',
    description:
      'หลังยืนยันการชำระเงิน ระบบจะส่งรายละเอียด Control Panel, ข้อมูลเซิร์ฟเวอร์ และการจัดการโดเมนเข้าอีเมลโดยอัตโนมัติ',
  },
];

const FAQ_ITEMS = [
  {
    question: 'สามารถใช้ VPS สำหรับรันบอทเทรด (EA) บน MT4/MT5 ตลอด 24 ชั่วโมงได้หรือไม่?',
    answer:
      'ได้ครับ แพ็กเกจ VPS (Virtual Private Server) ของ NOINASHOP ออกแบบมาให้ทำงานต่อเนื่องตลอด 24 ชั่วโมง เหมาะสำหรับการรัน Expert Advisor (EA), สคริปต์อัตโนมัติ และเว็บแอปพลิเคชันที่ต้องการความเสถียรสูง',
  },
  {
    question: 'หลังจากสั่งซื้อแพ็กเกจ Web Hosting หรือจดโดเมน ต้องรอนานเท่าไรจึงใช้งานได้?',
    answer:
      'ระบบจะดำเนินการเปิดใช้งานอัตโนมัติทันทีหลังการชำระเงินสำเร็จ และส่งอีเมลข้อมูลเข้าสู่ระบบ Control Panel ให้คุณสามารถเริ่มติดตั้งเว็บไซต์หรือจัดการ DNS ได้ภายในไม่กี่นาที',
  },
  {
    question: 'หากเริ่มต้นด้วยแพ็กเกจ FREE Hosting สามารถอัปเกรดเป็น Personal หรือ Business ภายหลังได้ไหม?',
    answer:
      'สามารถอัปเกรดแพ็กเกจได้ทุกเมื่อผ่านหน้าจัดการสมาชิก NOINASHOP เมื่อเว็บไซต์ของคุณมีผู้เข้าชมเพิ่มขึ้นหรือต้องการพื้นที่จัดเก็บและทรัพยากรเพิ่มเติม',
  },
];

export const HostingDomainPage: React.FC<HostingDomainPageProps> = ({ onBackHome, onToast }) => {
  const [heroImageFailed, setHeroImageFailed] = useState(false);

  const handleDomainCheck = (fullDomain: string) => {
    if (onToast) {
      onToast(
        'info',
        `เปิดหน้าตรวจสอบโดเมน ${fullDomain}`,
        'กำลังพาไปยังหน้าร้าน NOINASHOP เพื่อเช็กสถานะว่างและสั่งซื้อในแท็บใหม่'
      );
    }
  };

  return (
    <div className="space-y-10 pb-6" id="hosting-domain-page">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {onBackHome ? (
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-amber-400 cursor-pointer bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>กลับสู่หน้าหลัก All-in-One Hub</span>
          </button>
        ) : (
          <div />
        )}

        <a
          href={HOSTING_STORE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors no-underline"
        >
          <span>เข้าสู่ระบบหน้าร้าน NOINASHOP โดยตรง</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {/* 1. HERO BANNER + INTERACTIVE DOMAIN CHECKER */}
      <section className="relative rounded-2xl overflow-hidden border border-slate-800 bg-[#0b101c]">
        {/* Architectural Dark Data-Center Visual with Guaranteed Scrim */}
        {!heroImageFailed ? (
          <img
            src={HOSTING_HERO_IMAGE}
            alt="NOINASHOP Cloud & Domain Hub Data Center Infrastructure"
            referrerPolicy="no-referrer"
            onError={() => setHeroImageFailed(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-br from-slate-900 via-[#0b101c] to-amber-950/20"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#070b13]/85 via-[#070b13]/80 to-[#070b13]/95"
        />

        <div className="relative z-10 px-5 sm:px-8 lg:px-12 py-10 sm:py-14 space-y-8 text-center">
          <div className="max-w-3xl mx-auto space-y-4">
            <div className="inline-flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold text-amber-400">
              <Cloud className="w-4 h-4 shrink-0" />
              <span>NOINASHOP Cloud &amp; Domain Hub</span>
              <span aria-hidden="true" className="text-slate-600">
                ·
              </span>
              <span className="text-slate-300 font-normal">Web Hosting · VPS · Domain</span>
            </div>

            <h2 className="text-2xl sm:text-4xl lg:text-[42px] font-bold text-white tracking-tight leading-tight text-balance">
              บริการเช่า Web Hosting, VPS และจดโดเมนคุณภาพสูง
            </h2>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl mx-auto">
              เริ่มต้นสร้างเว็บไซต์หรือรันระบบอัตโนมัติได้ทันที รองรับการใช้งาน 24 ชั่วโมง พร้อมระบบจัดการครบวงจร โดย NOINASHOP
            </p>
          </div>

          {/* Interactive Domain Checker UI */}
          <DomainSearchBox
            variant="hero"
            onDomainCheck={handleDomainCheck}
            onValidationError={(msg) => onToast?.('warning', msg)}
          />
        </div>
      </section>

      {/* 2. WEB HOSTING PRICING CARDS (3 COLUMNS) */}
      <section aria-labelledby="hosting-pricing-heading" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-amber-400">ตารางเปรียบเทียบแพ็กเกจ Web Hosting</p>
            <h3 id="hosting-pricing-heading" className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              เลือกแพ็กเกจที่ตอบโจทย์ขนาดเว็บไซต์ของคุณ
            </h3>
            <p className="text-xs sm:text-sm text-slate-400">
              รองรับตั้งแต่เว็บไซต์เริ่มต้นฟรีไปจนถึงเว็บไซต์ธุรกิจและอีคอมเมิร์ซ พร้อม Control Panel จัดการครบจบในที่เดียว
            </p>
          </div>
          <a
            href={HOSTING_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-semibold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 no-underline"
          >
            <span>เปรียบเทียบสเปกเพิ่มเติมที่ NOINASHOP</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {HOSTING_PLANS.map((plan) => (
            <article
              key={plan.id}
              className={`rounded-2xl p-6 flex flex-col justify-between transition-colors ${
                plan.featured
                  ? 'bg-[#10182b] border-2 border-amber-500/80 relative'
                  : 'bg-[#0b101c] border border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="space-y-5">
                {/* Plan Header */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 min-h-[20px]">
                    {plan.highlightLabel ? (
                      <span className="text-xs font-bold text-amber-400 tracking-wide">
                        ★ {plan.highlightLabel}
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">Web Hosting Plan</span>
                    )}
                    <Server
                      className={`w-4 h-4 shrink-0 ${plan.featured ? 'text-amber-400' : 'text-slate-500'}`}
                      aria-hidden="true"
                    />
                  </div>

                  <h4 className="text-lg font-bold text-white leading-snug">{plan.name}</h4>
                  <p className="text-xs text-slate-400 leading-relaxed">{plan.subtitle}</p>
                </div>

                {/* Price Block */}
                <div className="py-4 border-y border-slate-800/90 space-y-1">
                  <div className="flex items-baseline gap-1.5 flex-wrap">
                    <span className="text-3xl font-bold font-mono tabular-nums text-white tracking-tight">
                      {plan.priceMain}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">{plan.priceSub}</span>
                  </div>
                </div>

                {/* Feature List */}
                <ul className="space-y-3">
                  {plan.features.map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-300 leading-relaxed">
                      <Check
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          plan.featured ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action CTA */}
              <div className="pt-6 mt-6 border-t border-slate-800/70">
                <a
                  href={HOSTING_STORE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`w-full py-3 px-5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors no-underline ${
                    plan.featured
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      : 'bg-slate-900 hover:bg-slate-800 text-white border border-slate-700 hover:border-amber-500/50'
                  }`}
                >
                  <span>{plan.ctaLabel}</span>
                  <ExternalLink className="w-4 h-4 opacity-80 shrink-0" />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 3. ADDITIONAL SERVICES SECTION (2 CARDS) */}
      <section aria-labelledby="additional-services-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-amber-400">บริการเสริมครบวงจร</p>
            <h3 id="additional-services-heading" className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              ขยายขีดความสามารถด้วย VPS และบริการจดทะเบียนโดเมน
            </h3>
          </div>
          <a
            href={HOSTING_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-amber-400 text-xs font-semibold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 no-underline self-start sm:self-auto"
          >
            <span>ดูแพ็กเกจทั้งหมด</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: VPS */}
          <article className="bg-[#0b101c] border border-slate-800 hover:border-amber-500/40 rounded-2xl p-6 flex flex-col justify-between space-y-6 transition-colors">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#070b13] border border-slate-800 flex items-center justify-center text-amber-400 shrink-0">
                  <Cpu className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Dedicated Resources · 24/7 Uptime</span>
                  <h4 className="text-lg font-bold text-white">บริการเช่า VPS (Virtual Private Server)</h4>
                </div>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">
                เซิร์ฟเวอร์ส่วนตัวประสิทธิภาพสูง เหมาะสำหรับรันบอทเทรด ระบบอัตโนมัติ หรือเว็บแอปพลิเคชัน พร้อมสิทธิ์การควบคุมเต็มรูปแบบและทรัพยากรแยกส่วนชัดเจน
              </p>

              <ul className="space-y-2 text-xs text-slate-400 pt-2 border-t border-slate-800/80">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>รันโปรแกรม MT4 / MT5 Expert Advisor (EA) ได้ต่อเนื่องตลอด 24 ชั่วโมง</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>เหมาะสำหรับเว็บแอปพลิเคชัน API และงาน Automation ที่ต้องการความเสถียร</span>
                </li>
              </ul>
            </div>

            <div>
              <a
                href={HOSTING_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-5 py-3 rounded-xl inline-flex items-center gap-2 transition-colors no-underline"
              >
                <span>ดูแพ็กเกจทั้งหมด</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>
            </div>
          </article>

          {/* Card 2: Domain Registration */}
          <article className="bg-[#0b101c] border border-slate-800 hover:border-amber-500/40 rounded-2xl p-6 flex flex-col justify-between space-y-6 transition-colors">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#070b13] border border-slate-800 flex items-center justify-center text-amber-400 shrink-0">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-xs text-slate-400 block">Global TLD Registration · Full DNS Control</span>
                  <h4 className="text-lg font-bold text-white">
                    บริการจดทะเบียนโดเมน (.com, .net, .org, .shop)
                  </h4>
                </div>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">
                จดชื่อเว็บไซต์เป็นของตัวเอง พร้อมระบบจัดการ DNS เต็มรูปแบบ รองรับการเชื่อมต่อกับ Web Hosting, VPS, Cloudflare หรืออีเมลองค์กรได้อย่างยืดหยุ่น
              </p>

              <ul className="space-y-2 text-xs text-slate-400 pt-2 border-t border-slate-800/80">
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>รองรับนามสกุลยอดนิยมครบครัน ทั้ง .com, .net, .org, .shop, .info และ .biz</span>
                </li>
                <li className="flex items-center gap-2">
                  <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>แก้ไข Nameservers และ DNS Records ได้ด้วยตนเองตลอด 24 ชั่วโมง</span>
                </li>
              </ul>
            </div>

            <div>
              <a
                href={HOSTING_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold px-5 py-3 rounded-xl inline-flex items-center gap-2 transition-colors no-underline"
              >
                <span>ดูแพ็กเกจทั้งหมด</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>
            </div>
          </article>
        </div>
      </section>

      {/* 4. HOW TO ORDER (3 STEPS) & FAQ */}
      <section aria-labelledby="how-to-order-heading" className="bg-[#0b101c] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-8">
        {/* 3-Step Ordering Guide */}
        <div className="space-y-5">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-amber-400">ขั้นตอนการสั่งซื้อ &amp; เปิดใช้งาน</p>
            <h3 id="how-to-order-heading" className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              เริ่มต้นใช้งานได้ง่ายๆ ใน 3 ขั้นตอน
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {ORDER_STEPS.map((item) => (
              <div
                key={item.step}
                className="bg-[#070b13] border border-slate-800/90 rounded-xl p-5 space-y-2.5"
              >
                <span className="text-lg font-bold font-mono tabular-nums text-amber-400 block">
                  {item.step}
                </span>
                <h4 className="text-sm font-bold text-white leading-snug">{item.title}</h4>
                <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ Section */}
        <div className="border-t border-slate-800/80 pt-7 space-y-4">
          <div className="flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-amber-400 shrink-0" />
            <h4 className="text-base font-bold text-white">คำถามที่พบบ่อย (FAQ)</h4>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {FAQ_ITEMS.map((faq, idx) => (
              <div key={idx} className="bg-[#070b13] border border-slate-800/80 rounded-xl p-4 space-y-2">
                <h5 className="text-xs sm:text-sm font-bold text-slate-100 leading-snug">{faq.question}</h5>
                <p className="text-xs text-slate-400 leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>

        {/* International Payment & Browser Translation Note */}
        <div className="border-t border-slate-800/80 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-2.5 text-xs text-slate-400 leading-relaxed">
            <CreditCard className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p>
              <strong className="text-slate-200">หมายเหตุการชำระเงิน:</strong>{' '}
              ระบบหน้าชำระเงินรองรับสกุลเงิน USD ผ่านบัตรเครดิต/เดบิต และ PayPal สามารถใช้ฟีเจอร์แปลภาษาของเบราว์เซอร์ได้ทันที
            </p>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-emerald-400 shrink-0">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>บริการโดย NOINASHOP</span>
          </div>
        </div>
      </section>
    </div>
  );
};
