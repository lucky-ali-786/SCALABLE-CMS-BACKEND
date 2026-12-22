const escapeHtml = (value = '') =>
  String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const baseStyles = `
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500&family=Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    body, table, td, p, a, h1, h2 {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .font-serif {
      font-family: 'Newsreader', Georgia, 'Times New Roman', serif !important;
    }
    .font-mono {
      font-family: 'JetBrains Mono', 'SFMono-Regular', Menlo, Consolas, monospace !important;
    }
    @media only screen and (max-width: 600px) {
      .email-shell { width: 100% !important; }
      .email-pad { padding: 28px 20px !important; }
      .otp-digits { font-size: 32px !important; letter-spacing: 8px !important; }
    }
  </style>
`;

const renderEmailLayout = ({ title, preheader, eyebrow, heading, bodyHtml, footerNote }) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <title>${escapeHtml(title)}</title>
  ${baseStyles}
</head>
<body style="margin:0;padding:0;background-color:#0A0A0C;color:#F4F4F5;-webkit-font-smoothing:antialiased;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#0A0A0C;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" class="email-shell" width="560" cellpadding="0" cellspacing="0" border="0" style="width:560px;max-width:560px;background-color:#121216;border:1px solid #222228;border-radius:16px;overflow:hidden;">
          <tr>
            <td class="email-pad" style="padding:28px 36px;border-bottom:1px solid #222228;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="vertical-align:middle;padding-right:12px;">
                    <img src="cid:logo" width="32" height="32" alt="Nexus" style="display:block;width:32px;height:32px;border-radius:8px;border:1px solid #2A2A33;" />
                  </td>
                  <td style="vertical-align:middle;">
                    <span class="font-serif" style="font-family:'Newsreader',Georgia,serif;font-size:21px;font-weight:500;letter-spacing:-0.03em;color:#F4F4F5;line-height:1;">Nexus</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td class="email-pad" style="padding:36px 36px 32px 36px;">
              <p class="font-mono" style="margin:0 0 12px 0;font-family:'JetBrains Mono',monospace;font-size:11px;font-weight:500;letter-spacing:0.08em;text-transform:uppercase;color:#E85D3F;">
                ${escapeHtml(eyebrow)}
              </p>
              <h1 class="font-serif" style="margin:0 0 20px 0;font-family:'Newsreader',Georgia,serif;font-size:30px;font-weight:500;line-height:1.18;letter-spacing:-0.02em;color:#F4F4F5;">
                ${heading}
              </h1>
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td class="email-pad" style="padding:24px 36px;background-color:#0A0A0C;border-top:1px solid #222228;">
              <p style="margin:0 0 8px 0;font-size:12px;line-height:1.6;color:#71717A;">
                ${escapeHtml(footerNote)}
              </p>
              <p class="font-mono" style="margin:0;font-family:'JetBrains Mono',monospace;font-size:11px;color:#52525B;">
                &copy; 2026 Nexus Publishing &middot; Independent Publishing &amp; Discussion
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
`;

export const htmlTemplate = (name, otp) => {
  const safeName = escapeHtml(name || 'Writer');
  const safeOtp = escapeHtml(otp);

  return renderEmailLayout({
    title: 'Nexus — Email Verification',
    preheader: `Your Nexus verification code is ${otp}. Valid for 3 minutes.`,
    eyebrow: 'Email Verification',
    heading: `Confirm your address, ${safeName}.`,
    bodyHtml: `
      <p style="margin:0 0 28px 0;font-size:15px;line-height:1.65;color:#D4D4D8;">
        Enter the six-digit verification code below to finish creating your Nexus account.
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;background-color:#0A0A0C;border:1px solid #222228;border-radius:12px;">
        <tr>
          <td align="center" style="padding:28px 20px;">
            <p class="font-mono" style="margin:0 0 12px 0;font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#71717A;">
              One-Time Code
            </p>
            <p class="font-mono otp-digits" style="margin:0;font-family:'JetBrains Mono',monospace;font-size:38px;font-weight:500;letter-spacing:10px;color:#F4F4F5;line-height:1.2;">
              ${safeOtp}
            </p>
          </td>
        </tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;background-color:#18181D;border-left:2px solid #E85D3F;border-radius:0 8px 8px 0;">
        <tr>
          <td style="padding:14px 16px;">
            <p style="margin:0;font-size:13px;line-height:1.6;color:#A1A1AA;">
              This code expires in <strong style="color:#F4F4F5;font-weight:600;">3 minutes</strong>. Never share this code with anyone.
            </p>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#71717A;">
        If you didn&rsquo;t request this verification code, you can safely ignore this email. Your account will not be created without confirming it.
      </p>
    `,
    footerNote: 'You received this email because verification was requested on Nexus.',
  });
};

export const htmlTemplateComment = (posttitle, username, content) => {
  const safeTitle = escapeHtml(posttitle || 'Your Story');
  const safeUser = escapeHtml(username || 'A reader');
  const safeContent = escapeHtml(content);

  return renderEmailLayout({
    title: 'Nexus — New Comment',
    preheader: `${username || 'A reader'} responded to "${posttitle || 'Your Story'}".`,
    eyebrow: 'New Response',
    heading: `${safeUser} commented on your story.`,
    bodyHtml: `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px 0;background-color:#0A0A0C;border:1px solid #222228;border-radius:12px;">
        <tr>
          <td style="padding:18px 20px;">
            <p class="font-mono" style="margin:0 0 6px 0;font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#71717A;">
              Story
            </p>
            <p class="font-serif" style="margin:0;font-family:'Newsreader',Georgia,serif;font-size:20px;font-weight:500;line-height:1.3;color:#F4F4F5;">
              ${safeTitle}
            </p>
          </td>
        </tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px 0;background-color:#18181D;border-left:2px solid #E85D3F;border-radius:0 10px 10px 0;">
        <tr>
          <td style="padding:18px 20px;">
            <p class="font-mono" style="margin:0 0 8px 0;font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#A1A1AA;">
              ${safeUser} wrote
            </p>
            <p style="margin:0;font-size:15px;line-height:1.65;color:#D4D4D8;">
              ${safeContent}
            </p>
          </td>
        </tr>
      </table>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;">
        <tr>
          <td style="border-radius:8px;background-color:#E85D3F;">
            <a href="#" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:500;color:#FFFFFF;text-decoration:none;border-radius:8px;">
              View &amp; Reply on Nexus
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#71717A;">
        Join the discussion directly beneath your story whenever you&rsquo;re ready.
      </p>
    `,
    footerNote: 'You received this email because comments are enabled on your Nexus story.',
  });
};

export const scheduleHtml = (posttitle, username, time) => {
  const safeTitle = escapeHtml(posttitle || 'Your Story');
  const safeUser = escapeHtml(username || 'Writer');
  const safeTime = escapeHtml(time);

  return renderEmailLayout({
    title: 'Nexus — Story Scheduled',
    preheader: `"${posttitle || 'Your Story'}" is scheduled to publish at ${time}.`,
    eyebrow: 'Scheduled Release',
    heading: `Your story is queued, ${safeUser}.`,
    bodyHtml: `
      <p style="margin:0 0 24px 0;font-size:15px;line-height:1.65;color:#D4D4D8;">
        Everything is set. Your essay will publish automatically to the Nexus feed at the scheduled time below.
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px 0;background-color:#0A0A0C;border:1px solid #222228;border-radius:12px;">
        <tr>
          <td style="padding:18px 20px;">
            <p class="font-mono" style="margin:0 0 6px 0;font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#71717A;">
              Scheduled Story
            </p>
            <p class="font-serif" style="margin:0;font-family:'Newsreader',Georgia,serif;font-size:20px;font-weight:500;line-height:1.3;color:#F4F4F5;">
              ${safeTitle}
            </p>
          </td>
        </tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px 0;background-color:#18181D;border-left:2px solid #E85D3F;border-radius:0 10px 10px 0;">
        <tr>
          <td style="padding:16px 20px;">
            <p class="font-mono" style="margin:0 0 6px 0;font-family:'JetBrains Mono',monospace;font-size:11px;letter-spacing:0.06em;text-transform:uppercase;color:#71717A;">
              Publishing Time
            </p>
            <p class="font-mono" style="margin:0;font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:500;color:#F4F4F5;">
              ${safeTime}
            </p>
          </td>
        </tr>
      </table>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 24px 0;">
        <tr>
          <td style="border-radius:8px;background-color:#E85D3F;">
            <a href="#" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:500;color:#FFFFFF;text-decoration:none;border-radius:8px;">
              Open Dashboard
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:13px;line-height:1.6;color:#71717A;">
        You can edit or manage your draft anytime from your dashboard before release.
      </p>
    `,
    footerNote: 'You received this email because you scheduled a story on Nexus.',
  });
};
