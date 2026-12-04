import { cn } from "@/lib/utils";
import { integralCF } from "@/styles/fonts";
import React from "react";
import Link from "next/link";

const Footer = () => {
  return (
    <footer className="mt-16 bg-[#F0F0F0] border-t border-black/10 px-4 py-10">
      <div className="max-w-frame mx-auto flex flex-col md:flex-row justify-between gap-8">
        <div className="max-w-sm">
          <h2
            className={cn([
              integralCF.className,
              "text-2xl lg:text-[28px] mb-3",
            ])}
          >
            HR PORTAL
          </h2>
          <p className="text-black/60 text-sm leading-relaxed">
            AI-powered recruitment &amp; candidate evaluation portal backed by
            Supabase, Google Drive CV archiving, and Gemini AI scoring.
          </p>
        </div>

        <div className="flex flex-wrap gap-10 text-sm">
          <div className="space-y-2">
            <div className="font-bold uppercase text-xs tracking-wider text-black">
              Portal
            </div>
            <ul className="space-y-1.5 text-black/65 text-xs">
              <li>
                <Link href="/" className="hover:text-black">
                  Open Positions
                </Link>
              </li>
              <li>
                <Link href="/apply" className="hover:text-black">
                  Apply &amp; Upload CV
                </Link>
              </li>
              <li>
                <Link href="/admin" className="hover:text-black">
                  Admin HR Dashboard
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-2">
            <div className="font-bold uppercase text-xs tracking-wider text-black">
              Account
            </div>
            <ul className="space-y-1.5 text-black/65 text-xs">
              <li>
                <Link href="/login" className="hover:text-black">
                  Sign In
                </Link>
              </li>
              <li>
                <Link href="/signup" className="hover:text-black">
                  Register
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="max-w-frame mx-auto mt-8 pt-6 border-t border-black/10 flex flex-col sm:flex-row justify-between items-center text-xs text-black/60 gap-2">
        <span>HR PORTAL © {new Date().getFullYear()} · AI HR Recruitment Portal</span>
        <span>Supabase · Google Drive · Gemini AI</span>
      </div>
    </footer>
  );
};

export default Footer;
