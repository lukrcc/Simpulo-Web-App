"use client";

// Admin › Marketing › Explore-System (CLAUDE.md "Marketing › Explore-System"): read only – the plan from the curated feed to the algorithm
// (lib/data/exploreSystem.ts), eight cards in the admin's calm card style (neutral surfaces, no frames, no lines). A link to the live
// configuration, Admin › Explore-Kuration.
import Link from "next/link";
import { EXPLORE_SYSTEM } from "@/lib/data/exploreSystem";

const CARD = "adm-tile flex min-w-0 flex-col gap-3 rounded-2xl p-5";

export function MarketingExploreSystem() {
  return (
    <div data-explore-system className="flex flex-col gap-(--adm-inner)">
      <p className="text-small text-muted">
        Planungsgrundlage: Explore Schritt für Schritt vom kuratierten Feed zum Algorithmus.{" "}
        <Link href="/admin/explore" className="text-ink underline-offset-4 hover:underline">
          Zur Explore-Kuration →
        </Link>
      </p>
      <div className="grid gap-(--adm-grid-gap) md:grid-cols-2 split:grid-cols-4">
        {EXPLORE_SYSTEM.map((card) => {
          const List = card.numbered ? "ol" : "ul";
          return (
            <section key={card.id} aria-labelledby={`es-${card.id}`} className={CARD}>
              <div>
                {card.kicker && <p className="text-small text-muted">{card.kicker}</p>}
                <h2 id={`es-${card.id}`} className="adm-page-title text-body-lg font-semibold">
                  {card.title}
                </h2>
              </div>
              {card.points && (
                <List className={card.numbered ? "flex list-decimal flex-col gap-1.5 pl-5 text-body text-ink" : "flex list-disc flex-col gap-1.5 pl-5 text-body text-ink"}>
                  {card.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </List>
              )}
              {card.groups && (
                <dl className="flex flex-col gap-2">
                  {card.groups.map((g) => (
                    <div key={g.label} className="flex flex-col gap-0.5">
                      <dt className="text-small text-muted">{g.label}</dt>
                      <dd className="text-body text-ink">{g.text}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {card.figures && (
                <dl className="grid grid-cols-2 gap-3">
                  {card.figures.map((f) => (
                    <div key={f.label} className="flex flex-col gap-0.5">
                      <dt className="text-small text-muted">{f.label}</dt>
                      <dd className="text-h3 tabular-nums text-ink">{f.value}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {card.note && <p className="text-small text-muted">{card.note}</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
