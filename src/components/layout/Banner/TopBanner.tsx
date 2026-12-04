import Link from "next/link";
import React from "react";

const TopBanner = () => {
  return (
    <div className="bg-black text-white text-center py-2 px-2 sm:px-4 xl:px-0">
      <div className="relative max-w-frame mx-auto">
        <p className="text-xs sm:text-sm">
          We&apos;re hiring! Submit your CV for instant{" "}
          <span className="font-semibold text-yellow-300">Gemini AI</span>{" "}
          screening.{" "}
          <Link href="/apply" className="underline font-medium">
            Apply Now
          </Link>
        </p>
      </div>
    </div>
  );
};

export default TopBanner;
