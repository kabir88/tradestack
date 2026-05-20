import { Resend } from 'resend';

// Lazy init — avoids crashing the module at startup if the key is missing
function getResend() {
  const key = process.env['RESEND_API_KEY'];
  if (!key || key.startsWith('re_...')) throw new Error('RESEND_API_KEY is not configured');
  return new Resend(key);
}

// Use onboarding@resend.dev until tradestack.co domain is verified in Resend
const FROM = 'TradeStack <onboarding@resend.dev>';

function inviteHtml({
  name,
  inviterName,
  tenantName,
  inviteUrl,
}: {
  name: string;
  inviterName: string;
  tenantName: string;
  inviteUrl: string;
}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>You've been invited to TradeStack</title>
</head>
<body style="margin:0;padding:0;background:#F9FAFB;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background:#F9FAFB;padding:40px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:520px;">

          <!-- Logo / header -->
          <tr>
            <td align="center" style="padding-bottom:32px;">
              <table cellpadding="0" cellspacing="0" role="presentation">
                <tr>
                  <td style="background:#1A1A1A;border-radius:10px;width:40px;height:40px;text-align:center;vertical-align:middle;">
                    <span style="font-size:20px;line-height:40px;">📦</span>
                  </td>
                  <td style="padding-left:10px;font-size:20px;font-weight:700;color:#111827;vertical-align:middle;">
                    Trade<span style="color:#D97706;">Stack</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td style="background:#FFFFFF;border-radius:16px;border:1px solid #E5E7EB;padding:40px 36px;">

              <!-- Heading -->
              <p style="margin:0 0 8px;font-size:22px;font-weight:700;color:#111827;">
                You're invited to join ${tenantName}
              </p>
              <p style="margin:0 0 28px;font-size:15px;color:#6B7280;line-height:1.6;">
                <strong style="color:#374151;">${inviterName}</strong> has invited you to join their TradeStack
                workspace as a staff member. Accept the invitation below to set up your account and get started.
              </p>

              <!-- Hi name -->
              <p style="margin:0 0 24px;font-size:15px;color:#374151;">
                Hi <strong>${name}</strong>,
              </p>

              <!-- CTA button -->
              <table cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:28px;">
                <tr>
                  <td style="background:#D97706;border-radius:8px;">
                    <a
                      href="${inviteUrl}"
                      style="display:inline-block;padding:14px 32px;font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:8px;"
                    >
                      Accept invitation
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Fallback link -->
              <p style="margin:0 0 4px;font-size:12px;color:#9CA3AF;">
                If the button doesn't work, copy and paste this URL into your browser:
              </p>
              <p style="margin:0 0 28px;font-size:12px;word-break:break-all;">
                <a href="${inviteUrl}" style="color:#D97706;">${inviteUrl}</a>
              </p>

              <!-- Divider -->
              <hr style="border:none;border-top:1px solid #F3F4F6;margin:0 0 24px;" />

              <!-- Footer note -->
              <p style="margin:0;font-size:12px;color:#9CA3AF;line-height:1.6;">
                This invitation was sent to you by ${tenantName} via TradeStack. If you weren't
                expecting this, you can safely ignore this email. The link expires in 24 hours.
              </p>
            </td>
          </tr>

          <!-- Bottom footer -->
          <tr>
            <td align="center" style="padding-top:24px;">
              <p style="margin:0;font-size:12px;color:#9CA3AF;">
                © ${new Date().getFullYear()} TradeStack · Wholesale inventory management
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendInviteEmail(params: {
  to: string;
  name: string;
  inviterName: string;
  tenantName: string;
  inviteUrl: string;
}) {
  const { error } = await getResend().emails.send({
    from: FROM,
    to: params.to,
    subject: `${params.inviterName} invited you to join ${params.tenantName} on TradeStack`,
    html: inviteHtml(params),
  });

  if (error) {
    throw new Error(`Failed to send invite email: ${error.message}`);
  }
}
