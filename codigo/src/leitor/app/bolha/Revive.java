package app.bolha;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;

/** Alguns celulares matam o app sem religar o serviço. Enquanto a bola deve estar ligada, confere a cada 15 minutos. */
public class Revive extends JobService {
    private static final int ID = 7;

    static void schedule(Context c) {
        try {
            JobScheduler j = (JobScheduler) c.getSystemService(JOB_SCHEDULER_SERVICE);
            for (JobInfo i : j.getAllPendingJobs()) if (i.getId() == ID) return;
            j.schedule(new JobInfo.Builder(ID, new ComponentName(c, Revive.class)).setPeriodic(15 * 60000L).build());
        } catch (Exception e) { App.me.log("vigia", e); }
    }

    static void cancel(Context c) { try { ((JobScheduler) c.getSystemService(JOB_SCHEDULER_SERVICE)).cancel(ID); } catch (Exception ignored) { } }

    @Override public boolean onStartJob(JobParameters p) {
        if (!App.me.cfg().getBoolean("on", false)) cancel(this);
        else if (BubbleService.live == null) BubbleService.start(this);
        return false;
    }

    @Override public boolean onStopJob(JobParameters p) { return false; }
}
