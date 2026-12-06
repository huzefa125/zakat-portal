export function SectionHeading({
  title,
  intro,
}: {
  title: string;
  intro?: string;
}) {
  return (
    <div className="mx-auto mb-10 max-w-xl text-center">
      <h2 className="text-4xl font-bold">{title}</h2>
      {intro && <p className="mt-4 text-black/55">{intro}</p>}
    </div>
  );
}
