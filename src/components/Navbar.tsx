"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Cloud, GitCompare, Moon, SlidersHorizontal, Sun } from "lucide-react";
import { STUDENT_INFO } from "@/config/cloudwise.config";

const NAV_ITEMS = [
  { href: "/", label: "Advisor & Simulator", icon: SlidersHorizontal },
  { href: "/compare", label: "Compare Scenarios", icon: GitCompare },
  { href: "/how-we-decide", label: "How We Decide", icon: BookOpen },
];

export function Navbar() {
  const pathname = usePathname();
  const [renderedScheme, setRenderedScheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const resolveCurrent = () => {
      try {
        const stored = localStorage.getItem("color-scheme");
        if (stored === "light" || stored === "dark") {
          setRenderedScheme(stored);
          document.documentElement.setAttribute("data-theme", stored);
          return;
        }
      } catch {
        // Ignore storage restrictions
      }
      document.documentElement.removeAttribute("data-theme");
      setRenderedScheme(mq.matches ? "dark" : "light");
    };
    resolveCurrent();
    mq.addEventListener("change", resolveCurrent);
    window.addEventListener("storage", resolveCurrent);
    return () => {
      mq.removeEventListener("change", resolveCurrent);
      window.removeEventListener("storage", resolveCurrent);
    };
  }, []);

  function toggleTheme() {
    const systemDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const systemScheme = systemDark ? "dark" : "light";
    const targetScheme = renderedScheme === "dark" ? "light" : "dark";
    const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');

    try {
      if (targetScheme === systemScheme) {
        localStorage.removeItem("color-scheme");
        document.documentElement.removeAttribute("data-theme");
        if (meta) meta.setAttribute("content", "light dark");
      } else {
        localStorage.setItem("color-scheme", targetScheme);
        document.documentElement.setAttribute("data-theme", targetScheme);
        if (meta) meta.setAttribute("content", targetScheme);
      }
    } catch {
      document.documentElement.setAttribute("data-theme", targetScheme);
      if (meta) meta.setAttribute("content", targetScheme);
    }
    setRenderedScheme(targetScheme);
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="brand-link">
          <span className="brand-badge" aria-hidden="true">
            <Cloud size={19} />
          </span>
          <span>
            CloudWise
            <span className="brand-sub">ABES Cloud Advisor</span>
          </span>
        </Link>

        <nav aria-label="Primary">
          <ul className="nav-links">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/" || pathname.startsWith("/scenario/")
                  : pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="nav-link"
                    aria-current={isActive ? "page" : undefined}
                  >
                    <Icon size={16} aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="header-actions">
          <div className="student-pill tabular-nums">
            {STUDENT_INFO.fullName} · {STUDENT_INFO.rollNo} · {STUDENT_INFO.section}
          </div>
          <button
            type="button"
            className="theme-toggle-btn"
            onClick={toggleTheme}
            aria-label={
              renderedScheme === "dark"
                ? "Switch to light theme"
                : "Switch to dark theme"
            }
          >
            {renderedScheme === "dark" ? (
              <>
                <Sun size={15} aria-hidden="true" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon size={15} aria-hidden="true" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
