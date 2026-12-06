/** Faint organic shape behind page headings. */
export function Backdrop() {
  return (
    <svg
      viewBox="0 0 400 480"
      aria-hidden="true"
      className="fill-brand-50 pointer-events-none absolute start-0 top-0 -z-10 h-full max-h-[34rem] w-auto rtl:-scale-x-100"
    >
      <path d="M0 0h196c22 30-8 52 14 76s74 6 96 40-30 54-6 86 86 22 92 62-62 44-76 76 18 62-14 86-70-2-98 18-6 40-46 36-30-44-66-52-54 22-92 4z" />
    </svg>
  );
}
