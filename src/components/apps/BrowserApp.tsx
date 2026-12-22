import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  ExternalLink,
  Globe,
  History,
  Loader2,
  Lock,
  PlayCircle,
  Plus,
  RotateCw,
  Search,
  Star,
  X,
} from 'lucide-react';
import { INITIAL_ANDROID_CATALOG } from '../../constants/apps';
import { isNativeAndroidRuntime, launchAndroidApp, openExternalUrl } from '../../utils/androidBridge';
import {
  isLikelyFrameBlocked,
  parseBrowserInput,
  type ParsedNavigation,
} from '../../utils/browser';
import { ChromeGlyph } from '../AppIcon';

interface BrowserTab {
  id: string;
  nav: ParsedNavigation;
}

interface WikiResult {
  pageid: number;
  title: string;
  snippet: string;
  url: string;
}

interface DdgAnswer {
  heading: string;
  abstractText: string;
  abstractUrl: string;
  abstractSource: string;
  image?: string;
}

interface ReaderArticle {
  title: string;
  extract: string;
  thumbnail?: string;
  url: string;
  loading?: boolean;
}

interface BrowserAppProps {
  onNotify?: (title: string, body: string) => void;
}

const DEFAULT_BOOKMARKS = [
  { label: 'New Tab', url: 'chrome://newtab' },
  { label: 'YouTube', url: 'https://www.youtube.com' },
  { label: 'Google', url: 'https://www.google.com' },
  { label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page' },
  { label: 'GitHub', url: 'https://github.com' },
  { label: 'OpenStreetMap', url: 'https://www.openstreetmap.org/export/embed.html' },
  { label: 'MDN Docs', url: 'https://developer.mozilla.org/' },
];

const CHROME_SHORTCUTS = [
  { label: 'YouTube', url: 'https://www.youtube.com', color: '#dc2626', badge: 'YT' },
  { label: 'Wikipedia', url: 'https://en.wikipedia.org/wiki/Main_Page', color: '#334155', badge: 'W' },
  { label: 'GitHub', url: 'https://github.com', color: '#111827', badge: 'GH' },
  { label: 'OpenStreetMap', url: 'https://www.openstreetmap.org/export/embed.html', color: '#16a34a', badge: 'M' },
];

const QUICK_SEARCH_TOPICS = [
  'Samsung Galaxy Tab A7 Lite',
  'Android launcher',
  'PowerVR GE8320',
  'Windows 11',
];

const INITIAL_NAV: ParsedNavigation = {
  kind: 'newtab',
  url: 'chrome://newtab',
  title: 'New Tab',
};

function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

export function BrowserApp({ onNotify }: BrowserAppProps) {
  const [tabs, setTabs] = useState<BrowserTab[]>([
    { id: 'tab-1', nav: INITIAL_NAV },
  ]);
  const [activeId, setActiveId] = useState('tab-1');
  const [inputUrl, setInputUrl] = useState('');
  const [newTabQuery, setNewTabQuery] = useState('');
  const [ytInput, setYtInput] = useState('');
  const [history, setHistory] = useState<ParsedNavigation[]>([INITIAL_NAV]);
  const [histIdx, setHistIdx] = useState(0);
  const [bookmarks, setBookmarks] = useState(DEFAULT_BOOKMARKS);
  const [reloadTick, setReloadTick] = useState(0);
  const [showHistory, setShowHistory] = useState(false);
  const [handoffNote, setHandoffNote] = useState<string | null>(null);

  // Live in-app search & reader state (CORS-friendly client-side APIs — APK safe)
  const [wikiResults, setWikiResults] = useState<WikiResult[]>([]);
  const [ddgAnswer, setDdgAnswer] = useState<DdgAnswer | null>(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [readerArticle, setReaderArticle] = useState<ReaderArticle | null>(null);

  const active = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const { nav } = active;
  const isNewTab = nav.kind === 'newtab';
  const isBookmarked = bookmarks.some((b) => b.url === nav.url);
  const frameBlocked = nav.kind === 'web' && isLikelyFrameBlocked(nav.url);

  const navigate = (raw: string) => {
    const parsed = parseBrowserInput(raw);
    setTabs((prev) => prev.map((t) => (t.id === active.id ? { ...t, nav: parsed } : t)));
    setInputUrl(parsed.kind === 'newtab' ? '' : parsed.kind === 'search' ? parsed.query : parsed.url);
    const nextHist = [...history.slice(0, histIdx + 1), parsed];
    setHistory(nextHist);
    setHistIdx(nextHist.length - 1);
    setShowHistory(false);
    setHandoffNote(null);
    setReaderArticle(null);
  };

  // Run real client-side search when nav.kind === 'search'
  useEffect(() => {
    if (nav.kind !== 'search') return;
    const query = nav.query.trim();
    if (!query) return;

    let cancelled = false;
    setSearchLoading(true);
    setSearchError(null);
    setWikiResults([]);
    setDdgAnswer(null);

    const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&origin=*&srlimit=10&srsearch=${encodeURIComponent(query)}`;
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;

    Promise.allSettled([
      fetch(wikiUrl).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
      fetch(ddgUrl).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`)))),
    ]).then(([wikiRes, ddgRes]) => {
      if (cancelled) return;

      let loadedAny = false;
      if (wikiRes.status === 'fulfilled') {
        const items: Array<{ pageid: number; title: string; snippet: string }> =
          wikiRes.value?.query?.search ?? [];
        const mapped = items.map((item) => ({
          pageid: item.pageid,
          title: item.title,
          snippet: stripHtmlTags(item.snippet || ''),
          url: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/\s+/g, '_'))}`,
        }));
        setWikiResults(mapped);
        loadedAny = loadedAny || mapped.length > 0;
      }

      if (ddgRes.status === 'fulfilled') {
        const d = ddgRes.value;
        if (d?.AbstractText) {
          const imgRaw: string = d.Image || '';
          const image = imgRaw
            ? imgRaw.startsWith('http')
              ? imgRaw
              : `https://duckduckgo.com${imgRaw}`
            : undefined;
          setDdgAnswer({
            heading: d.Heading || query,
            abstractText: d.AbstractText,
            abstractUrl: d.AbstractURL || nav.url,
            abstractSource: d.AbstractSource || 'DuckDuckGo Instant Answer',
            image,
          });
          loadedAny = true;
        }
      }

      if (wikiRes.status === 'rejected' && ddgRes.status === 'rejected') {
        setSearchError(
          'Could not reach live search right now. Check your internet connection or use Open on Google below.'
        );
      } else if (!loadedAny) {
        setSearchError('No instant summary found for this query. Try another keyword or open full Google results below.');
      }

      setSearchLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [nav.kind, nav.kind === 'search' ? nav.query : '', nav.url, reloadTick]);

  const openWikiReader = async (result: WikiResult) => {
    setReaderArticle({
      title: result.title,
      extract: '',
      url: result.url,
      loading: true,
    });
    try {
      const api = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts|pageimages&exintro=1&explaintext=1&pithumbsize=520&format=json&origin=*&pageids=${result.pageid}`;
      const res = await fetch(api);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const page = data?.query?.pages?.[String(result.pageid)];
      setReaderArticle({
        title: page?.title ?? result.title,
        extract: page?.extract || result.snippet || 'No summary text returned for this article.',
        thumbnail: page?.thumbnail?.source,
        url: result.url,
        loading: false,
      });
    } catch {
      setReaderArticle({
        title: result.title,
        extract: result.snippet || 'Could not load article preview. Tap Open full page to read online.',
        url: result.url,
        loading: false,
      });
    }
  };

  const addTab = () => {
    const id = `tab-${Date.now()}`;
    setTabs((prev) => [...prev, { id, nav: INITIAL_NAV }]);
    setActiveId(id);
    setInputUrl('');
    setShowHistory(false);
    setReaderArticle(null);
  };

  const closeTab = (id: string) => {
    if (tabs.length === 1) {
      navigate('chrome://newtab');
      return;
    }
    const next = tabs.filter((t) => t.id !== id);
    setTabs(next);
    if (activeId === id) {
      const fallback = next[0];
      setActiveId(fallback.id);
      setInputUrl(
        fallback.nav.kind === 'newtab'
          ? ''
          : fallback.nav.kind === 'search'
          ? fallback.nav.query
          : fallback.nav.url
      );
      setReaderArticle(null);
    }
  };

  const handleOpenExternal = async (url: string) => {
    if (isNativeAndroidRuntime()) {
      const opened = await openExternalUrl(url);
      if (opened) {
        onNotify?.('Chrome', `Opened ${url} in Android browser.`);
        return;
      }
    }
    setHandoffNote(`Ready to open ${url}. Tap "Open full site" to view it in a full browser tab.`);
  };

  const handleOpenAndroidChrome = async () => {
    const targetUrl = readerArticle?.url ?? (nav.kind !== 'newtab' ? nav.url : 'https://www.google.com');
    if (isNativeAndroidRuntime()) {
      const opened = await openExternalUrl(targetUrl);
      if (opened) {
        onNotify?.('Chrome', `Opened ${readerArticle?.title ?? nav.title} in Android Chrome.`);
        return;
      }
    }
    const chromePkg = INITIAL_ANDROID_CATALOG.find((a) => a.packageName === 'com.android.chrome') ?? {
      packageName: 'com.android.chrome',
      label: 'Chrome',
      category: 'Internet',
      version: 'latest',
      supportsFreeform: true,
      supportsMultiWindow: true,
      iconBg: '#1a73e8',
      initials: 'Ch',
      installed: true,
    };
    const res = await launchAndroidApp(chromePkg, 'freeform');
    setHandoffNote(res.message);
    onNotify?.('Chrome', res.message);
  };

  const externalTargetUrl = readerArticle?.url ?? nav.url;

  return (
    <div className="flex h-full flex-col bg-white text-slate-900 dark:bg-[#202124] dark:text-[#e8eaed]">
      {/* Chrome Tab Strip */}
      <div className="flex items-end gap-1 overflow-x-auto bg-[#dee1e6] px-2 pt-1.5 dark:bg-[#17181b]">
        {tabs.map((t) => {
          const isCurrent = t.id === active.id;
          return (
            <div
              key={t.id}
              onClick={() => {
                setActiveId(t.id);
                setInputUrl(
                  t.nav.kind === 'newtab'
                    ? ''
                    : t.nav.kind === 'search'
                    ? t.nav.query
                    : t.nav.url
                );
                setShowHistory(false);
                setReaderArticle(null);
              }}
              className={`group flex min-w-[120px] max-w-[200px] shrink-0 cursor-pointer items-center gap-2 rounded-t-xl px-3 py-1.5 text-xs transition-colors ${
                isCurrent
                  ? 'bg-white font-medium text-slate-900 shadow-sm dark:bg-[#202124] dark:text-[#e8eaed]'
                  : 'text-slate-600 hover:bg-white/50 dark:text-slate-400 dark:hover:bg-white/8'
              }`}
            >
              <ChromeGlyph size={14} />
              <span className="flex-1 truncate">{t.nav.title}</span>
              <button
                type="button"
                aria-label={`Close ${t.nav.title} tab`}
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(t.id);
                }}
                className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/15"
              >
                <X size={11} />
              </button>
            </div>
          );
        })}
        <button
          type="button"
          onClick={addTab}
          aria-label="New Chrome tab"
          className="mb-1.5 ml-0.5 rounded-full p-1.5 text-slate-700 hover:bg-black/10 dark:text-slate-300 dark:hover:bg-white/10"
        >
          <Plus size={14} />
        </button>
      </div>

      {/* Chrome Omnibox Bar */}
      <div className="flex items-center gap-1.5 border-b border-slate-200 bg-white px-2.5 py-1.5 dark:border-white/10 dark:bg-[#202124]">
        <button
          type="button"
          disabled={histIdx <= 0 && !readerArticle}
          aria-label="Chrome back"
          onClick={() => {
            if (readerArticle) {
              setReaderArticle(null);
              return;
            }
            const idx = Math.max(0, histIdx - 1);
            const target = history[idx];
            setHistIdx(idx);
            setInputUrl(
              target.kind === 'newtab'
                ? ''
                : target.kind === 'search'
                ? target.query
                : target.url
            );
            setTabs((prev) => prev.map((t) => (t.id === active.id ? { ...t, nav: target } : t)));
            setShowHistory(false);
          }}
          className="rounded-full p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-200 dark:hover:bg-white/10"
        >
          <ArrowLeft size={14} />
        </button>
        <button
          type="button"
          disabled={histIdx >= history.length - 1}
          aria-label="Chrome forward"
          onClick={() => {
            const idx = Math.min(history.length - 1, histIdx + 1);
            const target = history[idx];
            setHistIdx(idx);
            setInputUrl(
              target.kind === 'newtab'
                ? ''
                : target.kind === 'search'
                ? target.query
                : target.url
            );
            setTabs((prev) => prev.map((t) => (t.id === active.id ? { ...t, nav: target } : t)));
            setShowHistory(false);
            setReaderArticle(null);
          }}
          className="rounded-full p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-30 dark:text-slate-200 dark:hover:bg-white/10"
        >
          <ArrowRight size={14} />
        </button>
        <button
          type="button"
          aria-label="Reload page"
          onClick={() => setReloadTick((k) => k + 1)}
          className="rounded-full p-1.5 text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10"
        >
          <RotateCw size={14} />
        </button>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            navigate(inputUrl);
          }}
          className="flex flex-1 items-center gap-2 rounded-full bg-[#f1f3f4] px-3.5 py-1.5 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#1a73e8]/50 dark:bg-[#303134] dark:focus-within:bg-[#303134]"
        >
          {isNewTab || nav.kind === 'search' ? (
            <Search size={13} className="shrink-0 text-slate-500 dark:text-slate-400" />
          ) : (
            <Lock size={12} className="shrink-0 text-slate-500 dark:text-slate-400" />
          )}
          <input
            type="text"
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            aria-label="Chrome address bar"
            placeholder="Search the web or type a URL (youtube.com, wikipedia.org...)"
            className="w-full bg-transparent text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-[#e8eaed] dark:placeholder:text-slate-400"
          />
          {!isNewTab && (
            <button
              type="button"
              aria-label={isBookmarked ? 'Page bookmarked' : 'Bookmark current page'}
              onClick={() => {
                if (!isBookmarked) {
                  setBookmarks((prev) => [...prev, { label: nav.title, url: nav.url }]);
                  onNotify?.('Chrome', `Bookmarked "${nav.title}".`);
                } else {
                  setBookmarks((prev) => prev.filter((b) => b.url !== nav.url || b.url === 'chrome://newtab'));
                }
              }}
              className="rounded-full p-0.5 text-slate-500 hover:text-[#1a73e8] dark:text-slate-400"
            >
              {isBookmarked ? (
                <Star size={13} fill="#1a73e8" className="text-[#1a73e8]" />
              ) : (
                <Bookmark size={13} />
              )}
            </button>
          )}
        </form>

        <button
          type="button"
          aria-label="Toggle history"
          onClick={() => setShowHistory((v) => !v)}
          className={`rounded-full p-1.5 hover:bg-slate-100 dark:hover:bg-white/10 ${
            showHistory ? 'bg-[#1a73e8]/15 text-[#1a73e8]' : 'text-slate-700 dark:text-slate-200'
          }`}
        >
          <History size={14} />
        </button>

        {!isNewTab && !isNativeAndroidRuntime() && (
          <a
            href={externalTargetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#1a73e8] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#1765cc]"
          >
            <ExternalLink size={12} />
            <span className="hidden sm:inline">Open full site</span>
          </a>
        )}

        <button
          type="button"
          onClick={handleOpenAndroidChrome}
          title="Launch native Android Chrome (com.android.chrome)"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-300 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
        >
          <ExternalLink size={12} />
          <span className="hidden md:inline">Android Chrome</span>
        </button>
      </div>

      {/* Bookmarks Bar */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-1 text-[11px] dark:border-white/10 dark:bg-[#202124]">
        {bookmarks.map((b) => (
          <button
            key={b.url}
            type="button"
            onClick={() => navigate(b.url)}
            className="shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-slate-600 hover:bg-[#f1f3f4] dark:text-slate-300 dark:hover:bg-white/10"
          >
            {b.label}
          </button>
        ))}
      </div>

      {handoffNote && (
        <div className="flex items-center justify-between gap-2 border-b border-[#1a73e8]/25 bg-[#1a73e8]/10 px-3 py-1.5 text-[11px] text-[#174ea6] dark:text-[#8ab4f8]">
          <span className="min-w-0 flex-1">{handoffNote}</span>
          <button
            type="button"
            aria-label="Dismiss Chrome note"
            onClick={() => setHandoffNote(null)}
            className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
          >
            <X size={12} />
          </button>
        </div>
      )}

      {/* Viewport */}
      <div className="relative min-h-0 flex-1 overflow-y-auto">
        {showHistory && (
          <div className="h-full overflow-y-auto p-5">
            <h2 className="mb-3 text-sm font-semibold">Browsing History</h2>
            <div className="space-y-1.5">
              {[...history].reverse().map((entry, idx) => (
                <button
                  key={`${entry.url}-${idx}`}
                  type="button"
                  onClick={() => navigate(entry.kind === 'search' ? entry.query : entry.url)}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/6"
                >
                  <span className="truncate font-medium">{entry.title}</span>
                  <span className="ml-3 truncate text-[11px] text-slate-500">{entry.url}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {!showHistory && nav.kind === 'newtab' && (
          <div className="mx-auto flex max-w-xl flex-col items-center px-6 py-10 text-center">
            <ChromeGlyph size={44} />
            <h1 className="mt-3 text-3xl font-semibold tracking-tight">
              <span className="text-[#4285F4]">G</span>
              <span className="text-[#EA4335]">o</span>
              <span className="text-[#FBBC05]">o</span>
              <span className="text-[#4285F4]">g</span>
              <span className="text-[#34A853]">l</span>
              <span className="text-[#EA4335]">e</span>
              <span className="ml-2 text-lg font-medium text-slate-500 dark:text-slate-400">
                Chrome
              </span>
            </h1>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTabQuery.trim()) return;
                navigate(newTabQuery);
                setNewTabQuery('');
              }}
              className="mt-6 flex w-full items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2.5 shadow-sm focus-within:ring-2 focus-within:ring-[#1a73e8]/40 dark:border-white/10 dark:bg-[#303134]"
            >
              <Search size={16} className="shrink-0 text-slate-400" />
              <input
                type="text"
                value={newTabQuery}
                onChange={(e) => setNewTabQuery(e.target.value)}
                aria-label="Search the web or type a URL"
                placeholder="Search the web or type a URL (youtube.com, wikipedia.org...)"
                className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none dark:text-[#e8eaed] dark:placeholder:text-slate-400"
              />
              <button
                type="submit"
                className="shrink-0 rounded-full bg-[#1a73e8] px-4 py-1 text-xs font-medium text-white hover:bg-[#1765cc]"
              >
                Search
              </button>
            </form>

            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {QUICK_SEARCH_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => navigate(topic)}
                  className="rounded-full bg-[#f1f3f4] px-3 py-1 text-[11px] text-slate-700 hover:bg-[#e2e5e9] dark:bg-white/8 dark:text-slate-300 dark:hover:bg-white/14"
                >
                  {topic}
                </button>
              ))}
            </div>

            <div className="mt-7 grid w-full max-w-md grid-cols-2 gap-3 sm:grid-cols-4">
              {CHROME_SHORTCUTS.map((s) => (
                <button
                  key={s.url}
                  type="button"
                  onClick={() => navigate(s.url)}
                  className="flex flex-col items-center gap-2 rounded-xl p-3 text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/8"
                >
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-full text-sm font-semibold text-white shadow-sm"
                    style={{ backgroundColor: s.color }}
                  >
                    {s.badge}
                  </span>
                  <span className="truncate text-[11px]">{s.label}</span>
                </button>
              ))}
            </div>

            <p className="mt-7 max-w-md text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              Search anything above for live in-app answers and readable articles, or paste a <strong>YouTube video link</strong> to watch inside Chrome. Browser security headers block Google/YouTube/TikTok homepages inside frames — tap <strong>Open full site</strong> for the real site.
            </p>
          </div>
        )}

        {!showHistory && nav.kind === 'search' && (
          <div className="mx-auto max-w-3xl px-5 py-5">
            {readerArticle ? (
              <article className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => setReaderArticle(null)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
                  >
                    <ArrowLeft size={13} /> Back to results
                  </button>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate(readerArticle.url)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-medium hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
                    >
                      <Globe size={13} /> Open embedded page
                    </button>
                    <a
                      href={readerArticle.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleOpenExternal(readerArticle.url).catch(() => {})}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#1a73e8] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1765cc]"
                    >
                      <ExternalLink size={13} /> Open full page
                    </a>
                  </div>
                </div>

                <div>
                  <div className="mb-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#1a73e8] dark:text-[#8ab4f8]">
                    <BookOpen size={12} /> In-App Reader · Wikipedia
                  </div>
                  <h1 className="text-2xl font-semibold tracking-tight">{readerArticle.title}</h1>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500">{readerArticle.url}</div>
                </div>

                {readerArticle.loading ? (
                  <div className="flex items-center gap-2 py-8 text-xs text-slate-500">
                    <Loader2 size={15} className="animate-spin" /> Loading article summary...
                  </div>
                ) : (
                  <div className="space-y-4">
                    {readerArticle.thumbnail && (
                      <img
                        src={readerArticle.thumbnail}
                        alt={readerArticle.title}
                        referrerPolicy="no-referrer"
                        className="max-h-64 w-auto rounded-xl border border-slate-200 object-cover shadow-sm dark:border-white/10"
                      />
                    )}
                    <div className="space-y-3 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                      {readerArticle.extract.split('\n').filter(Boolean).map((para, idx) => (
                        <p key={idx}>{para}</p>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 dark:border-white/10">
                  <div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      Live in-app search results for
                    </div>
                    <h2 className="text-lg font-semibold">&ldquo;{nav.query}&rdquo;</h2>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={`https://www.google.com/search?q=${encodeURIComponent(nav.query)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => handleOpenExternal(`https://www.google.com/search?q=${encodeURIComponent(nav.query)}`).catch(() => {})}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#1a73e8] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#1765cc]"
                    >
                      <ExternalLink size={12} /> Open on Google
                    </a>
                    <a
                      href={`https://www.youtube.com/results?search_query=${encodeURIComponent(nav.query)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#dc2626] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#b91c1c]"
                    >
                      <PlayCircle size={12} /> Search YouTube
                    </a>
                  </div>
                </div>

                {searchLoading && (
                  <div className="flex items-center gap-2 py-6 text-xs text-slate-500">
                    <Loader2 size={15} className="animate-spin text-[#1a73e8]" /> Searching live web indexes...
                  </div>
                )}

                {!searchLoading && searchError && !ddgAnswer && wikiResults.length === 0 && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                    {searchError}
                  </div>
                )}

                {!searchLoading && ddgAnswer && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-white/10 dark:bg-white/[0.04]">
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#1a73e8] dark:text-[#8ab4f8]">
                      Instant Answer · {ddgAnswer.abstractSource}
                    </div>
                    <div className="flex flex-col gap-3 sm:flex-row">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <h3 className="text-base font-semibold">{ddgAnswer.heading}</h3>
                        <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                          {ddgAnswer.abstractText}
                        </p>
                        <a
                          href={ddgAnswer.abstractUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 pt-1 text-[11px] font-medium text-[#1a73e8] hover:underline dark:text-[#8ab4f8]"
                        >
                          Read source <ExternalLink size={11} />
                        </a>
                      </div>
                      {ddgAnswer.image && (
                        <img
                          src={ddgAnswer.image}
                          alt={ddgAnswer.heading}
                          referrerPolicy="no-referrer"
                          className="h-24 w-24 shrink-0 rounded-xl border border-slate-200 bg-white object-contain p-1 dark:border-white/10"
                        />
                      )}
                    </div>
                  </div>
                )}

                {!searchLoading && wikiResults.length > 0 && (
                  <div className="space-y-3">
                    {wikiResults.map((item) => (
                      <div
                        key={item.pageid}
                        className="rounded-xl border border-slate-200/80 p-3.5 transition-colors hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/[0.04]"
                      >
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <Globe size={11} />
                          <span className="truncate">{item.url}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => openWikiReader(item)}
                          className="mt-1 text-left text-base font-medium text-[#1a0dab] hover:underline dark:text-[#8ab4f8]"
                        >
                          {item.title}
                        </button>
                        <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                          {item.snippet}...
                        </p>
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => openWikiReader(item)}
                            className="inline-flex items-center gap-1 rounded-full bg-[#1a73e8]/10 px-2.5 py-1 text-[11px] font-medium text-[#1a73e8] hover:bg-[#1a73e8]/20 dark:text-[#8ab4f8]"
                          >
                            <BookOpen size={11} /> Read here
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate(item.url)}
                            className="rounded-full border border-slate-300 px-2.5 py-1 text-[11px] text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/10"
                          >
                            Open embedded
                          </button>
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-full border border-slate-300 px-2.5 py-1 text-[11px] text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/10"
                          >
                            Full site <ExternalLink size={10} />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tip: Click <strong>Read here</strong> to view articles directly inside Chrome without leaving NEXUS OS. Some websites (Google, YouTube, TikTok) block embedded frames for browser security and open via <strong>Open on Google</strong> / <strong>Android Chrome</strong>.
                </p>
              </div>
            )}
          </div>
        )}

        {!showHistory && (nav.kind === 'youtube-home' || nav.kind === 'youtube-search') && (
          <div className="mx-auto flex max-w-xl flex-col items-center px-6 py-10 text-center">
            <PlayCircle size={44} className="text-[#dc2626]" />
            <h1 className="mt-2 text-2xl font-semibold">YouTube</h1>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              YouTube blocks its homepage from loading inside embedded frames for security. Paste any video link (<span className="font-mono">youtube.com/watch?v=...</span> or <span className="font-mono">youtu.be/...</span>) below to play right here, or launch full YouTube directly.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = ytInput.trim();
                if (!val) return;
                if (val.includes('youtu')) {
                  navigate(val);
                } else {
                  navigate(`https://www.youtube.com/results?search_query=${encodeURIComponent(val)}`);
                }
                setYtInput('');
              }}
              className="mt-5 flex w-full gap-2"
            >
              <input
                type="text"
                value={ytInput}
                onChange={(e) => setYtInput(e.target.value)}
                aria-label="Paste YouTube video link or search"
                placeholder="Paste a YouTube video link or search topic..."
                className="flex-1 rounded-full border border-slate-300 bg-slate-50 px-4 py-2 text-xs focus:border-[#dc2626] focus:outline-none dark:border-white/15 dark:bg-[#303134]"
              />
              <button
                type="submit"
                className="rounded-full bg-[#dc2626] px-4 py-2 text-xs font-medium text-white hover:bg-[#b91c1c]"
              >
                Open
              </button>
            </form>

            <div className="mt-6 flex flex-wrap justify-center gap-2.5">
              <a
                href={nav.kind === 'youtube-search' ? nav.url : 'https://www.youtube.com'}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => handleOpenExternal(nav.url).catch(() => {})}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#dc2626] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#b91c1c]"
              >
                <ExternalLink size={13} />
                {nav.kind === 'youtube-search' ? `Search "${nav.query}" on YouTube` : 'Open full youtube.com'}
              </a>
              <a
                href="https://music.youtube.com"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 px-4 py-2.5 text-xs font-medium hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
              >
                YouTube Music
              </a>
            </div>
          </div>
        )}

        {!showHistory && nav.kind === 'youtube-embed' && (
          <div className="flex h-full flex-col bg-black">
            <div className="flex items-center justify-between bg-[#17181b] px-3 py-1.5 text-[11px] text-slate-300">
              <span className="truncate">Playing YouTube embed ({nav.videoId})</span>
              <a
                href={nav.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex shrink-0 items-center gap-1 text-sky-400 hover:underline"
              >
                <ExternalLink size={11} /> Watch on youtube.com
              </a>
            </div>
            <iframe
              key={`${active.id}-${nav.videoId}-${reloadTick}`}
              src={nav.embedUrl}
              title="YouTube video player"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="min-h-0 w-full flex-1 border-0"
            />
          </div>
        )}

        {!showHistory && nav.kind === 'web' && (
          frameBlocked ? (
            <div className="mx-auto flex max-w-lg flex-col items-center px-6 py-12 text-center">
              <Lock size={32} className="mb-3 text-[#1a73e8]" />
              <h2 className="text-lg font-semibold">{nav.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                <span className="font-mono">{nav.title}</span> blocks embedded windows in all browsers (security header). Open the complete live site in a full tab or directly in Android Chrome on your tablet APK.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                <a
                  href={nav.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleOpenExternal(nav.url).catch(() => {})}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1a73e8] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#1765cc]"
                >
                  <ExternalLink size={13} /> Open full {nav.title}
                </a>
                <button
                  type="button"
                  onClick={() => navigate('chrome://newtab')}
                  className="rounded-full border border-slate-300 px-4 py-2.5 text-xs font-medium hover:bg-slate-100 dark:border-white/15 dark:hover:bg-white/10"
                >
                  Back to New Tab
                </button>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                <span>
                  If this page appears blank, its server blocks embedding — tap <strong>Open full site</strong> above.
                </span>
                <a
                  href={nav.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium underline"
                >
                  Open full site
                </a>
              </div>
              <iframe
                key={`${active.id}-${nav.url}-${reloadTick}`}
                src={nav.url}
                title={nav.title}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                className="min-h-0 w-full flex-1 border-0 bg-white"
              />
            </div>
          )
        )}
      </div>
    </div>
  );
}
