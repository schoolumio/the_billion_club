import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { Coin, Gem } from "@/components/ui/Decor";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main id="main" className="grid min-h-dvh lg:grid-cols-2">
        <aside className="waves relative hidden overflow-hidden p-12 text-navy-950 lg:flex lg:flex-col lg:justify-between">
          <Link href="/" className="relative"><Logo tone="dark" /></Link>
          <div className="pointer-events-none absolute inset-0" aria-hidden>
            <Coin tone="navy" size={190} className="right-[10%] top-[14%] animate-float" />
            <Coin tone="gold" size={130} label="100" className="right-[40%] top-[24%] animate-float [animation-delay:1.2s]" />
            <Gem size={56} style={{ right: "56%", top: "13%", transform: "rotate(-10deg)" }} />
          </div>
          <div className="relative">
            <p className="font-display text-5xl leading-[0.98]">Together, we build<br /><span className="gold-text">billionaires.</span></p>
            <p className="mt-4 max-w-md font-medium text-navy-600">Your invite link, your referrals, your updates and your opportunities — all in one safe place.</p>
          </div>
          <p className="relative text-xs font-medium text-navy-500">We haven&apos;t launched yet. No real money is taken.</p>
        </aside>
        <div className="flex items-center justify-center bg-white px-4 py-12 sm:px-8">
          <div className="w-full max-w-md">
            <Link href="/" className="mb-10 inline-block lg:hidden"><Logo /></Link>
            {children}
          </div>
        </div>
      </main>
    </>
  );
}
