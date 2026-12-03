"use client";

// The last card of every row on Your houses (CLAUDE.md "Your houses – Nächster Schritt"): a House card's size and notch – in the notch the
// wordmark "simpulo." instead of a host –, no photo: the page tone a little darker, a symbol in a 56px circle in the middle, the title and a
// line at the bottom. The whole card is the link; hover 0.98 like the other cards, no border. Alone in an empty row, with its own words.
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cornerBelow, cornerRight } from "@/components/ui/CardTab";
import { NotchedCard } from "@/components/ui/NotchedCard";
import { cn } from "@/lib/utils";


export function NextStepCard({ href, icon: Icon, title, line, row, onClick }: { href: string; icon: LucideIcon; title: string; line: string; /** The row – data attribute and event source */ row: string; onClick?: () => void }) {
  return (
    <Link href={href} onClick={onClick} data-next-step={row} className="group block w-full transition-transform duration-150 ease-out hover:scale-[0.98] active:scale-[0.97] motion-reduce:transition-none motion-reduce:hover:scale-100">
      <NotchedCard
        className="aspect-4/5 w-full"
        clipClassName="rounded-(--card-radius) bg-(--next-step-bg)"
        tab={
          <div
            data-card-tab
            aria-hidden
            style={{ "--tab-bg": "var(--bg)" } as React.CSSProperties}
            className={cn("card-tab pointer-events-none absolute left-0 top-0 z-10 flex h-10 items-center rounded-br-[20px] bg-(--tab-bg) py-1.5 pl-4 pr-3.5", cornerRight, cornerBelow)}
          >
            {/* The wordmark (brand – the one place its words stay in code). */}
            <span className="text-nav font-bold tracking-tight text-ink">
              simpulo<span className="text-(--brand-action)">.</span>
            </span>
          </div>
        }
      >
        <div className="flex h-full flex-col p-5 pt-14">
          <span className="m-auto grid size-14 place-items-center rounded-full bg-(--surface) text-ink">
            <Icon aria-hidden className="size-6" strokeWidth={1.75} />
          </span>
          <span className="text-body font-semibold text-ink">{title}</span>
          <span className="mt-0.5 text-small text-muted">{line}</span>
        </div>
      </NotchedCard>
    </Link>
  );
}
