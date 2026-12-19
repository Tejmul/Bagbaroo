export interface Email {
  to: string;
  subject: string;
  /** Paragraphs of plain text. Escaped by the renderer. */
  lines: string[];
  button?: { label: string; url: string };
}

export abstract class EmailProvider {
  abstract send(email: Email): Promise<void>;
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function renderEmail(email: Email, businessName: string): { html: string; text: string } {
  const button = email.button;
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#F5F6FB;padding:24px;font-family:Verdana,Arial,sans-serif;color:#14183A">
<div style="max-width:560px;margin:auto;background:#fff;border:1px solid #DCDFEE;border-radius:14px;padding:32px">
<p style="margin:0 0 24px;font-weight:bold;color:#27308A">${escape(businessName)}</p>
${email.lines.map((l) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${escape(l)}</p>`).join('\n')}
${button ? `<p style="margin:24px 0 0"><a href="${escape(button.url)}" style="display:inline-block;background:#F6A91B;border:1px solid #C98505;color:#14183A;border-radius:10px;padding:12px 20px;font-weight:bold;text-decoration:none">${escape(button.label)}</a></p>` : ''}
</div></body></html>`;
  const text = [...email.lines, ...(button ? [`${button.label}: ${button.url}`] : []), '', businessName].join('\n\n');
  return { html, text };
}
