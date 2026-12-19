import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Clock,
  Droplets,
  Flame,
  Heart,
  Leaf,
  Lightbulb,
  Sparkles,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Share2,
} from 'lucide-react';
import { submitContactMessage } from '../services/firestoreService';
import { Pagination } from './Pagination';
import { SocialLinks } from './SocialLinks';
import { useSiteExtras, whatsappLink } from '../utils/siteExtras';
import { shareCurrentPage } from '../utils/seoMeta';
import type { BlogPost, CookingTip, PageRoute, SiteSettings } from '../types';

const toBengaliDigits = (val: string | number): string => {
  const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(val).replace(/\d/g, (d) => digits[Number(d)]);
};

const getBlogCreatedMillis = (p: BlogPost): number => {
  const ts = p.createdAt as { toMillis?: () => number; seconds?: number } | undefined;
  if (ts && typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts && typeof ts.seconds === 'number') return ts.seconds * 1000;
  if (p.id.startsWith('blog_')) {
    const parsed = Number(p.id.slice(5));
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return 0;
};

/** One colour per tip category on mobile (same as the app). */
const TIP_TONES = [
  { main: '#E0A21B', soft: '#FDF5E2', Icon: Lightbulb },
  { main: '#1E9E4A', soft: '#E8F6ED', Icon: Leaf },
  { main: '#2E86DE', soft: '#E8F1FB', Icon: Droplets },
  { main: '#F26B1D', soft: '#FEEFE5', Icon: Flame },
  { main: '#8E44AD', soft: '#F3EAF8', Icon: Sparkles },
  { main: '#C2185B', soft: '#FBE8EF', Icon: Heart },
];

const MobileTips: React.FC<{ tips: CookingTip[]; onNavigate: (route: PageRoute) => void }> = ({ tips, onNavigate }) => {
  const [cat, setCat] = useState('সব');
  const cats = useMemo(() => [...new Set(tips.map((t) => t.category).filter(Boolean))], [tips]);
  const toneFor = (c: string) => TIP_TONES[Math.max(0, cats.indexOf(c)) % TIP_TONES.length];
  const list = cat === 'সব' ? tips : tips.filter((t) => t.category === cat);

  return (
    <section className="md:hidden px-4 pt-3.5 pb-6 space-y-3">
      <div className="relative overflow-hidden rounded-[20px] bg-[color:var(--rs-primary)] p-4 flex items-center gap-3.5">
        <span className="pointer-events-none absolute -right-[30px] -top-[34px] w-[120px] h-[120px] rounded-full bg-white/[0.08]" />
        <span className="w-12 h-12 rounded-2xl bg-[#FDF5E2] flex items-center justify-center shrink-0">
          <Lightbulb className="w-6 h-6 text-[#E0A21B] fill-[#E0A21B]/25" />
        </span>
        <div className="min-w-0">
          <h1 className="text-[18px] font-bold text-white">রান্নার টিপস</h1>
          <p className="text-[12.5px] text-white/85">{toBengaliDigits(tips.length)}টি ছোট কৌশল, রান্না হবে আরও সহজ</p>
        </div>
      </div>

      {cats.length > 1 && (
        <div className="flex gap-[7px] overflow-x-auto -mx-4 px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {['সব', ...cats].map((c) => {
            const on = cat === c;
            const tone = c === 'সব' ? null : toneFor(c);
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCat(c)}
                style={on ? { background: tone ? tone.main : 'var(--rs-primary)' } : undefined}
                className={`shrink-0 h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-[12.5px] border cursor-pointer ${
                  on ? 'border-transparent text-white font-bold' : 'bg-white border-[#E9E5DE] text-[#4B4339]'
                }`}
              >
                {tone && !on && <span className="w-[7px] h-[7px] rounded-full" style={{ background: tone.main }} />}
                {c === 'সব' ? 'সব টিপস' : c}
              </button>
            );
          })}
        </div>
      )}

      {list.length === 0 && (
        <p className="text-center text-[14px] text-[#6B7280] py-10">এখনও কোনো টিপস নেই</p>
      )}

      {list.map((tip, index) => {
        const tone = toneFor(tip.category);
        const Icon = tone.Icon;
        return (
          <button
            key={tip.id}
            type="button"
            onClick={() => onNavigate({ page: 'tip-detail', id: tip.id })}
            className="w-full text-left flex gap-[13px] p-[13px] rounded-[18px] bg-white border border-[#EFEBE5] shadow-[0_3px_10px_rgba(0,0,0,0.05)] active:scale-[0.985] transition-transform cursor-pointer"
          >
            <span className="w-[52px] flex flex-col items-center gap-1.5 shrink-0">
              <span className="w-[50px] h-[50px] rounded-2xl flex items-center justify-center" style={{ background: tone.soft }}>
                <Icon className="w-[23px] h-[23px]" style={{ color: tone.main }} />
              </span>
              <span className="text-[11px] font-bold tabular-nums" style={{ color: tone.main }}>
                #{toBengaliDigits(String(index + 1).padStart(2, '0'))}
              </span>
            </span>
            <span className="flex-1 min-w-0 flex flex-col gap-1">
              {tip.category && (
                <span className="text-[11px] font-bold truncate" style={{ color: tone.main }}>
                  {tip.category}
                </span>
              )}
              <span className="text-[15.5px] font-bold text-[#1F1A14] leading-[22px] line-clamp-2">{tip.title}</span>
              {tip.summary && (
                <span className="text-[12.5px] text-[#6B7280] leading-[19px] line-clamp-2">{tip.summary}</span>
              )}
              <span className="mt-1 flex items-center gap-1.5 text-[11.5px] text-[#6B7280]">
                {tip.readTime && (
                  <>
                    <Clock className="w-3 h-3" />
                    {tip.readTime}
                  </>
                )}
                <span className="ml-auto font-bold text-[color:var(--rs-primary)]">পড়ুন →</span>
              </span>
            </span>
          </button>
        );
      })}
    </section>
  );
};

export const TipsSection: React.FC<{
  tips: CookingTip[];
  onNavigate: (route: PageRoute) => void;
}> = ({ tips, onNavigate }) => {
  const published = tips.filter((t) => t.isPublished);

  return (
    <>
    <MobileTips tips={published} onNavigate={onNavigate} />
    <section className="hidden md:block max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-12">
      <div className="mb-8">
        <h1 className="font-display-bn text-2xl sm:text-3xl font-bold text-[#1A1A1A]">
          রান্নাঘরের বিশেষজ্ঞ টিপস
        </h1>
        <p className="text-sm text-gray-600 mt-1">
          প্রতিদিনের রান্না সহজ ও আরও সুস্বাদু করার পরীক্ষিত কৌশল
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {published.map((tip) => (
          <article
            key={tip.id}
            onClick={() => onNavigate({ page: 'tip-detail', id: tip.id })}
            className="p-6 rounded-2xl bg-white border border-gray-200 hover:border-[color:var(--rs-primary)]/40 hover:shadow-sm transition-all cursor-pointer flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between text-xs text-gray-500 mb-3">
                <span className="font-semibold text-[color:var(--rs-primary)]">{tip.category}</span>
                <span>{tip.readTime}</span>
              </div>
              <h2 className="text-lg font-bold text-[#1A1A1A] flex items-start gap-2.5">
                <Lightbulb className="w-5 h-5 text-[color:var(--rs-gold)] shrink-0 mt-0.5" />
                <span>{tip.title}</span>
              </h2>
              <p className="text-sm text-gray-600 mt-2.5 leading-relaxed">{tip.summary}</p>
            </div>

            <span className="mt-4 text-xs font-bold text-[color:var(--rs-accent)] hover:underline self-start">
              সম্পূর্ণ পড়ুন →
            </span>
          </article>
        ))}
      </div>
    </section>
    </>
  );
};

export const TipDetailPage: React.FC<{
  tip: CookingTip | undefined;
  onNavigate: (route: PageRoute) => void;
}> = ({ tip, onNavigate }) => {
  if (!tip) {
    return (
      <section className="max-w-2xl mx-auto px-4 py-14 text-center space-y-4">
        <h1 className="font-display-bn text-2xl font-bold">টিপস পাওয়া যায়নি</h1>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'tips' })}
          className="px-5 py-2.5 rounded-xl bg-[color:var(--rs-primary)] text-white text-sm font-bold cursor-pointer"
        >
          সব টিপস দেখুন
        </button>
      </section>
    );
  }

  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-8 md:py-12 space-y-6">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'tips' })}
        className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-[color:var(--rs-primary)] cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        সব টিপসে ফিরে যান
      </button>

      <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-9 shadow-xs space-y-4">
        <p className="text-xs font-bold text-[color:var(--rs-primary)]">
          {tip.category} · {tip.readTime}
        </p>
        <h1 className="font-display-bn text-2xl sm:text-3xl font-bold text-[#1A1A1A]">
          {tip.title}
        </h1>
        <p className="text-sm text-gray-500 border-b border-gray-100 pb-4">{tip.summary}</p>
        <div className="text-base text-gray-800 leading-relaxed whitespace-pre-line pt-2">
          {tip.content}
        </div>
      </div>
    </article>
  );
};

const BLOGS_PER_PAGE = 9;

export const BlogSection: React.FC<{
  posts: BlogPost[];
  onNavigate: (route: PageRoute) => void;
}> = ({ posts, onNavigate }) => {
  const sectionRef = useRef<HTMLElement>(null);
  const [currentPage, setCurrentPage] = useState(1);

  const published = useMemo(() => {
    return posts
      .filter((p) => p.isPublished)
      .sort((a, b) => getBlogCreatedMillis(b) - getBlogCreatedMillis(a));
  }, [posts]);

  const totalPages = Math.max(1, Math.ceil(published.length / BLOGS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedPosts = useMemo(() => {
    const start = (safePage - 1) * BLOGS_PER_PAGE;
    return published.slice(start, start + BLOGS_PER_PAGE);
  }, [published, safePage]);

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(nextPage, totalPages));
    setCurrentPage(clamped);
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section ref={sectionRef} className="max-w-6xl mx-auto px-4 sm:px-6 py-8 md:py-12">
      <div className="mb-8">
        <h1 className="font-display-bn text-2xl sm:text-3xl font-bold text-[#1A1A1A]">
          রন্ধন শিল্প ও খাদ্য ব্লগ
        </h1>
        <p className="text-sm text-gray-600 mt-1">
          বাঙালি খাদ্যের ইতিহাস, মশলার গল্প ও শেফদের অভিজ্ঞতা
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {paginatedPosts.map((post) => (
          <article
            key={post.id}
            onClick={() => onNavigate({ page: 'blog-detail', id: post.id })}
            className="bg-white rounded-2xl border border-gray-200 overflow-hidden hover:shadow-md transition-shadow cursor-pointer flex flex-col"
          >
            <div className="aspect-[16/10] bg-gray-100 overflow-hidden">
              <img
                src={post.imageUrl}
                alt={post.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <span className="font-semibold text-[color:var(--rs-accent)]">{post.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{post.readTime}</span>
                </div>
                <h2 className="text-lg font-bold text-[#1A1A1A] mt-2 leading-snug">
                  {post.title}
                </h2>
                <p className="text-sm text-gray-600 mt-2 line-clamp-2">{post.excerpt}</p>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Back / Next Pagination Bar (9 blogs per page) */}
      {published.length > 0 && (
        <Pagination
          page={safePage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          ariaLabel="ব্লগ পেজিনেশন"
          className="mt-10 pt-6 border-t border-gray-100"
        />
      )}
    </section>
  );
};

export const BlogDetailPage: React.FC<{
  post: BlogPost | undefined;
  onNavigate: (route: PageRoute) => void;
}> = ({ post, onNavigate }) => {
  const [shareCopied, setShareCopied] = useState(false);

  if (!post) {
    return (
      <section className="max-w-2xl mx-auto px-4 py-14 text-center space-y-4">
        <h1 className="font-display-bn text-2xl font-bold">ব্লগ পোস্ট পাওয়া যায়নি</h1>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'blog' })}
          className="px-5 py-2.5 rounded-xl bg-[color:var(--rs-primary)] text-white text-sm font-bold cursor-pointer"
        >
          সব ব্লগে ফিরে যান
        </button>
      </section>
    );
  }

  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-8 md:py-12 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate({ page: 'blog' })}
          className="inline-flex items-center gap-2 text-sm font-semibold text-gray-600 hover:text-[color:var(--rs-primary)] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          সব ব্লগে ফিরে যান
        </button>

        <button
          type="button"
          onClick={async () => {
            const res = await shareCurrentPage({
              title: post.title,
              text: post.excerpt,
            });
            if (res === 'copied') {
              setShareCopied(true);
              setTimeout(() => setShareCopied(false), 2400);
            }
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold cursor-pointer transition-colors"
        >
          <Share2 className="w-3.5 h-3.5 text-[color:var(--rs-primary)]" />
          <span>{shareCopied ? 'লিংক কপি হয়েছে' : 'শেয়ার করুন'}</span>
        </button>
      </div>

      <div className="bg-white rounded-3xl border border-gray-200 overflow-hidden shadow-xs">
        <img
          src={post.imageUrl}
          alt={post.title}
          referrerPolicy="no-referrer"
          className="w-full h-64 sm:h-80 object-cover"
        />
        <div className="p-6 sm:p-9 space-y-4">
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <BookOpen className="w-4 h-4 text-[color:var(--rs-accent)]" />
            <span className="font-semibold text-[color:var(--rs-accent)]">{post.category}</span>
            <span aria-hidden="true">·</span>
            <Clock className="w-3.5 h-3.5" />
            <span>{post.readTime}</span>
          </div>
          <h1 className="font-display-bn text-2xl sm:text-3xl font-bold text-[#1A1A1A]">
            {post.title}
          </h1>
          <div className="border-b border-gray-100" />
          <p className="text-base text-gray-800 leading-relaxed whitespace-pre-line pt-1">
            {post.content}
          </p>
        </div>
      </div>
    </article>
  );
};

/** WhatsApp button and social page icons, shown only when set in admin. */
const ContactExtras: React.FC = () => {
  const extras = useSiteExtras();
  const wa = extras.whatsappNumber ? whatsappLink(extras.whatsappNumber) : '';
  return (
    <div className="space-y-4">
      {wa && (
        <a
          href={wa}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5A] text-white text-sm font-bold transition-colors"
        >
          <MessageCircle className="w-4 h-4" />
          হোয়াটসঅ্যাপে মেসেজ করুন
        </a>
      )}
      <SocialLinks />
    </div>
  );
};

export const ContactSection: React.FC<{ settings: SiteSettings }> = ({ settings }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await submitContactMessage({ name, email, subject, message });
      setSent(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch {
      setError('বার্তা পাঠানো যায়নি। অনুগ্রহ করে সব ঘর সঠিকভাবে পূরণ করে আবার চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-8 md:py-12">
      <div className="grid grid-cols-1 md:grid-cols-5 gap-8 items-start">
        <div className="md:col-span-2 space-y-5">
          <div>
            <h1 className="font-display-bn text-2xl sm:text-3xl font-bold text-[#1A1A1A]">
              যোগাযোগ করুন
            </h1>
            <p className="text-sm text-gray-600 mt-2 leading-relaxed">
              রেসিপি সম্পর্কিত কোনো প্রশ্ন বা সাবস্ক্রিপশন সহায়তার জন্য আমাদের লিখুন।
            </p>
          </div>

          <div className="space-y-4 pt-2 text-sm text-gray-700">
            <div className="flex items-start gap-3">
              <Mail className="w-5 h-5 text-[color:var(--rs-primary)] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#1A1A1A]">ইমেইল</p>
                <p>{settings.contactEmail}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Phone className="w-5 h-5 text-[color:var(--rs-accent)] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#1A1A1A]">ফোন</p>
                <p>{settings.contactPhone}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[color:var(--rs-gold)] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#1A1A1A]">ঠিকানা</p>
                <p>{settings.contactAddress}</p>
              </div>
            </div>
          </div>

          <ContactExtras />
        </div>

        <div className="md:col-span-3 bg-white rounded-2xl border border-gray-200 p-6 sm:p-7 shadow-xs">
          {sent ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-lg font-bold text-[color:var(--rs-primary)]">আপনার বার্তা সফলভাবে পাঠানো হয়েছে!</p>
              <p className="text-sm text-gray-600">আমরা খুব দ্রুত আপনার সাথে যোগাযোগ করব।</p>
              <button
                type="button"
                onClick={() => setSent(false)}
                className="px-4 py-2 rounded-xl bg-[color:var(--rs-primary)] text-white text-xs font-bold cursor-pointer"
              >
                আরেকটি বার্তা পাঠান
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">আপনার নাম</label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="আপনার নাম লিখুন"
                    className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[color:var(--rs-primary)]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">ইমেইল</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[color:var(--rs-primary)]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">বিষয়</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="যেমন: প্রো মেম্বারশিপ সম্পর্কে জানতে চাই"
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[color:var(--rs-primary)]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">বার্তা</label>
                <textarea
                  required
                  minLength={5}
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="আপনার প্রশ্ন বা মতামত বিস্তারিত লিখুন..."
                  className="w-full px-3.5 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:border-[color:var(--rs-primary)]"
                />
              </div>

              {error && <p className="text-xs text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[color:var(--rs-primary)] hover:bg-[color:var(--rs-primary-dark)] text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                {submitting ? 'পাঠানো হচ্ছে...' : 'বার্তা পাঠান'}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
