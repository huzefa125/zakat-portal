const art = {
  // A smiling blob.
  s1: (
    <>
      <path
        d="M58 18c22-6 44 8 46 32s-12 46-36 48-44-12-46-36 14-38 36-44z"
        className="fill-cream"
      />
      <path d="M48 52v8M74 50v8M42 72c10 14 34 14 44 0" />
      <path
        d="M22 96c6-10 18-12 26-6l-6 16c-8 2-18-2-20-10z"
        className="fill-ink"
      />
    </>
  ),
  // A heart over a blob.
  s2: (
    <>
      <path
        d="M30 26c18-10 40-2 50 0s30-6 36 14-6 50-34 54-50-6-56-26 0-34 4-42z"
        className="fill-cream"
      />
      <path d="M64 92S38 76 34 60c-3-12 4-22 15-22 7 0 12 4 15 10 3-6 8-10 15-10 11 0 18 10 15 22-4 16-30 32-30 32z" />
      <path
        d="M14 70c8-8 22-6 26 4l-10 14c-10 0-18-8-16-18z"
        className="fill-ink"
      />
    </>
  ),
  // Rays from an open hand.
  s3: (
    <>
      <path
        d="M34 46c16-14 50-14 64 2s8 44-14 52-50 2-58-14 0-32 8-40z"
        className="fill-cream"
      />
      <path d="M64 20v16M40 28l8 12M88 28l-8 12M24 48l14 6M104 48l-14 6M38 74c8-14 44-14 52 0" />
      <path
        d="M86 80c8-6 20-2 22 8l-12 12c-8-2-12-12-10-20z"
        className="fill-ink"
      />
    </>
  ),
};

export function StepArt({ name }: { name: keyof typeof art }) {
  return (
    <svg
      viewBox="0 0 128 112"
      aria-hidden="true"
      className="stroke-ink mx-auto h-28 w-auto fill-none"
      strokeWidth="5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {art[name]}
    </svg>
  );
}
