import type { ReactNode } from "react";
import { txUrl } from "./lib/chain";

export const Card = ({ title, aside, children, tone }: { title?: ReactNode; aside?: ReactNode; children: ReactNode; tone?: "warn" }) => (
  <section className={`card${tone === "warn" ? " card-warn" : ""}`}>
    {(title || aside) && (
      <header className="card-head">
        {title && <h2>{title}</h2>}
        {aside}
      </header>
    )}
    {children}
  </section>
);

export const Row = ({ label, value, hint }: { label: ReactNode; value: ReactNode; hint?: ReactNode }) => (
  <div className="row">
    <div className="row-label">
      {label}
      {hint && <small>{hint}</small>}
    </div>
    <div className="row-value">{value}</div>
  </div>
);

export const Btn = ({
  children, onClick, disabled, kind = "primary", busy, title,
}: {
  children: ReactNode; onClick?: () => void; disabled?: boolean; kind?: "primary" | "ghost" | "warn"; busy?: boolean; title?: string;
}) => (
  <button className={`btn btn-${kind}`} onClick={onClick} disabled={disabled || busy} title={title}>
    {busy ? <span className="spin" /> : children}
  </button>
);

export const Note = ({ children, tone }: { children: ReactNode; tone?: "warn" | "ok" | "info" }) => (
  <p className={`note${tone ? ` note-${tone}` : ""}`}>{children}</p>
);

export const Mono = ({ children }: { children: ReactNode }) => <span className="mono">{children}</span>;

export const Pill = ({ children, tone }: { children: ReactNode; tone?: "ok" | "warn" | "muted" }) => (
  <span className={`pill${tone ? ` pill-${tone}` : ""}`}>{children}</span>
);

export const Link = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer">{children}</a>
);

/** Every successful write ends here: the hash, on the Giwa Sepolia explorer. */
export const TxLink = ({ hash }: { hash: `0x${string}` }) => (
  <Link href={txUrl(hash)}>View transaction ↗</Link>
);
