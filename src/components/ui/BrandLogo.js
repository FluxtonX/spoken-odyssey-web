/**
 * Spoken Odyssey brand lockup: the gradient sound-wave mark plus an HTML
 * wordmark, so the logo stays crisp and works on both light and dark surfaces.
 *
 * tone: "dark" (navy text, for light backgrounds) | "light" (white text)
 * size: "sm" | "md" | "lg"
 * showWordmark: set false for the mark only (collapsed sidebars, avatars).
 */
export default function BrandLogo({ tone = "dark", size = "md", showWordmark = true, className = "" }) {
  const sizes = {
    sm: { mark: "h-7 w-7", top: "text-[7.5px] tracking-[0.5em]", bottom: "text-[14px]" },
    md: { mark: "h-9 w-9", top: "text-[8.5px] tracking-[0.52em]", bottom: "text-[16.5px]" },
    lg: { mark: "h-11 w-11", top: "text-[10px] tracking-[0.5em]", bottom: "text-[19px]" },
  }[size];

  const textColor = tone === "light" ? "text-white" : "text-ink-900";
  const subColor = tone === "light" ? "text-white/60" : "text-ink-500";

  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <img src="/brand/odyssey-mark.png" alt={showWordmark ? "" : "Spoken Odyssey"} aria-hidden={showWordmark ? "true" : undefined} className={`${sizes.mark} shrink-0 object-contain`} />
      {showWordmark && (
        <span className="flex flex-col leading-none">
          <span className={`${sizes.top} font-semibold uppercase ${subColor}`}>Spoken</span>
          <span className={`${sizes.bottom} mt-[3px] font-semibold uppercase tracking-[0.06em] ${textColor}`}>Odyssey</span>
        </span>
      )}
    </span>
  );
}
