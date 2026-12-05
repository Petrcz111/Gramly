import { Link } from 'react-router';
import { useLanguage, type Lang } from '@/i18n';
import { cn } from '@/lib/utils';

const LANGS: Lang[] = ['cs', 'en'];

export function Header() {
  const { lang, setLang, t } = useLanguage();

  return (
    <header className="sticky top-0 z-40 bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between px-4 sm:px-6">
        <Link
          to="/"
          className="-ml-2 inline-flex min-h-11 items-center rounded-[var(--radius-control)] px-2 text-2xl font-semibold tracking-tight text-accent"
        >
          {t('app.logo')}
        </Link>

        <div role="group" aria-label={t('app.language')} className="flex rounded-[var(--radius-control)] bg-subtle p-1">
          {LANGS.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              aria-pressed={lang === code}
              className={cn(
                'min-h-9 min-w-11 cursor-pointer rounded-lg px-2 text-xs font-semibold uppercase transition-colors duration-150',
                lang === code ? 'bg-card text-foreground shadow-card' : 'text-muted hover:text-foreground',
              )}
            >
              {code}
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}
