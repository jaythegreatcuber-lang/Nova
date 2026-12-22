export type ParsedNavigation =
  | { kind: 'newtab'; url: 'chrome://newtab'; title: 'New Tab' }
  | { kind: 'youtube-home'; url: 'https://www.youtube.com'; title: 'YouTube' }
  | { kind: 'youtube-embed'; url: string; embedUrl: string; videoId: string; title: 'YouTube Video' }
  | { kind: 'youtube-search'; url: string; query: string; title: string }
  | { kind: 'search'; url: string; query: string; title: string }
  | { kind: 'web'; url: string; title: string };

const KNOWN_SITES: Record<string, string> = {
  youtube: 'https://www.youtube.com',
  yt: 'https://www.youtube.com',
  google: 'https://www.google.com',
  github: 'https://github.com',
  reddit: 'https://www.reddit.com',
  tiktok: 'https://www.tiktok.com',
  instagram: 'https://www.instagram.com',
  facebook: 'https://www.facebook.com',
  x: 'https://x.com',
  twitter: 'https://x.com',
  wikipedia: 'https://en.wikipedia.org/wiki/Main_Page',
};

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.replace(/^www\.|^m\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{6,15}$/.test(id) ? id : null;
    }
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{6,15}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        return /^[a-zA-Z0-9_-]{6,15}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function isYouTubeHomeOrFeed(url: string): boolean {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\.|^m\./, '').toLowerCase();
    if (host !== 'youtube.com') return false;
    return !extractYouTubeVideoId(url);
  } catch {
    return false;
  }
}

export function parseBrowserInput(raw: string): ParsedNavigation {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'chrome://newtab') {
    return { kind: 'newtab', url: 'chrome://newtab', title: 'New Tab' };
  }

  const lower = trimmed.toLowerCase();
  if (KNOWN_SITES[lower]) {
    const url = KNOWN_SITES[lower];
    if (url === 'https://www.youtube.com') {
      return { kind: 'youtube-home', url, title: 'YouTube' };
    }
    return { kind: 'web', url, title: url.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] };
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    if (candidate.includes('.') && !candidate.includes(' ')) {
      candidate = `https://${candidate}`;
    } else {
      return {
        kind: 'search',
        url: `https://www.google.com/search?q=${encodeURIComponent(candidate)}`,
        query: candidate,
        title: `Search: ${candidate}`,
      };
    }
  }

  // Only allow safe http/https protocols
  if (!/^https?:\/\//i.test(candidate)) {
    return { kind: 'newtab', url: 'chrome://newtab', title: 'New Tab' };
  }

  const ytId = extractYouTubeVideoId(candidate);
  if (ytId) {
    return {
      kind: 'youtube-embed',
      url: `https://www.youtube.com/watch?v=${ytId}`,
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=0&rel=0`,
      videoId: ytId,
      title: 'YouTube Video',
    };
  }

  if (isYouTubeHomeOrFeed(candidate)) {
    try {
      const u = new URL(candidate);
      const sq = u.searchParams.get('search_query');
      if (sq) {
        return {
          kind: 'youtube-search',
          url: candidate,
          query: sq,
          title: `YouTube: ${sq}`,
        };
      }
    } catch {
      // fall through
    }
    return { kind: 'youtube-home', url: 'https://www.youtube.com', title: 'YouTube' };
  }

  const label = candidate.replace(/^https?:\/\/(www\.)?/, '').split('/')[0] || candidate;
  return { kind: 'web', url: candidate, title: label };
}

export function isLikelyFrameBlocked(url: string): boolean {
  try {
    const host = new URL(url).hostname.replace(/^www\.|^m\./, '').toLowerCase();
    return [
      'youtube.com',
      'youtu.be',
      'google.com',
      'github.com',
      'instagram.com',
      'facebook.com',
      'tiktok.com',
      'x.com',
      'twitter.com',
      'reddit.com',
      'netflix.com',
      'spotify.com',
      'discord.com',
    ].some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
  } catch {
    return false;
  }
}
