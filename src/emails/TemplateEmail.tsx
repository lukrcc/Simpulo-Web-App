import { templateOf, type EmailTemplateId } from "@/config/email";
import { tEn } from "@/lib/i18n/translate";
import { EMAIL_COLORS, EmailLayout, EmailText } from "./EmailLayout";

/**
 * One email of config/email.ts (CLAUDE.md "E-Mail als eigener Kanal"): the logo, the subject as the headline, the short text, signed by Lukas,
 * one button. Lifecycle and news carry the unsubscribe link; transactional ones say why they come (EmailLayout).
 */
export function TemplateEmail({ id, values = {}, origin, href }: { id: EmailTemplateId; values?: Record<string, string>; origin: string; href?: string }) {
  const template = templateOf(id);
  const subject = tEn(`emailTemplates.${id}.subject`, values);
  const text = tEn(`emailTemplates.${id}.text`, values);
  const unsubscribe = template.kind === "transactional" ? undefined : template.kind === "lifecycle" ? "/unsubscribe?kind=lifecycle" : "/unsubscribe?kind=news";
  return (
    <EmailLayout preview={text} headline={subject} action={{ label: tEn(`emailTemplates.button.${id}`), href: href ?? template.path }} origin={origin} unsubscribeHref={unsubscribe}>
      <EmailText>{text}</EmailText>
      <p style={{ margin: "16px 0 0", fontSize: 15, color: EMAIL_COLORS.muted }}>{tEn("emailTemplates.signature")}</p>
    </EmailLayout>
  );
}
