import React, { useState, FormEvent } from 'react';
import {
  ShieldCheck,
  Info,
  Mail,
  AlertTriangle,
  Send,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Clock,
  Globe,
} from 'lucide-react';
import { formatThaiTimestamp, postToAppsScriptWebhook } from '../lib/appsScriptWebhook';

export type LegalPageKey = 'About' | 'Contact' | 'Privacy' | 'Disclaimer';

interface LegalPagesViewProps {
  page: LegalPageKey;
  onNavigatePage: (page: LegalPageKey) => void;
  onBackHome: () => void;
  onToast: (type: 'success' | 'info' | 'warning' | 'error', title: string, description?: string) => void;
  customAppsScriptUrl?: string;
  spreadsheetId?: string;
}

const SITE_DOMAIN = 'potnuengshop.com';
const SITE_NAME = 'All-in-One Hub';
const CONTACT_EMAIL = 'pnmall4u@gmail.com';

export const LegalPagesView: React.FC<LegalPagesViewProps> = ({
  page,
  onNavigatePage,
  onBackHome,
  onToast,
  customAppsScriptUrl,
  spreadsheetId,
}) => {
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactTopic, setContactTopic] = useState('สอบถามข้อมูลทั่วไป / แนะนำบทความ');
  const [contactMessage, setContactMessage] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) {
      onToast('warning', 'กรุณากรอกข้อมูลให้ครบถ้วน', 'โปรดระบุชื่อ อีเมล และข้อความที่ต้องการติดต่อ');
      return;
    }

    setIsSending(true);
    try {
      const now = new Date();
      await postToAppsScriptWebhook(
        {
          action: 'log_donation',
          type: 'contact',
          timestamp: now.toISOString(),
          date: formatThaiTimestamp(now),
          donorName: `${contactName.trim()} (${contactEmail.trim()})`,
          amount: 0,
          amountText: contactTopic,
          message: contactMessage.trim(),
          spreadsheetId,
          sheetTitle: 'Contact Messages',
        },
        customAppsScriptUrl || undefined
      );
      setSentSuccess(true);
      setContactName('');
      setContactEmail('');
      setContactMessage('');
      onToast(
        'success',
        'ส่งข้อความติดต่อเรียบร้อยแล้ว',
        'ทีมงานได้รับข้อความของท่านแล้ว และจะตอบกลับทางอีเมลภายใน 1–2 วันทำการ'
      );
    } finally {
      setIsSending(false);
    }
  };

  const navItems: { key: LegalPageKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'About', label: 'เกี่ยวกับเรา', icon: Info },
    { key: 'Contact', label: 'ติดต่อเรา', icon: Mail },
    { key: 'Privacy', label: 'นโยบายความเป็นส่วนตัว', icon: ShieldCheck },
    { key: 'Disclaimer', label: 'ข้อจำกัดความรับผิดชอบ', icon: AlertTriangle },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6" id="legal-page-view">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-amber-400 cursor-pointer bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>กลับสู่หน้าหลัก</span>
        </button>

        <div className="flex flex-wrap items-center gap-1.5 bg-[#0b101c] p-1 rounded-xl border border-slate-800">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = page === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onNavigatePage(item.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ABOUT US */}
      {page === 'About' && (
        <article className="bg-[#0b101c] border border-slate-800 rounded-2xl p-6 sm:p-10 space-y-6 leading-relaxed text-slate-300">
          <header className="space-y-2 border-b border-slate-800 pb-5">
            <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">About Us</span>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              เกี่ยวกับ {SITE_NAME} ({SITE_DOMAIN})
            </h1>
            <p className="text-sm text-slate-400">
              แหล่งรวมความรู้ด้านซอฟต์แวร์ Open Source, เครื่องมือคำนวณการเทรด Forex/Gold และคู่มือใช้งานเชิงปฏิบัติ
            </p>
          </header>

          <section className="space-y-3 text-sm">
            <h2 className="text-lg font-bold text-white">พันธกิจและวัตถุประสงค์ของเว็บไซต์</h2>
            <p>
              <strong>{SITE_NAME}</strong> ก่อตั้งขึ้นเพื่อเป็นศูนย์กลางความรู้และเครื่องมือดิจิทัลที่โปร่งใสและปลอดภัยสำหรับผู้ใช้งานภาษาไทย
              เรามุ่งเน้นการนำเสนอข้อมูลที่ใช้งานได้จริง 3 ด้านหลัก ได้แก่ บทความคู่มือการบริหารความเสี่ยงในการเทรด Forex และทองคำ (XAUUSD),
              เครื่องมือคำนวณทางการเงินแบบโต้ตอบได้ทันทีบนเบราว์เซอร์ และการแนะนำซอฟต์แวร์ Freeware และ Open Source ที่มีลิขสิทธิ์ถูกต้องจากผู้พัฒนาโดยตรง
            </p>
            <p>
              เราให้ความสำคัญสูงสุดกับความปลอดภัยของผู้ใช้งานและกฎหมายทรัพย์สินทางปัญญา เว็บไซต์ของเรามีนโยบายชัดเจนในการ
              <strong>ไม่เผยแพร่ ไม่จัดเก็บ และไม่สนับสนุนซอฟต์แวร์ละเมิดลิขสิทธิ์</strong> ทุกลิงก์อ้างอิงในคลังข้อมูลเชื่อมโยงไปยังหน้าเว็บไซต์ทางการของผู้พัฒนาหรือแหล่งเผยแพร่ที่ถูกต้องตามกฎหมายเท่านั้น
            </p>
          </section>

          <section className="space-y-3 text-sm">
            <h2 className="text-lg font-bold text-white">สิ่งที่คุณจะได้รับจากเว็บไซต์ของเรา</h2>
            <ul className="list-disc pl-5 space-y-2 text-slate-300">
              <li>
                <strong className="text-white">บทความและคู่มือต้นฉบับ:</strong> คู่มือการคำนวณ Lot Size, การอ่านโครงสร้างตลาด, การตั้งค่า MT4/MT5
                และแนวทางใช้งานโปรแกรม Open Source เช่น OBS Studio, Visual Studio Code, LibreOffice, Blender และ GIMP
              </li>
              <li>
                <strong className="text-white">เครื่องคำนวณการเทรดแบบเรียลไทม์:</strong> คำนวณขนาด Lot ที่เหมาะสมตามเปอร์เซ็นต์ความเสี่ยง
                และคำนวณกำไร-ขาดทุนของคู่ทองคำ XAUUSD ได้ทันทีโดยไม่ต้องติดตั้งโปรแกรมเสริม
              </li>
              <li>
                <strong className="text-white">คลังอ้างอิงซอฟต์แวร์และสื่อสร้างสรรค์:</strong> รวบรวมข้อมูลสรุปฟีเจอร์และลิงก์ไปยังเว็บไซต์ผู้พัฒนาทางการ
                พร้อมคัดกรองและปรับปรุงข้อมูลอย่างสม่ำเสมอ
              </li>
            </ul>
          </section>

          <section className="bg-[#070b13] border border-slate-800 rounded-xl p-5 space-y-2 text-xs text-slate-400">
            <h3 className="text-sm font-bold text-white">มาตรฐานกองบรรณาธิการ</h3>
            <p>
              เนื้อหาทุกบทความและเครื่องมือคำนวณบน {SITE_DOMAIN} ผ่านการตรวจสอบสูตรคำนวณและแหล่งที่มาอย่างละเอียดก่อนเผยแพร่
              หากท่านพบข้อมูลที่คลาดเคลื่อนหรือลิงก์ที่ควรปรับปรุง สามารถแจ้งทีมงานได้ตลอดเวลาผ่านหน้า{' '}
              <button
                type="button"
                onClick={() => onNavigatePage('Contact')}
                className="text-amber-400 hover:underline font-semibold bg-transparent border-none p-0 cursor-pointer"
              >
                ติดต่อเรา
              </button>
            </p>
          </section>
        </article>
      )}

      {/* CONTACT US */}
      {page === 'Contact' && (
        <div className="bg-[#0b101c] border border-slate-800 rounded-2xl p-6 sm:p-10 space-y-6">
          <header className="space-y-2 border-b border-slate-800 pb-5">
            <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Contact Us</span>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">ติดต่อเรา</h1>
            <p className="text-sm text-slate-400">
              สอบถามข้อมูลเพิ่มเติม แนะนำหัวข้อบทความ แจ้งแก้ไขลิงก์ หรือประสานงานด้านลิขสิทธิ์
            </p>
          </header>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
            <div className="md:col-span-2 space-y-4">
              <div className="bg-[#070b13] border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-slate-400 block">อีเมลติดต่อหลัก</span>
                    <a
                      href={`mailto:${CONTACT_EMAIL}`}
                      className="text-white font-semibold hover:text-amber-400 transition-colors"
                    >
                      {CONTACT_EMAIL}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Globe className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-slate-400 block">เว็บไซต์ทางการ</span>
                    <span className="text-white font-mono">{SITE_DOMAIN}</span>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="text-slate-400 block">เวลาทำการตอบกลับ</span>
                    <span className="text-slate-200">จันทร์ – ศุกร์ เวลา 09:00 – 18:00 น. (GMT+7)</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#070b13] border border-slate-800 rounded-xl p-4 space-y-1.5 text-xs text-slate-400 leading-relaxed">
                <h3 className="font-bold text-white">การแจ้งลบเนื้อหาหรือแก้ไขลิงก์</h3>
                <p>
                  หากท่านเป็นเจ้าของลิขสิทธิ์และประสงค์ให้ปรับปรุงข้อมูลอ้างอิงหรือนำลิงก์ใดออกจากระบบ กรุณาส่งรายละเอียดผ่านแบบฟอร์มหรืออีเมลด้านบน
                  ทีมงานจะดำเนินการตรวจสอบและแก้ไขภายใน 48 ชั่วโมง
                </p>
              </div>
            </div>

            <form onSubmit={handleContactSubmit} className="md:col-span-3 space-y-4">
              {sentSuccess && (
                <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-xl p-3.5 text-xs text-emerald-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>ส่งข้อความสำเร็จ ขอบคุณที่ติดต่อ {SITE_NAME} ทีมงานจะรีบติดต่อกลับโดยเร็วที่สุด</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="contact-name" className="text-xs font-semibold text-slate-300 block">
                    ชื่อผู้ติดต่อ <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="ระบุชื่อของท่าน"
                    className="w-full bg-[#070b13] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="contact-email" className="text-xs font-semibold text-slate-300 block">
                    อีเมลสำหรับตอบกลับ <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="example@email.com"
                    className="w-full bg-[#070b13] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-topic" className="text-xs font-semibold text-slate-300 block">
                  หัวข้อการติดต่อ
                </label>
                <select
                  id="contact-topic"
                  value={contactTopic}
                  onChange={(e) => setContactTopic(e.target.value)}
                  className="w-full bg-[#070b13] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 cursor-pointer"
                >
                  <option value="สอบถามข้อมูลทั่วไป / แนะนำบทความ">สอบถามข้อมูลทั่วไป / แนะนำบทความ</option>
                  <option value="แจ้งลิงก์เสียหรือข้อมูลคลาดเคลื่อน">แจ้งลิงก์เสียหรือข้อมูลคลาดเคลื่อน</option>
                  <option value="ข้อเสนอแนะเกี่ยวกับเครื่องคำนวณการเทรด">ข้อเสนอแนะเกี่ยวกับเครื่องคำนวณการเทรด</option>
                  <option value="ประสานงานด้านลิขสิทธิ์ / ความเป็นส่วนตัว">ประสานงานด้านลิขสิทธิ์ / ความเป็นส่วนตัว</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="contact-message" className="text-xs font-semibold text-slate-300 block">
                  รายละเอียดข้อความ <span className="text-rose-400">*</span>
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="พิมพ์รายละเอียดที่ต้องการสอบถามหรือแจ้งให้ทีมงานทราบ..."
                  className="w-full bg-[#070b13] border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSending}
                className="w-full bg-amber-500 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold text-xs py-3 px-5 rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>{isSending ? 'กำลังส่งข้อความ...' : 'ส่งข้อความถึงทีมงาน'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* PRIVACY POLICY */}
      {page === 'Privacy' && (
        <article className="bg-[#0b101c] border border-slate-800 rounded-2xl p-6 sm:p-10 space-y-6 leading-relaxed text-slate-300 text-sm">
          <header className="space-y-2 border-b border-slate-800 pb-5">
            <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Privacy Policy</span>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              นโยบายความเป็นส่วนตัว (Privacy Policy)
            </h1>
            <p className="text-xs text-slate-400">
              ปรับปรุงล่าสุด: ธันวาคม 2026 — ใช้บังคับกับเว็บไซต์ {SITE_DOMAIN} ({SITE_NAME})
            </p>
          </header>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">1. ข้อมูลที่เราเก็บรวบรวม</h2>
            <p>
              เว็บไซต์ {SITE_NAME} ({SITE_DOMAIN}) เคารพสิทธิความเป็นส่วนตัวของผู้เยี่ยมชมทุกท่าน
              ท่านสามารถอ่านบทความและใช้งานเครื่องคำนวณการเทรดได้โดยไม่ต้องสมัครสมาชิก ข้อมูลที่อาจมีการบันทึกมีเพียงข้อมูลที่ท่านกรอกด้วยความสมัครใจ
              เช่น ชื่อ นามแฝง อีเมล หรือข้อความในแบบฟอร์มติดต่อเราและแบบฟอร์มแจ้งสนับสนุน รวมถึงข้อมูลทางเทคนิคพื้นฐาน เช่น ประเภทเบราว์เซอร์และหน้าเว็บที่เข้าชมเพื่อปรับปรุงประสิทธิภาพเว็บไซต์
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">2. การใช้คุกกี้และโฆษณา Google AdSense</h2>
            <p>
              เว็บไซต์นี้ใช้บริการโฆษณาจากบุคคลที่สาม ได้แก่ <strong>Google AdSense</strong> ซึ่งอาจใช้คุกกี้ (รวมถึงคุกกี้ DoubleClick)
              เพื่อแสดงโฆษณาที่สอดคล้องกับความสนใจของผู้ใช้งาน โดยอ้างอิงจากการเข้าชมเว็บไซต์นี้และเว็บไซต์อื่นบนอินเทอร์เน็ต
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
              <li>
                ผู้ให้บริการโฆษณาภายนอกรวมถึง Google ใช้คุกกี้เพื่อแสดงโฆษณาตามประวัติการเข้าชมก่อนหน้าของผู้ใช้งาน
              </li>
              <li>
                การใช้คุกกี้โฆษณาของ Google ช่วยให้ Google และพาร์ทเนอร์สามารถนำเสนอโฆษณาที่เหมาะสมกับผู้ใช้งานได้
              </li>
              <li>
                ผู้ใช้งานสามารถปิดการแสดงโฆษณาตามความสนใจ (Personalized Advertising) ได้ตลอดเวลาที่{' '}
                <a
                  href="https://adssettings.google.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-400 hover:underline inline-flex items-center gap-1"
                >
                  <span>Google Ads Settings</span>
                  <ExternalLink className="w-3 h-3" />
                </a>{' '}
                หรือศึกษานโยบายเพิ่มเติมที่{' '}
                <a
                  href="https://policies.google.com/technologies/ads"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-amber-400 hover:underline inline-flex items-center gap-1"
                >
                  <span>Google Advertising Policies</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">3. การจัดเก็บข้อมูลในอุปกรณ์ (Local Storage)</h2>
            <p>
              เว็บไซต์มีการใช้ Local Storage ของเบราว์เซอร์เพื่อจดจำการตั้งค่าการแสดงผลของท่าน เช่น จำนวนรายการต่อหน้า
              โดยท่านสามารถล้างข้อมูลดังกล่าวได้ทุกเมื่อผ่านการตั้งค่าของเบราว์เซอร์
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">4. ลิงก์ไปยังเว็บไซต์ภายนอก</h2>
            <p>
              เว็บไซต์ของเรามีลิงก์อ้างอิงไปยังเว็บไซต์ทางการของผู้พัฒนาซอฟต์แวร์และแหล่งความรู้ภายนอก เมื่อท่านคลิกออกจาก {SITE_DOMAIN}
              เว็บไซต์ปลายทางจะมีนโยบายความเป็นส่วนตัวของตนเองซึ่งอยู่นอกเหนือการควบคุมของเรา ขอแนะนำให้ตรวจสอบนโยบายความเป็นส่วนตัวของเว็บไซต์ปลายทางก่อนให้ข้อมูลส่วนบุคคลใดๆ
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">5. สิทธิของเจ้าของข้อมูลส่วนบุคคล (PDPA)</h2>
            <p>
              ตามพระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 ท่านมีสิทธิขอเข้าถึง แก้ไข หรือขอให้ลบข้อมูลที่ท่านได้ส่งผ่านแบบฟอร์มบนเว็บไซต์ของเราได้ตลอดเวลา
              โดยติดต่อมาที่{' '}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-amber-400 hover:underline">
                {CONTACT_EMAIL}
              </a>
            </p>
          </section>
        </article>
      )}

      {/* DISCLAIMER */}
      {page === 'Disclaimer' && (
        <article className="bg-[#0b101c] border border-slate-800 rounded-2xl p-6 sm:p-10 space-y-6 leading-relaxed text-slate-300 text-sm">
          <header className="space-y-2 border-b border-slate-800 pb-5">
            <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Disclaimer</span>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              ข้อจำกัดความรับผิดชอบ (Disclaimer)
            </h1>
            <p className="text-xs text-slate-400">
              ข้อกำหนดการใช้งานเนื้อหา เครื่องมือคำนวณการเทรด และลิงก์อ้างอิงบน {SITE_DOMAIN}
            </p>
          </header>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">1. คำเตือนความเสี่ยงด้านการลงทุนและตลาด Forex / ทองคำ</h2>
            <p>
              บทความ คู่มือ เครื่องคำนวณ Lot Size และเครื่องคำนวณกำไร-ขาดทุน (XAUUSD) ทั้งหมดบนเว็บไซต์ {SITE_NAME} จัดทำขึ้นเพื่อ
              <strong>วัตถุประสงค์ด้านการศึกษาและให้ข้อมูลประกอบการวิเคราะห์เชิงเทคนิคเท่านั้น</strong> ไม่ถือเป็นคำแนะนำในการลงทุน
              การชักชวนซื้อขายหลักทรัพย์ สัญญาซื้อขายล่วงหน้า หรือการรับรองผลตอบแทนใดๆ
            </p>
            <p>
              การซื้อขายในตลาด Forex ทองคำ และสินทรัพย์ที่มีเลเวอเรจมีความเสี่ยงสูงและอาจก่อให้เกิดการขาดทุนมากกว่าเงินลงทุนบางส่วนหรือทั้งหมด
              ผู้ใช้งานควรศึกษาข้อมูลให้เข้าใจอย่างถ่องแท้ ทดสอบกลยุทธ์ในบัญชีทดลอง (Demo) และตัดสินใจด้วยความรับผิดชอบของตนเอง
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">2. ข้อมูลอ้างอิงซอฟต์แวร์ Freeware และ Open Source</h2>
            <p>
              เว็บไซต์ {SITE_DOMAIN} ทำหน้าที่เพียงรวบรวมบทความแนะนำและลิงก์อ้างอิงไปยังเว็บไซต์ทางการของเจ้าของซอฟต์แวร์ Freeware / Open Source เท่านั้น
              เราไม่ได้เป็นเจ้าของลิขสิทธิ์ ไม่ได้ฝากไฟล์ติดตั้งไว้บนเซิร์ฟเวอร์ของเรา และไม่รับผิดชอบต่อการเปลี่ยนแปลงเงื่อนไขการใช้งานของซอฟต์แวร์ปลายทาง
              เครื่องหมายการค้า ชื่อโปรแกรม และโลโก้ทั้งหมดเป็นกรรมสิทธิ์ของเจ้าของลิขสิทธิ์นั้นๆ
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-white">3. ความถูกต้องของข้อมูลและลิงก์ภายนอก</h2>
            <p>
              แม้ทีมงานจะพยายามตรวจสอบและอัปเดตเนื้อหา สูตรคำนวณ และลิงก์ปลายทางให้ถูกต้องและเป็นปัจจุบันอยู่เสมอ
              แต่ไม่อาจรับประกันความสมบูรณ์หรือความต่อเนื่องของเว็บไซต์ภายนอกได้ตลอดเวลา หากพบลิงก์ที่เปลี่ยนแปลงหรือไม่สามารถใช้งานได้
              กรุณาแจ้งทีมงานผ่านหน้า{' '}
              <button
                type="button"
                onClick={() => onNavigatePage('Contact')}
                className="text-amber-400 hover:underline font-semibold bg-transparent border-none p-0 cursor-pointer"
              >
                ติดต่อเรา
              </button>{' '}
              เพื่อดำเนินการแก้ไขโดยทันที
            </p>
          </section>
        </article>
      )}
    </div>
  );
};
