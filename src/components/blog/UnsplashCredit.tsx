interface UnsplashCreditProps {
  photographer: string;
  photographerUrl: string;
  compact?: boolean;
}

function getSafeExternalUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      parsed.searchParams.set('utm_source', 'nizamy');
      parsed.searchParams.set('utm_medium', 'referral');
      return parsed.toString();
    }
  } catch {
    // Fall back to Unsplash root if URL is malformed or uses an unsafe scheme.
  }
  return 'https://unsplash.com?utm_source=nizamy&utm_medium=referral';
}

export default function UnsplashCredit({ photographer, photographerUrl, compact = false }: UnsplashCreditProps) {
  const safePhotographerUrl = getSafeExternalUrl(photographerUrl);

  if (compact) {
    return (
      <span className="text-[11px] text-white/90 bg-slate-900/75 px-2 py-0.5 rounded">
        Foto:{' '}
        <a
          href={safePhotographerUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-white transition-colors"
          onClick={(e) => e.stopPropagation()}
        >
          {photographer}
        </a>
        {' / '}
        <a
          href="https://unsplash.com?utm_source=nizamy&utm_medium=referral"
          target="_blank"
          rel="noopener noreferrer"
          className="underline hover:text-white transition-colors"
          onClick={(e) => e.stopPropagation()}
        >
          Unsplash
        </a>
      </span>
    );
  }

  return (
    <p className="text-xs text-slate-600 dark:text-slate-400 mt-3 break-words">
      Foto oleh{' '}
      <a
        href={safePhotographerUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300 transition-colors underline underline-offset-2"
      >
        {photographer}
      </a>
      {' di '}
      <a
        href="https://unsplash.com?utm_source=nizamy&utm_medium=referral"
        target="_blank"
        rel="noopener noreferrer"
        className="text-teal-700 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300 transition-colors underline underline-offset-2"
      >
        Unsplash
      </a>
    </p>
  );
}
