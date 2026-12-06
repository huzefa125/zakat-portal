import Image from "next/image";

export function Logo({ className = "size-9" }: { className?: string }) {
  return (
    <Image
      src="/images/logo.png"
      alt=""
      width={256}
      height={256}
      sizes="80px"
      className={className}
    />
  );
}
