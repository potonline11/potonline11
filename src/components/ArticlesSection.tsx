import React, { useState, useMemo } from 'react';
import { BookOpen, Clock, Calendar, ArrowLeft, Search, ChevronRight, Calculator } from 'lucide-react';
import { ORIGINAL_ARTICLES, ArticleItem } from '../data/articles';

interface ArticlesSectionProps {
  selectedArticleSlug: string | null;
  onSelectArticle: (slug: string | null) => void;
  onOpenTradingTools?: () => void;
}

export const ArticlesSection: React.FC<ArticlesSectionProps> = ({
  selectedArticleSlug,
  onSelectArticle,
  onOpenTradingTools,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'ทั้งหมด' | ArticleItem['category']>('ทั้งหมด');
  const [query, setQuery] = useState('');

  const activeArticle = useMemo(
    () => (selectedArticleSlug ? ORIGINAL_ARTICLES.find((a) => a.slug === selectedArticleSlug) || null : null),
    [selectedArticleSlug]
  );

  const filteredArticles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ORIGINAL_ARTICLES.filter((a) => {
      if (categoryFilter !== 'ทั้งหมด' && a.category !== categoryFilter) return false;
      if (!q) return true;
      const haystack = `${a.title} ${a.summary} ${a.category} ${a.tags.join(' ')}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [categoryFilter, query]);

  const relatedArticles = useMemo(() => {
    if (!activeArticle) return [];
    return ORIGINAL_ARTICLES.filter((a) => a.id !== activeArticle.id && a.category === activeArticle.category).slice(
      0,
      3
    );
  }, [activeArticle]);

  // Full Editorial Reader View
  if (activeArticle) {
    return (
      <div className="max-w-4xl mx-auto space-y-6" id="article-reader-view">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelectArticle(null)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-amber-400 cursor-pointer bg-slate-900 border border-slate-800 px-3.5 py-2 rounded-xl transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>กลับสู่หน้ารวมบทความและคู่มือ</span>
          </button>

          <span className="text-xs font-semibold text-amber-400">{activeArticle.category}</span>
        </div>

        <article className="bg-[#0b101c] border border-slate-800 rounded-2xl overflow-hidden">
          <div className="relative h-56 sm:h-72 bg-slate-950 overflow-hidden">
            <img
              src={activeArticle.coverImage}
              alt={activeArticle.title}
              className="w-full h-full object-cover opacity-80"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b101c] via-[#0b101c]/45 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 space-y-2">
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                <span className="text-amber-400 font-semibold">{activeArticle.category}</span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  {activeArticle.publishedAt}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  อ่านประมาณ {activeArticle.readMinutes} นาที
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white leading-snug tracking-tight">
                {activeArticle.title}
              </h1>
            </div>
          </div>

          <div className="p-6 sm:p-10 space-y-7 max-w-3xl">
            <p className="text-base text-slate-200 leading-relaxed font-medium border-l-2 border-amber-500 pl-4">
              {activeArticle.summary}
            </p>

            {activeArticle.sections.map((sec, idx) => (
              <section key={idx} className="space-y-3.5">
                <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                  {idx + 1}. {sec.heading}
                </h2>
                {sec.paragraphs.map((p, pIdx) => (
                  <p key={pIdx} className="text-sm sm:text-[15px] text-slate-300 leading-7">
                    {p}
                  </p>
                ))}
                {sec.bullets && sec.bullets.length > 0 && (
                  <ul className="space-y-2 pl-5 list-disc text-sm text-slate-300 leading-7 bg-[#070b13] border border-slate-800/80 rounded-xl p-4 sm:p-5">
                    {sec.bullets.map((b, bIdx) => (
                      <li key={bIdx} className="ml-2">
                        {b}
                      </li>
                    ))}
                  </ul>
                )}
                {sec.callout && (
                  <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-4 text-xs sm:text-sm text-amber-200 leading-relaxed">
                    <strong className="text-amber-300 block mb-1">ข้อแนะนำสำคัญ</strong>
                    {sec.callout}
                  </div>
                )}
              </section>
            ))}

            {/* Helpful Tool Link for Trading Articles */}
            {activeArticle.category === 'คู่มือการเทรด Forex/Gold' && onOpenTradingTools && (
              <div className="bg-[#070b13] border border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Calculator className="w-4 h-4 text-amber-400" />
                    <span>ทดลองคำนวณ Lot Size และกำไร-ขาดทุน XAUUSD จริง</span>
                  </h3>
                  <p className="text-xs text-slate-400">
                    ใช้เครื่องคำนวณการเทรดแบบเรียลไทม์บนเว็บไซต์เพื่อวางแผนความเสี่ยงก่อนเปิดออเดอร์
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onOpenTradingTools}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-xl cursor-pointer shrink-0 transition-colors"
                >
                  เปิดเครื่องคำนวณการเทรด
                </button>
              </div>
            )}

            <footer className="pt-5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
              <span>ผู้เขียน: {activeArticle.author}</span>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeArticle.tags.map((tag) => (
                  <span
                    key={tag}
                    className="bg-slate-900 border border-slate-800 text-slate-300 px-2.5 py-0.5 rounded-md text-[11px]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            </footer>
          </div>
        </article>

        {/* Related Articles */}
        {relatedArticles.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-base font-bold text-white">บทความที่เกี่ยวข้องในหมวดเดียวกัน</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {relatedArticles.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => {
                    onSelectArticle(rel.slug);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="text-left bg-[#0b101c] hover:border-amber-500/40 border border-slate-800 rounded-2xl p-4 space-y-2 transition-colors cursor-pointer"
                >
                  <span className="text-[11px] text-amber-400 font-semibold block">{rel.publishedAt}</span>
                  <h4 className="text-sm font-bold text-white line-clamp-2 leading-snug">{rel.title}</h4>
                  <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">{rel.summary}</p>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // Editorial Hub Listing View
  return (
    <div className="space-y-6" id="articles-hub-view">
      {/* Header & Search */}
      <div className="bg-[#0b101c] p-6 rounded-2xl border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold">
            <BookOpen className="w-4 h-4" />
            <span>คลังความรู้ต้นฉบับ ({ORIGINAL_ARTICLES.length} บทความ)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            บทความและคู่มือการเทรด Forex/Gold &amp; ซอฟต์แวร์ Open Source
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl">
            รวมบทความเชิงลึก สูตรคำนวณบริหารความเสี่ยงทองคำ XAUUSD และคู่มือตั้งค่าซอฟต์แวร์ใช้งานฟรีที่เขียนเรียบเรียงอย่างละเอียดสำหรับผู้ใช้งานทุกระดับ
          </p>
        </div>

        <div className="relative w-full md:w-80 shrink-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 w-4 h-4" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ค้นหาบทความ เช่น XAUUSD, MT5, OBS..."
            className="w-full bg-[#070b13] border border-slate-800 text-white rounded-xl py-2.5 pl-10 pr-4 text-xs focus:outline-none focus:border-amber-500"
          />
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-2">
        {(['ทั้งหมด', 'คู่มือการเทรด Forex/Gold', 'คู่มือซอฟต์แวร์ Open Source'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCategoryFilter(cat)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              categoryFilter === cat
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-[#0b101c] border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Articles Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredArticles.map((article) => (
          <article
            key={article.id}
            className="bg-[#0b101c] border border-slate-800 hover:border-amber-500/40 rounded-2xl overflow-hidden flex flex-col justify-between transition-colors group"
          >
            <div>
              <div className="relative h-40 bg-slate-950 overflow-hidden">
                <img
                  src={article.coverImage}
                  alt={article.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-85"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b101c] via-[#0b101c]/20 to-transparent" />
              </div>

              <div className="p-5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span className="text-amber-400 font-semibold truncate">{article.category}</span>
                  <span className="shrink-0 font-mono tabular-nums">{article.readMinutes} นาที</span>
                </div>

                <h3 className="text-base font-bold text-white group-hover:text-amber-400 transition-colors leading-snug line-clamp-2">
                  {article.title}
                </h3>

                <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">{article.summary}</p>
              </div>
            </div>

            <div className="px-5 pb-5 pt-2 flex items-center justify-between border-t border-slate-800/70 mt-2">
              <span className="text-[11px] text-slate-500">{article.publishedAt}</span>
              <button
                type="button"
                onClick={() => {
                  onSelectArticle(article.slug);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="text-xs font-bold text-amber-400 hover:text-amber-300 inline-flex items-center gap-1 cursor-pointer bg-transparent border-none p-0"
              >
                <span>อ่านบทความฉบับเต็ม</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
