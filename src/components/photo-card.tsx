import Image from "next/image";
import { Link } from "@/i18n/navigation";

export function PhotoCard({
  href,
  image,
  title,
  text,
  action,
}: {
  href: string;
  image: string;
  title: string;
  text: string;
  action: string;
}) {
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-3xl rounded-ss-none bg-white text-center shadow-[0_10px_40px_-20px_rgb(0_0_0/0.18)]">
      <div className="relative aspect-[2/1.15] overflow-hidden rounded-se-[2rem] rounded-es-[2rem]">
        <Image
          src={image}
          alt=""
          fill
          sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-1 flex-col items-center gap-3 px-6 py-7">
        <h3 className="text-xl font-bold">{title}</h3>
        <p className="line-clamp-3 flex-1 text-black/55">{text}</p>
        <Link href={href} className="btn-primary mt-2 text-xs">
          {action}
        </Link>
      </div>
    </article>
  );
}
