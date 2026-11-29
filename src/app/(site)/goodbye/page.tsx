import type { Metadata } from "next";
import { HeartHandshake } from "lucide-react";
import { LinkButton } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Your account has been deleted", robots: { index: false } };

export default function Goodbye() {
  return (
    <section className="bg-white pb-24 pt-36 sm:pt-44">
      <div className="container-x max-w-2xl text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-50 text-gold-700"><HeartHandshake className="h-7 w-7" aria-hidden /></span>
        <h1 className="mt-6 text-4xl font-medium text-navy-950">Your account has been deleted</h1>
        <p className="mt-4 text-lg leading-relaxed text-navy-600">Your personal details have been erased and you&apos;ve been signed out. Records the law requires us to keep, such as payment and security logs, are retained without your name.</p>
        <p className="mt-3 text-navy-600">Thank you for being part of the founding community. You&apos;re welcome back any time.</p>
        <div className="mt-8 flex justify-center gap-3"><LinkButton href="/" variant="navy">Back to home</LinkButton><LinkButton href="/join" variant="outline">Join again</LinkButton></div>
      </div>
    </section>
  );
}
