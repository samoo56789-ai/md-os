"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "대시보드" },
  { href: "/products", label: "원가표" },
  { href: "/promotions", label: "기획전" },
  { href: "/simulator", label: "행사 시뮬레이터" },
  { href: "/ads", label: "광고 증액 판단기" },
  { href: "/settings", label: "설정" },
];

export default function Nav() {
  const path = usePathname();
  if (path === "/login") return null;
  return (
    <nav className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1400px] items-center gap-1 px-4">
        <span className="mr-4 py-3 text-sm font-semibold tracking-tight">
          MD 판단 OS
        </span>
        {TABS.map((t) => {
          const on = t.href === "/" ? path === "/" : path.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`border-b-2 px-3 py-3 text-sm transition ${
                on
                  ? "border-slate-900 font-medium text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
