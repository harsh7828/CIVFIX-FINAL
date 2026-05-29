const cron = require('node-cron');
const { updateAllWardScores } = require('../services/healthScoreService');

function startHealthScoreJob(io) {
  cron.schedule('0 * * * *', async () => {
    try {
      const results = await updateAllWardScores('Bhopal');

      if (io && results.length > 0) {
        io.emit('health:updated', {
          wardScores: results,
          updatedAt: new Date(),
        });
      }
    } catch (error) {
      console.error('Health score cron job error:', error.message);
    }
  });

  (async () => {
    try {
      await updateAllWardScores('Bhopal');
    } catch (error) {
      console.error('Initial health score computation error:', error.message);
    }
  })();
}

module.exports = { startHealthScoreJob };
