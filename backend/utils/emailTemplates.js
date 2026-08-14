// Simple, clean, inline-styled HTML email templates (email clients need inline CSS)

const baseWrapper = (title, bodyHtml) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${title}</title></head>
<body style="margin:0;padding:0;background-color:#f4f4f7;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f4f7;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="480" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 10px rgba(0,0,0,0.06);">
          <tr>
            <td style="background:linear-gradient(135deg,#e63946,#ff6b6b);padding:24px 32px;">
              <span style="font-size:22px;">🍕</span>
              <span style="color:#ffffff;font-size:20px;font-weight:bold;margin-left:8px;">Pizza Delivery</span>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;color:#333333;font-size:15px;line-height:1.6;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px;background:#fafafa;color:#999999;font-size:12px;text-align:center;">
              This is an automated email from Pizza Delivery App (OASIS INFOBYTE Level 3 project). Please do not reply.
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

const verificationEmail = (name, verifyUrl) =>
  baseWrapper(
    'Verify your email',
    `
    <h2 style="margin-top:0;color:#e63946;">Hi ${name}, welcome! 👋</h2>
    <p>Thanks for registering with Pizza Delivery. Please verify your email address to activate your account.</p>
    <p style="text-align:center;margin:28px 0;">
      <a href="${verifyUrl}" style="background:#e63946;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:8px;font-weight:bold;display:inline-block;">Verify Email</a>
    </p>
    <p style="font-size:13px;color:#777;">If the button doesn't work, copy and paste this link into your browser:</p>
    <p style="font-size:12px;color:#999;word-break:break-all;">${verifyUrl}</p>
    <p style="font-size:13px;color:#777;">This link expires in 24 hours.</p>
  `
  );

const resetPasswordEmail = (name, resetUrl) =>
  baseWrapper(
    'Reset your password',
    `
    <h2 style="margin-top:0;color:#e63946;">Password Reset Request</h2>
    <p>Hi ${name}, we received a request to reset your password.</p>
    <p style="text-align:center;margin:28px 0;">
      <a href="${resetUrl}" style="background:#e63946;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:8px;font-weight:bold;display:inline-block;">Reset Password</a>
    </p>
    <p style="font-size:13px;color:#777;">If the button doesn't work, copy and paste this link into your browser:</p>
    <p style="font-size:12px;color:#999;word-break:break-all;">${resetUrl}</p>
    <p style="font-size:13px;color:#777;">This link expires in 1 hour. If you did not request this, you can safely ignore this email.</p>
  `
  );

const lowStockAlertEmail = (items) =>
  baseWrapper(
    'Low Stock Alert',
    `
    <h2 style="margin-top:0;color:#e63946;">⚠️ Low Stock Alert</h2>
    <p>The following inventory items have fallen below their configured threshold:</p>
    <table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;margin-top:12px;">
      <tr style="background:#fdecea;">
        <th align="left" style="font-size:13px;color:#e63946;border-bottom:2px solid #f5c6c6;">Item</th>
        <th align="left" style="font-size:13px;color:#e63946;border-bottom:2px solid #f5c6c6;">Type</th>
        <th align="left" style="font-size:13px;color:#e63946;border-bottom:2px solid #f5c6c6;">Stock</th>
        <th align="left" style="font-size:13px;color:#e63946;border-bottom:2px solid #f5c6c6;">Threshold</th>
      </tr>
      ${items
        .map(
          (i) => `
      <tr>
        <td style="border-bottom:1px solid #eee;font-size:14px;">${i.name}</td>
        <td style="border-bottom:1px solid #eee;font-size:14px;text-transform:capitalize;">${i.type}</td>
        <td style="border-bottom:1px solid #eee;font-size:14px;color:#e63946;font-weight:bold;">${i.quantity}</td>
        <td style="border-bottom:1px solid #eee;font-size:14px;">${i.threshold}</td>
      </tr>`
        )
        .join('')}
    </table>
    <p style="margin-top:20px;">Please restock these items soon to avoid order disruptions.</p>
  `
  );

const orderConfirmationEmail = (name, orderId, amount) =>
  baseWrapper(
    'Order Confirmed',
    `
    <h2 style="margin-top:0;color:#e63946;">🎉 Order Confirmed!</h2>
    <p>Hi ${name}, your order <strong>#${orderId}</strong> has been received and payment of <strong>₹${amount}</strong> was successful.</p>
    <p>We'll notify you as your pizza moves through: <strong>Order Received → In Kitchen → Sent to Delivery</strong>.</p>
    <p>Track your live order status on your dashboard.</p>
  `
  );

module.exports = {
  verificationEmail,
  resetPasswordEmail,
  lowStockAlertEmail,
  orderConfirmationEmail,
};
