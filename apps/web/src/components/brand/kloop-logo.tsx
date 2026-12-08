import * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Símbolo compacto KLOOP: pista de atletismo dupla em laço infinito ("OO").
 * Lê `var(--brand-primary)` e `var(--brand-accent)` diretamente do tema ativo.
 */
export function KloopMark({
  className,
  size = 24,
  animated = false,
}: {
  className?: string;
  size?: number;
  animated?: boolean;
}) {
  const uid = React.useId().replace(/:/g, '');
  const gradId = `kloop-track-${uid}`;
  const width = Math.round(size * 1.95);

  return (
    <svg
      width={width}
      height={size}
      viewBox="4.5 3.5 67 33"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <defs>
        <linearGradient id={gradId} x1="5" y1="6" x2="71" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--brand-primary)" />
          <stop offset="100%" stopColor="var(--brand-accent)" />
        </linearGradient>
      </defs>
      {/* Raia externa */}
      <path
        d="M21 5.5H55C63.008 5.5 69.5 11.992 69.5 20C69.5 28.008 63.008 34.5 55 34.5H21C12.992 34.5 6.5 28.008 6.5 20C6.5 11.992 12.992 5.5 21 5.5Z"
        stroke={`url(#${gradId})`}
        strokeWidth="3.2"
        strokeLinecap="round"
        className={animated ? 'kloop-track-animate' : undefined}
      />
      {/* Raia central em laço infinito (OO) */}
      <path
        d="M21 10.5C15.753 10.5 11.5 14.753 11.5 20C11.5 25.247 15.753 29.5 21 29.5H27.5C31 29.5 33.4 27.2 35.4 23.6L40.6 16.4C42.6 12.8 45 10.5 48.5 10.5H55C60.247 10.5 64.5 14.753 64.5 20C64.5 25.247 60.247 29.5 55 29.5H48.5"
        stroke="var(--brand-primary)"
        strokeWidth="2.6"
        strokeLinecap="round"
        className={animated ? 'kloop-track-animate' : undefined}
      />
      {/* Raia interna de destaque */}
      <path
        d="M27.5 10.5H21C15.753 10.5 11.5 14.753 11.5 20M48.5 29.5H55C60.247 29.5 64.5 25.247 64.5 20M31.5 26.8L44.5 13.2"
        stroke="var(--brand-accent)"
        strokeWidth="2.2"
        strokeLinecap="round"
        className={animated ? 'kloop-track-animate' : undefined}
      />
    </svg>
  );
}

/**
 * Logotipo completo KLOOP: "KL" + pista dupla ("OO") + "P".
 * Kerning ajustado para leitura contínua como uma única palavra coesa.
 */
export function KloopLogo({
  className,
  size = 'md',
}: {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const styles = {
    sm: { text: 'text-[17px]', mark: 16 },
    md: { text: 'text-[21px]', mark: 20 },
    lg: { text: 'text-3xl', mark: 28 },
  }[size];

  return (
    <span
      aria-label="KLOOP"
      className={cn(
        'inline-flex items-center font-display font-bold leading-none tracking-[-0.04em] text-foreground select-none',
        styles.text,
        className,
      )}
    >
      <span>KL</span>
      <KloopMark size={styles.mark} className="mx-[1px] translate-y-[0.5px]" />
      <span>P</span>
    </span>
  );
}
