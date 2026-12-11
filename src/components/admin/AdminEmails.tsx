"use client";

// /admin/emails (CLAUDE.md "Admin › E-Mails"): the transactional emails as an overview – name, trigger, subject (English); the rule on top,
// the note on sending at the bottom. No sending, nothing to change here. Words: config/admin/emails.ts (German admin content).
import { EMAIL_BUNDLE_RULE, EMAIL_COLUMNS, EMAIL_LATER, EMAIL_OVERVIEW, EMAIL_RULE, EMAIL_TITLE } from "@/config/admin/emails";
import { AdminShell } from "./AdminShell";

export function AdminEmails() {
  return (
    <AdminShell title={EMAIL_TITLE}>
      <div data-admin-emails className="flex max-w-[1100px] flex-col gap-(--adm-section)">
        <div className="flex flex-col gap-1">
          <p className="text-adm-motto text-ink">{EMAIL_RULE}</p>
          <p className="text-body text-muted">{EMAIL_BUNDLE_RULE}</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left">
            <thead>
              <tr className="border-b border-ink/8 text-small text-(--adm-label)">
                <th className="py-2 pr-4 font-semibold">{EMAIL_COLUMNS.name}</th>
                <th className="py-2 pr-4 font-semibold">{EMAIL_COLUMNS.trigger}</th>
                <th className="py-2 pr-4 font-semibold">{EMAIL_COLUMNS.subject}</th>
                <th className="py-2 font-semibold">{EMAIL_COLUMNS.reason}</th>
              </tr>
            </thead>
            <tbody>
              {EMAIL_OVERVIEW.map((e) => (
                <tr key={e.id} className="border-b border-ink/8 align-top">
                  <td className="py-3 pr-4 text-body font-semibold text-ink">{e.name}</td>
                  <td className="py-3 pr-4 text-body text-muted">{e.trigger}</td>
                  <td className="py-3 pr-4 text-body text-ink">{e.subject}</td>
                  <td className="py-3 text-body text-muted">{e.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-small text-muted">{EMAIL_LATER}</p>
      </div>
    </AdminShell>
  );
}
