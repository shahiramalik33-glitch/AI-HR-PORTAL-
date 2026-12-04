import { cn } from "@/lib/utils";
import { integralCF } from "@/styles/fonts";
import Link from "next/link";
import React from "react";
import { NavMenu } from "../navbar.types";
import {
  NavigationMenu,
  NavigationMenuList,
} from "@/components/ui/navigation-menu";
import { MenuItem } from "./MenuItem";
import ResTopNavbar from "./ResTopNavbar";
import UserMenu from "./UserMenu";

const data: NavMenu = [
  {
    id: 1,
    type: "MenuItem",
    label: "Open Roles",
    url: "/#open-roles",
    children: [],
  },
  {
    id: 2,
    type: "MenuItem",
    label: "Apply Now",
    url: "/apply",
    children: [],
  },
  {
    id: 3,
    type: "MenuItem",
    label: "Admin HR Portal",
    url: "/admin",
    children: [],
  },
];

const TopNavbar = () => {
  return (
    <nav className="sticky top-0 bg-white z-20 border-b border-black/5">
      <div className="flex relative max-w-frame mx-auto items-center justify-between py-4 md:py-5 px-4 xl:px-0">
        <div className="flex items-center">
          <div className="block md:hidden mr-4">
            <ResTopNavbar data={data} />
          </div>
          <Link
            href="/"
            className={cn([
              integralCF.className,
              "text-2xl lg:text-[30px] mb-1 mr-3 lg:mr-10",
            ])}
          >
            HR PORTAL
          </Link>

          <NavigationMenu className="hidden md:flex">
            <NavigationMenuList>
              {data.map((item) => (
                <React.Fragment key={item.id}>
                  {item.type === "MenuItem" && (
                    <MenuItem label={item.label} url={item.url} />
                  )}
                </React.Fragment>
              ))}
            </NavigationMenuList>
          </NavigationMenu>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/apply"
            className="hidden sm:inline-flex items-center px-4 py-2 rounded-full bg-black text-white text-xs font-semibold hover:bg-neutral-800 transition-colors"
          >
            Submit CV
          </Link>
          <UserMenu />
        </div>
      </div>
    </nav>
  );
};

export default TopNavbar;
