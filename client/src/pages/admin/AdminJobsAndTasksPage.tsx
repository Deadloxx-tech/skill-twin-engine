import React, { useEffect, useState } from 'react';
import { Briefcase, CheckCircle2, Clock, Loader2, Play, Plus, Search, Trash2, Zap } from 'lucide-react';
import { ApiError, apiRequest } from '../../lib/api';

interface JobRow {
  _id: string;
  title: string;
  roleSlug: string;
  company: string;
  location: string;
  remote: boolean;
  platform: string;
  salaryRange: string;
  requiredSkills: string[];
  postedAt: string;
}

interface AutomationTaskRow {
  key: string;
  name: string;
  description: string;
  scheduleLabel: string;
  enabled: boolean;
  lastRunAt: string | null;
  lastStatus: string;
  lastSummary: string;
  runCount: number;
}

export function AdminJobsAndTasksPage() {
  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [tasks, setTasks] = useState<AutomationTaskRow[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [runningKey, setRunningKey] = useState<string | null>(null);
  const [banner, setBanner] = useState('');
  const [error, setError] = useState('');

  // Create job form
  const [title, setTitle] = useState('');
  const [company, setCompany] = useState('');
  const [roleSlug, setRoleSlug] = useState('backend-engineer');
  const [location, setLocation] = useState('Remote');
  const [salaryRange, setSalaryRange] = useState('$115k - $150k');
  const [skillsText, setSkillsText] = useState('TypeScript, Node.js, Redis, MongoDB');
  const [snippet, setSnippet] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const [jobsRes, tasksRes] = await Promise.all([
        apiRequest<{ jobs: JobRow[] }>(`/admin/jobs?q=${encodeURIComponent(search)}`),
        apiRequest<{ tasks: AutomationTaskRow[] }>('/admin/tasks'),
      ]);
      setJobs(jobsRes.jobs);
      setTasks(tasksRes.tasks);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load jobs & tasks');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const requiredSkills = skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await apiRequest<{ job: JobRow }>('/admin/jobs', {
        method: 'POST',
        body: JSON.stringify({
          title,
          company,
          roleSlug,
          location,
          remote: location.toLowerCase().includes('remote'),
          salaryRange,
          requiredSkills,
          descriptionSnippet: snippet,
        }),
      });
      setJobs((prev) => [res.job, ...prev]);
      setTitle('');
      setCompany('');
      setSnippet('');
      setBanner(`Published "${res.job.title}" to Live Market & indexed Redis demand.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Job posting failed');
    }
  };

  const handleDeleteJob = async (id: string) => {
    try {
      await apiRequest(`/admin/jobs/${id}`, { method: 'DELETE' });
      setJobs((prev) => prev.filter((j) => j._id !== id));
      setBanner('Job posting removed.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Delete failed');
    }
  };

  const handleRunTask = async (key: string) => {
    setRunningKey(key);
    setError('');
    try {
      const res = await apiRequest<{ task: AutomationTaskRow }>(`/admin/tasks/${key}/run`, { method: 'POST' });
      setTasks((prev) => prev.map((t) => (t.key === key ? res.task : t)));
      setBanner(`Executed ${res.task.name}: ${res.task.lastSummary}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Task execution failed');
    } finally {
      setRunningKey(null);
    }
  };

  const handleToggleTask = async (key: string, enabled: boolean) => {
    try {
      const res = await apiRequest<{ task: AutomationTaskRow }>(`/admin/tasks/${key}`, {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      });
      setTasks((prev) => prev.map((t) => (t.key === key ? res.task : t)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to toggle task');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--accent-sage)]">
          Market & Task Operations
        </p>
        <h1 className="text-3xl font-medium tracking-[-0.03em] mt-0.5">Job Postings & Automated Tasks</h1>
      </div>

      {banner && (
        <div className="px-4 py-3 rounded-2xl bg-[var(--bg-sage)] border border-[var(--accent-sage)]/40 text-xs flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-[var(--accent-sage)]" />
          <span>{banner}</span>
        </div>
      )}
      {error && (
        <div className="px-4 py-3 rounded-2xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">
          {error}
        </div>
      )}

      {/* Automated Platform Tasks Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <Zap className="h-4 w-4 text-[var(--accent-sage)]" />
          <h2>Automated Platform Pipelines</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tasks.map((task) => (
            <div key={task.key} className="spark-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold">{task.name}</h3>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-1">{task.description}</p>
                </div>
                <label className="inline-flex items-center gap-1.5 text-[11px] font-mono cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={task.enabled}
                    onChange={(e) => void handleToggleTask(task.key, e.target.checked)}
                  />
                  {task.enabled ? 'Active' : 'Paused'}
                </label>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[11px] space-y-1">
                <div className="flex items-center justify-between font-mono text-[10px] text-[var(--text-muted)]">
                  <span>Schedule: {task.scheduleLabel}</span>
                  <span>Runs: {task.runCount}</span>
                </div>
                <div className="text-[var(--text-primary)]">{task.lastSummary}</div>
                {task.lastRunAt && (
                  <div className="text-[10px] font-mono text-[var(--text-muted)] flex items-center gap-1">
                    <Clock className="h-3 w-3" /> Last run: {new Date(task.lastRunAt).toLocaleString()}
                  </div>
                )}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={runningKey === task.key}
                  onClick={() => void handleRunTask(task.key)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold spark-pill-primary cursor-pointer disabled:opacity-50"
                >
                  {runningKey === task.key ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                  {runningKey === task.key ? 'Running...' : 'Run Now'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Post New Direct Job + Active Listings */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleCreateJob} className="lg:col-span-5 spark-card p-6 space-y-3.5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Briefcase className="h-4 w-4 text-[var(--accent-sage)]" />
            <span>Publish Official Job Posting</span>
          </div>

          <div>
            <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Role Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Staff Backend Engineer (Node & Redis)"
              className="w-full px-3 py-2 rounded-xl text-xs spark-input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Company</label>
              <input
                type="text"
                required
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                placeholder="Vertex Systems"
                className="w-full px-3 py-2 rounded-xl text-xs spark-input"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Category Track</label>
              <select
                value={roleSlug}
                onChange={(e) => setRoleSlug(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs spark-input"
              >
                <option value="backend-engineer">Backend Engineer</option>
                <option value="frontend-engineer">Frontend Engineer</option>
                <option value="ai-ml-engineer">AI / ML Engineer</option>
                <option value="data-analyst">Data Analyst</option>
                <option value="devops-engineer">DevOps / Cloud</option>
                <option value="software-engineer">Software Engineer</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs spark-input"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Salary Range</label>
              <input
                type="text"
                value={salaryRange}
                onChange={(e) => setSalaryRange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs spark-input"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Required Skills (comma separated)</label>
            <input
              type="text"
              required
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              className="w-full px-3 py-2 rounded-xl text-xs spark-input"
            />
          </div>

          <div>
            <label className="block text-[11px] text-[var(--text-secondary)] mb-1">Role Summary</label>
            <textarea
              rows={3}
              required
              value={snippet}
              onChange={(e) => setSnippet(e.target.value)}
              placeholder="Own real-time API clusters, Redis Pub/Sub streams, and distributed worker queues..."
              className="w-full px-3 py-2 rounded-xl text-xs spark-input"
            />
          </div>

          <button type="submit" className="w-full py-2.5 text-xs font-semibold spark-pill-primary cursor-pointer">
            <Plus className="h-3.5 w-3.5 inline mr-1" /> Publish to Live Market
          </button>
        </form>

        <div className="lg:col-span-7 spark-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Indexed Job Postings ({jobs.length})</h2>
            <div className="flex gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search jobs..."
                  className="pl-8 pr-3 py-1.5 rounded-full text-xs spark-input"
                />
              </div>
              <button
                type="button"
                onClick={() => void loadAll()}
                className="px-3 py-1.5 text-xs spark-pill-ghost cursor-pointer"
              >
                Filter
              </button>
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-[var(--text-muted)]">Loading postings...</div>
          ) : (
            <div className="max-h-[460px] overflow-y-auto divide-y divide-[var(--border-hairline)] clean-scroll">
              {jobs.map((job) => (
                <div key={job._id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="font-semibold">{job.title}</div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      {job.company} · {job.location} · <span className="font-mono">{job.salaryRange || 'Standard'}</span>
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[var(--bg-sage)]">
                        {job.platform}
                      </span>
                      {job.requiredSkills.slice(0, 4).map((s) => (
                        <span key={s} className="text-[10px] px-2 py-0.5 rounded-full border border-[var(--border-hairline)]">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteJob(job._id)}
                    className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-400 cursor-pointer shrink-0"
                    title="Delete job"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
