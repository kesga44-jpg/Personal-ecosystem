import { Component, useEffect, useState, type ButtonHTMLAttributes, type ReactNode, type PropsWithChildren } from 'react';
import { NavLink } from 'react-router-dom';

export interface NavigationItem {
  to: string;
  label: string;
  icon: string;
  /** Pad in een andere module van dezelfde app: gewone link met volledige paginanavigatie in plaats van routerlink. */
  href?: string;
}

/** Link naar een andere module van Personal Ecosystem (volledige paginanavigatie, ADR 0020). */
export interface ModuleLink {
  href: string;
  label: string;
  icon: string;
  active: boolean;
  /** Optionele teller naast de link, bijv. het aantal herinneringen. */
  badge?: number;
  /** Voorleestekst voor de teller, bijv. "3 herinneringen". */
  badgeLabel?: string;
}

export function AppFrame({
  appName,
  appMark,
  navigation,
  moduleLinks = [],
  statusSlot,
  children
}: PropsWithChildren<{
  appName: string;
  appMark: string;
  navigation: NavigationItem[];
  moduleLinks?: ModuleLink[];
  /** Slotbalk onderaan de zijbalk, bv. kluis- of syncstatus (fase 6). */
  statusSlot?: ReactNode;
}>) {
  return (
    <div className="app-frame">
      <a className="skip-link" href="#main-content" onClick={(event) => { event.preventDefault(); document.getElementById('main-content')?.focus(); }}>Direct naar inhoud</a>
      <aside className="sidebar">
        <a className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">{appMark}</span>
          <span>{appName}</span>
        </a>
        {moduleLinks.length > 0 && <ModuleSwitcher links={moduleLinks} />}
        <nav className="side-nav" aria-label={`${appName} navigatie`}>
          {navigation.map((item) =>
            item.href ? (
              <a key={item.to} href={item.href} className="nav-link">
                <span aria-hidden="true">{item.icon}</span>
                {item.label}
              </a>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                <span aria-hidden="true">{item.icon}</span>
                {item.label}
              </NavLink>
            )
          )}
        </nav>
        <div className="sidebar-foot">{statusSlot ?? 'Persoonlijk. Lokaal. Van jou.'}</div>
      </aside>
      <main className="main-content" id="main-content" tabIndex={-1}>
        <header className="mobile-header">
          <a className="mobile-home-link" href="/" aria-label="Naar Personal Ecosystem dashboard"><span className="brand-mark" aria-hidden="true">{appMark}</span></a>
          <strong>{appName}</strong>
        </header>
        {moduleLinks.length > 0 && <ModuleSwitcher links={moduleLinks} compact />}
        {children}
      </main>
      <nav className="mobile-nav" aria-label="Hoofdnavigatie">
        {navigation.map((item) =>
          item.href ? (
            <a key={item.to} href={item.href} className="mobile-nav-link">
              <span aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </a>
          ) : (
            <NavLink key={item.to} to={item.to} end={item.to === '/'} className="mobile-nav-link">
              <span aria-hidden="true">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          )
        )}
      </nav>
    </div>
  );
}

/** Ontwerpnaam uit docs/PROJECT_DESIGN.md § 3: de applicatieschil van elke zelfstandige app. */
export const AppShell = AppFrame;

function ModuleSwitcher({ links, compact = false }: { links: ModuleLink[]; compact?: boolean }) {
  return (
    <nav className={`module-switcher${compact ? ' module-switcher-compact' : ''}`} aria-label="Modules">
      {links.map((link) => (
        <a
          key={link.href}
          href={link.href}
          className={`module-link${link.active ? ' active' : ''}`}
          aria-current={link.active ? 'page' : undefined}
          aria-label={link.badge ? `${link.label}, ${link.badgeLabel ?? link.badge}` : undefined}
        >
          <span aria-hidden="true">{link.icon}</span>
          {link.label}
          {link.badge ? <span className="module-badge" aria-hidden="true">{link.badge}</span> : null}
        </a>
      ))}
    </nav>
  );
}

/** Melding in de oude losse apps dat de app is verhuisd (ADR 0020 § 5). */
export function MovedNotice({ appName, targetUrl, settingsHref = '/instellingen' }: { appName: string; targetUrl: string; settingsHref?: string }) {
  return (
    <div className="moved-notice" role="status">
      <strong>{appName} is verhuisd naar Personal Ecosystem.</strong>
      <span>
        Exporteer je gegevens via <a href={settingsHref}>Instellingen</a> en importeer ze daar.{' '}
        <a href={targetUrl} rel="noopener noreferrer">Open Personal Ecosystem →</a>
      </span>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Button({
  variant = 'primary',
  children,
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' }) {
  return (
    <button className={`button button-${variant} ${className}`.trim()} {...props}>
      {children}
    </button>
  );
}

export function Card({
  title,
  action,
  children,
  className = ''
}: PropsWithChildren<{ title?: string; action?: ReactNode; className?: string }>) {
  return (
    <section className={`card ${className}`.trim()}>
      {(title || action) && (
        <div className="card-heading">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function EmptyState({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <div className="empty-state">
      <span className="empty-icon" aria-hidden="true">✦</span>
      <strong>{title}</strong>
      <p>{children}</p>
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="error-banner" role="alert">
      <strong>Er ging iets mis</strong>
      <span>{message}</span>
    </div>
  );
}

export interface DataColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  /** Waarde om op te sorteren; zonder deze waarde is de kolom niet sorteerbaar. */
  sortValue?: (row: T) => string | number;
}

/** Sorteerbare tabel; op smalle schermen toont de CSS elke rij als kaart met de kolomkop als label. */
export function DataTable<T>({ caption, columns, rows, rowKey, empty = 'Nog geen gegevens.' }: {
  caption: string;
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: string;
}) {
  const [sort, setSort] = useState<{ key: string; direction: 'ascending' | 'descending' } | null>(null);
  const column = columns.find((candidate) => candidate.key === sort?.key);
  const sorted = column?.sortValue && sort
    ? [...rows].sort((a, b) => {
        const left = column.sortValue!(a);
        const right = column.sortValue!(b);
        const order = typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right), 'nl');
        return sort.direction === 'ascending' ? order : -order;
      })
    : rows;
  if (rows.length === 0) return <EmptyState title={caption}>{empty}</EmptyState>;
  return (
    <table className="data-table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          {columns.map((item) => (
            <th key={item.key} scope="col" aria-sort={sort?.key === item.key ? sort.direction : undefined}>
              {item.sortValue ? (
                <button type="button" className="data-table-sort" title={`Sorteren op ${item.header}`} onClick={() => setSort({ key: item.key, direction: sort?.key === item.key && sort.direction === 'ascending' ? 'descending' : 'ascending' })}>
                  {item.header}
                </button>
              ) : item.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {sorted.map((row) => (
          <tr key={rowKey(row)}>
            {columns.map((item) => <td key={item.key} data-label={item.header}>{item.render(row)}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Niet-blokkerende melding die na 5 seconden verdwijnt (docs/PROJECT_DESIGN.md § 3). */
export function Toast({ message, onDismiss, durationMs = 5000 }: { message: string; onDismiss: () => void; durationMs?: number }) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timer);
  }, [message, durationMs, onDismiss]);
  return (
    <div className="toast" role="status" aria-live="polite">
      <span>{message}</span>
      <button type="button" className="toast-close" aria-label="Melding sluiten" onClick={onDismiss}>×</button>
    </div>
  );
}

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Krijgt de fout zodat de app die kan vastleggen (bv. in het lokale logboek). */
  onError?: (error: Error) => void;
}

/** Vangt renderfouten in een app op, zodat één kapotte module niet het hele scherm leegmaakt. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch(error: Error) {
    this.props.onError?.(error);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="error-boundary">
        <ErrorBanner message="Dit onderdeel kon niet worden getoond. Je gegevens op dit apparaat zijn niet gewijzigd." />
        <Button type="button" onClick={() => this.setState({ failed: false })}>Opnieuw proberen</Button>
      </main>
    );
  }
}

export function LoadingState({ label = 'Gegevens laden…' }: { label?: string }) {
  return <p className="loading-state" role="status">{label}</p>;
}

export function StatusPill({ children, tone = 'neutral' }: PropsWithChildren<{ tone?: 'neutral' | 'good' | 'warning' }>) {
  return <span className={`status-pill status-${tone}`}>{children}</span>;
}

export function Field({
  label,
  children,
  hint
}: PropsWithChildren<{ label: string; hint?: string }>) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function ConfirmAction({
  label,
  confirmMessage,
  onConfirm,
  children
}: {
  label: string;
  confirmMessage: string;
  onConfirm: () => void;
  children: ReactNode;
}) {
  return (
    <button
      className="text-button"
      type="button"
      aria-label={label}
      onClick={() => {
        if (window.confirm(confirmMessage)) onConfirm();
      }}
    >
      {children}
    </button>
  );
}

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let deferredInstallPrompt: InstallPromptEvent | null = null;
const installPromptSubscribers = new Set<(event: InstallPromptEvent | null) => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event as InstallPromptEvent;
    for (const subscriber of installPromptSubscribers) subscriber(deferredInstallPrompt);
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    for (const subscriber of installPromptSubscribers) subscriber(null);
  });
}

export function PwaInstallButton() {
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(deferredInstallPrompt);
  const [message, setMessage] = useState('');

  useEffect(() => {
    installPromptSubscribers.add(setPrompt);
    return () => {
      installPromptSubscribers.delete(setPrompt);
    };
  }, []);

  async function install() {
    if (!prompt) return;
    setMessage('');
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'dismissed') setMessage('Installatie niet gestart. Je kunt later opnieuw proberen via het browsermenu.');
    } catch (cause) {
      setMessage(cause instanceof Error ? `Installatie is niet gelukt: ${cause.message}` : 'Installatie is niet gelukt.');
    } finally {
      deferredInstallPrompt = null;
      setPrompt(null);
    }
  }

  return (
    <div className="pwa-install">
      {prompt ? (
        <Button variant="secondary" onClick={() => void install()}>Installeer deze app</Button>
      ) : (
        <p className="item-subtitle">Installeren kan via het browsermenu. iOS/iPadOS: Safari → Deel → Zet op beginscherm.</p>
      )}
      {message && <p className="item-subtitle" role="status">{message}</p>}
    </div>
  );
}

export * from './charts';
