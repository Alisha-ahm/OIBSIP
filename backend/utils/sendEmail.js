const nodemailer = require('nodemailer');

let transporter;

const getTransporter = () => {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: Number(process.env.EMAIL_PORT) || 587,
    secure: Number(process.env.EMAIL_PORT) === 465, // true for 465, false for other ports
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
  });

  return transporter;
};

/**
 * Sends an email using Nodemailer.
 * @param {Object} options
 * @param {string} options.to
 * @param {string} options.subject
 * @param {string} options.html
 * @param {string} [options.text]
 */
const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const info = await getTransporter().sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to,
      subject,
      html,
      text,
    });

    // When using Ethereal test SMTP, this prints a URL where the sent email can be previewed.
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log(`📧 Email sent — preview at: ${previewUrl}`);
    } else {
      console.log(`📧 Email sent to ${to}: ${subject}`);
    }

    return { success: true, previewUrl };
  } catch (error) {
    console.error('❌ Email send failed:', error.message);
    // Do not throw — email failure should not crash the calling flow (e.g. registration).
    return { success: false, error: error.message };
  }
};

module.exports = sendEmail;
