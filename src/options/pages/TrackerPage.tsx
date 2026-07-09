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
        <h1 className="text-2xl font-bold text-white mb-1">Job Tracker</h1>
        <p className="text-sm text-slate-400">All your applications in one place. Update statuses as you progress.</p>
      </div>

      {trackedJobs.length === 0 ? (
        <div className="glass-card p-12 flex flex-col items-center gap-4 text-center">
          <div className="text-5xl">🦗</div>
          <p className="text-base font-semibold text-white">Your job hunt funnel is incredibly quiet...</p>
          <p className="text-sm text-slate-500">Go to a job board (LinkedIn, Indeed, etc.) and hit "Apply Now" to save your first application here. Let's make this table populated!</p>
        </div>
      ) : (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/8 text-left">
                {['Job Title', 'Company', 'Location', 'Salary', 'Date', 'Status', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {trackedJobs.map((job, i) => (
                <tr
                  key={job.id}
                  className={`border-b border-white/5 transition-colors hover:bg-white/3 ${i % 2 === 0 ? '' : 'bg-white/[0.02]'}`}
                >
                  <td className="px-4 py-3">
                    <div className="font-medium text-white max-w-[180px] truncate">{job.jobTitle}</div>
                    {job.url && (
                      <a href={job.url} target="_blank" rel="noreferrer" className="text-xs text-indigo-400 hover:text-indigo-300">
                        View posting ↗
                      </a>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-300 max-w-[140px] truncate">{job.company}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{job.location || '—'}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs">{job.targetSalary || '—'}</td>
                  <td className="px-4 py-3 text-slate-400 text-xs whitespace-nowrap">
                    {new Date(job.dateApplied).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={job.status}
                      onChange={(e) => updateJob(job.id, { status: e.target.value as ApplicationStatus })}
                      className="text-xs bg-transparent border border-white/10 rounded-lg px-2 py-1 text-slate-300 outline-none cursor-pointer"
                    >
                      {STATUSES.map((s) => <option key={s} value={s} className="bg-[#1e1e2e]">{s}</option>)}
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => removeJob(job.id)}
                      className="text-slate-600 hover:text-red-400 transition-colors text-xs"
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="px-4 py-2 border-t border-white/8">
            <p className="text-xs text-slate-500">{trackedJobs.length} application{trackedJobs.length !== 1 ? 's' : ''} tracked</p>
          </div>
        </div>
      )}
    </div>
  );
}
