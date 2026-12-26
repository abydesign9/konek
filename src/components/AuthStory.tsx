import Image from "next/image";
import Link from "next/link";

export function AuthStory() {
  return <aside className="relative hidden min-h-screen flex-col justify-between overflow-hidden bg-indigo p-10 text-white md:flex lg:p-16">
    <Image src="/landing/raviion_family_day.jpg" fill priority sizes="53vw" className="object-cover" alt=""/>
    <div className="absolute inset-0 bg-gradient-to-t from-[#110e35] via-transparent to-[#110e35]/50"/>
    <Link className="relative flex w-fit items-center gap-2 font-heading text-2xl font-bold tracking-tight" href="/">
      <Image src="/brand/raviion-v7.svg" width={36} height={36} alt="" className="rounded-xl bg-white p-1"/>raviion
    </Link>
    <div className="relative max-w-lg">
      <p className="font-heading text-4xl font-bold leading-tight tracking-tight lg:text-6xl">Stay close, wherever life takes you.</p>
      <p className="mt-5 max-w-sm text-lg leading-7 text-white/90">Manage everyday bills, find travel data and keep your receipts together.</p>
    </div>
  </aside>;
}
