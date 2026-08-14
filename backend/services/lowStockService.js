const Inventory = require('../models/Inventory');
const sendEmail = require('../utils/sendEmail');
const { lowStockAlertEmail } = require('../utils/emailTemplates');

// Avoid spamming the admin — only re-alert for the same item after this cooldown
const ALERT_COOLDOWN_MS = 60 * 60 * 1000; // 1 hour

/**
 * Scans all inventory items and emails the admin about any that are below threshold.
 * @param {boolean} force - if true, ignores the cooldown and always sends if items are low (used for manual "test" trigger)
 */
const checkAndNotifyLowStock = async (force = false) => {
  const items = await Inventory.find({ isAvailable: true });

  const now = new Date();
  const lowStockItems = items.filter((item) => item.quantity < item.threshold);

  const itemsToAlert = force
    ? lowStockItems
    : lowStockItems.filter(
        (item) => !item.lastLowStockAlertAt || now - item.lastLowStockAlertAt > ALERT_COOLDOWN_MS
      );

  if (itemsToAlert.length === 0) {
    return { lowStockItems, alertSent: false };
  }

  const adminEmail = process.env.ADMIN_ALERT_EMAIL;
  const emailResult = await sendEmail({
    to: adminEmail,
    subject: `⚠️ Low Stock Alert — ${itemsToAlert.length} item(s) need restocking`,
    html: lowStockAlertEmail(itemsToAlert),
  });

  // Update cooldown timestamp on the alerted items
  await Promise.all(
    itemsToAlert.map((item) =>
      Inventory.findByIdAndUpdate(item._id, { lastLowStockAlertAt: now })
    )
  );

  return { lowStockItems, alertedItems: itemsToAlert, alertSent: emailResult.success, previewUrl: emailResult.previewUrl };
};

module.exports = { checkAndNotifyLowStock };
