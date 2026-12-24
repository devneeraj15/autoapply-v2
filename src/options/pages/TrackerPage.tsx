import { useAppStore } from '../../shared/store';
import type { ApplicationStatus, JobTrackerItem } from '../../shared/types';

const STATUSES: ApplicationStatus[] = ['Applied', 'Screening', 'Interview', 'Offer', 'Rejected', 'Withdrawn'];

const STATUS_BADGE: Record<ApplicationStatus, string> = {
  Applied:   'badge-applied',
  Screening: 'badge-screening',
  Interview: 'badge-interview',
  Offer:     'badge-offer',
  Rejected:  'badge-rejected',
  Withdrawn: 'badge-withdrawn',
};

export default function TrackerPage() {
  const { trackedJobs, updateJob, removeJob } = useAppStore();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-ink mb-1">Job Tracker</h1>
        <p className="text-sm text-muted">All your applications in one place. Update statuses as you progress.</p>
      </div>

      {trackedJobs.length === 0 ? (
        <div className="glass-card p-12 flex flex-col items-center gap-4 text-center">
          <div className="text-5xl">🦗</div>
          <p className="text-base font-semibold text-ink">Your job hunt funnel is incredibly quiet...</p>
          <p className="text-sm text-muted">Go to a job board (LinkedIn, Indeed, etc.) and hit "Apply Now" to save your first application here. Let's make this table populated!</p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                {['Job Title', 'Company', 'Location', 'Salary', 'Date', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {trackedJobs.map((job, i) => (
                <tr
                  key={job.id}
                  className={`border-b border-line transition-colors hover:bg-hover ${i % 2 === 0 ? '' : 'bg-soft'}`}
                >
                  <td className="px-4 py-3">
                    <div className="font-medium text-ink max-w-[180px] truncate">{job.jobTitle}</div>
                    {job.url && (
                      <a href={job.url} target="_blank" rel="noreferrer" className="text-xs text-brand hover:text-brand">
                        View posting ↗
                      </a>
                    )}
                  </td>
                  <td className="px-4 py-3 text-ink max-w-[140px] truncate">{job.company}</td>
                  <td className="px-4 py-3 text-muted text-xs">{job.location || '—'}</td>
                  <td className="px-4 py-3 text-muted text-xs">{job.targetSalary || '—'}</td>
                  <td className="px-4 py-3 text-muted text-xs whitespace-nowrap">
                    {new Date(job.dateApplied).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={job.status}
                      onChange={(e) => updateJob(job.id, { status: e.target.value as ApplicationStatus })}
                      className="text-xs bg-transparent border border-line rounded-lg px-2 py-1 text-ink outline-none cursor-pointer"
                    >
                      {STATUSES.map((s) => <option key={s} value={s} className="bg-surface">{s}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => removeJob(job.id)}
                      className="text-muted hover:text-danger transition-colors text-xs"
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="px-4 py-2 border-t border-line">
            <p className="text-xs text-muted">{trackedJobs.length} application{trackedJobs.length !== 1 ? 's' : ''} tracked</p>
          </div>
        </div>
      )}
    </div>
  );
}
