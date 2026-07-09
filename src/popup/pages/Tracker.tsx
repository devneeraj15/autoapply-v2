import { useAppStore } from '../../shared/store';
import type { ApplicationStatus, JobTrackerItem } from '../../shared/types';

const STATUSES: ApplicationStatus[] = ['Applied', 'Screening', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];

export default function Tracker() {
  const { trackedJobs, updateJob, removeJob } = useAppStore();

  if (trackedJobs.length === 0) {
    return (
      <div className="p-6 flex flex-col items-center gap-3 text-center">
        <div className="text-4xl">🦗</div>
        <p className="text-sm font-semibold text-white">Crickets... complete silence</p>
        <p className="text-xs text-slate-500">Your job tracker is cleaner than your inbox. Go find some job listings and click "Apply Now" to feed the ATS machine!</p>
      </div>
    );
  }

  return (
    <div className="p-3 flex flex-col gap-2">
      {trackedJobs.map((job) => (
        <JobCard key={job.id} job={job} onUpdate={updateJob} onRemove={removeJob} />
      ))}
    </div>
  );
}

function JobCard({
  job,
  onUpdate,
  onRemove,
}: {
  job: JobTrackerItem;
  onUpdate: (id: string, u: Partial<JobTrackerItem>) => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="glass-card p-3 flex flex-col gap-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-white truncate">{job.jobTitle}</p>
          <p className="text-xs text-slate-400 truncate">{job.company} · {job.location}</p>
        </div>
        <button
          onClick={() => onRemove(job.id)}
          className="text-slate-600 hover:text-red-400 transition-colors text-xs shrink-0"
          title="Remove"
        >✕</button>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <span className={`badge badge-${job.status.toLowerCase()}`}>{job.status}</span>
        <span className="text-xs text-slate-500">{new Date(job.dateApplied).toLocaleDateString()}</span>
        {job.targetSalary && job.targetSalary !== '—' && (
          <span className="text-xs text-slate-500">{job.targetSalary}</span>
        )}
      </div>

      <div className="flex items-center gap-2">
        <select
          value={job.status}
          onChange={(e) => onUpdate(job.id, { status: e.target.value as ApplicationStatus })}
          className="input-field text-xs py-1 w-auto flex-1"
        >
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        {job.url && (
          <a
            href={job.url}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary text-xs py-1 px-2 shrink-0"
          >
            🔗 View
          </a>
        )}
      </div>
    </div>
  );
}
