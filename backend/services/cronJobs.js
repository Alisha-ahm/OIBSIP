const cron = require('node-cron');
const { checkAndNotifyLowStock } = require('./lowStockService');

/**
 * Schedules the automated low-stock inventory scan using node-cron.
 * Schedule is configurable via LOW_STOCK_CRON env var (cron expression).
 * Default: every 30 minutes.
 */
const startLowStockCronJob = () => {
  const schedule = process.env.LOW_STOCK_CRON || '*/30 * * * *';

  if (!cron.validate(schedule)) {
    console.error(`❌ Invalid LOW_STOCK_CRON expression: "${schedule}". Cron job not started.`);
    return;
  }

  cron.schedule(schedule, async () => {
    console.log(`⏰ [cron] Running scheduled low-stock inventory check at ${new Date().toISOString()}`);
    try {
      const result = await checkAndNotifyLowStock();
      if (result.alertSent) {
        console.log(`⏰ [cron] Low-stock alert email sent for ${result.alertedItems.length} item(s).`);
      } else {
        console.log('⏰ [cron] No low-stock alert needed (either all stocked or within cooldown).');
      }
    } catch (err) {
      console.error('⏰ [cron] Low-stock check failed:', err.message);
    }
  });

  console.log(`✅ Low-stock cron job scheduled: "${schedule}"`);
};

module.exports = { startLowStockCronJob };
