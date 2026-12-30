
const cron = require("node-cron");

module.exports = function startPreventiveMaintenanceJob(runJob) {
    cron.schedule(
        "30 10 * * *",
        async () => {
            console.log("[PM Scheduler] Starting preventive maintenance job");

            try {
                await runJob();
            } catch (error) {
                console.error("[PM Scheduler] Job failed:", error);
            }
        },
        {
            timezone: "Asia/Kolkata"
        }
    );

    //console.log("[PM Scheduler] Scheduled daily at 6:00 AM IST");
};
