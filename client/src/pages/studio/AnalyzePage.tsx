import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpRight, CheckCircle2, FileText, Github, UploadCloud } from 'lucide-react';
import { ApiError, apiRequest } from '../../lib/api';

export function AnalyzePage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'role' | 'jd'>('role');
  const [targetRole, setTargetRole] = useState('Full Stack Engineer');
  const [jobDescription, setJobDescription] = useState('');
  const [extraSkillsInput, setExtraSkillsInput] = useState('');
  const [githubInput, setGithubInput] = useState('');
  const [roleSuggestions, setRoleSuggestions] = useState<Array<{ title: string }>>([]);

  const [uploading, setUploading] = useState(false);
  const [uploadedResume, setUploadedResume] = useState<{
    id: string;
    originalName: string;
    extractedSkills: string[];
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (targetRole.trim().length < 2) return;
    const timer = setTimeout(() => {
      apiRequest<{ roles: Array<{ title: string }> }>(`/studio/roles?q=${encodeURIComponent(targetRole)}`)
        .then((res) => setRoleSuggestions(res.roles.slice(0, 6)))
        .catch(() => undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [targetRole]);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const form = new FormData();
      form.append('resume', file);
      const res = await apiRequest<{
        resume: { id: string; originalName: string; extractedSkills: string[] };
      }>('/studio/resumes', {
        method: 'POST',
        body: form,
      });
      setUploadedResume(res.resume);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to parse resume');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const extraSkills = extraSkillsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await apiRequest<{ analysis: { _id: string } }>('/studio/analyses', {
        method: 'POST',
        body: JSON.stringify({
          targetRole,
          mode,
          jobDescription: mode === 'jd' ? jobDescription : '',
          extraSkills,
          githubInput,
          resumeId: uploadedResume?.id,
        }),
      });
      navigate(`/studio/analyses/${res.analysis._id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Analysis failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <p className="text-[11px] font-mono uppercase tracking-widest text-[var(--text-muted)]">Benchmark Engine</p>
        <h1 className="text-3xl font-medium tracking-[-0.03em] mt-0.5">Run Skill Gap Analysis</h1>
        <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
          Measure your Skill Twin against market role benchmarks or a specific job description.
        </p>
      </div>

      <div className="spark-card p-6 sm:p-8">
        <div className="inline-flex p-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-hairline)] mb-6">
          <button
            type="button"
            onClick={() => setMode('role')}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              mode === 'role' ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            Target Role Benchmark
          </button>
          <button
            type="button"
            onClick={() => setMode('jd')}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              mode === 'jd' ? 'bg-[var(--pill-bg)] text-[var(--pill-fg)]' : 'text-[var(--text-secondary)]'
            }`}
          >
            Paste Job Description
          </button>
        </div>

        {error && (
          <div className="mb-5 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-500 dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              Target Job Role
            </label>
            <input
              type="text"
              required
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Backend Engineer, Data Scientist, React Developer"
              className="w-full px-4 py-2.5 rounded-xl text-sm spark-input"
            />
            {roleSuggestions.length > 0 && mode === 'role' && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {roleSuggestions.map((r) => (
                  <button
                    key={r.title}
                    type="button"
                    onClick={() => setTargetRole(r.title)}
                    className="px-2.5 py-0.5 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    {r.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {mode === 'jd' && (
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                Job Description
              </label>
              <textarea
                rows={5}
                required
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                placeholder="Paste the responsibilities and technical requirements here..."
                className="w-full px-4 py-2.5 rounded-xl text-sm spark-input"
              />
            </div>
          )}

          <div>
            <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
              Resume (PDF or TXT, max 10MB)
            </label>
            <label className="flex flex-col items-center justify-center border border-dashed border-[var(--border-hairline)] bg-[var(--bg-elevated)]/50 rounded-2xl p-6 cursor-pointer hover:bg-[var(--bg-sage)]/50 transition-colors">
              <UploadCloud className="h-6 w-6 text-[var(--text-muted)] mb-2" />
              <span className="text-sm font-medium">
                {uploading ? 'Extracting text and skills...' : 'Click to upload resume'}
              </span>
              <span className="text-xs text-[var(--text-muted)] mt-0.5">Magic-byte verified PDF or plain TXT</span>
              <input
                type="file"
                accept=".pdf,.txt"
                className="hidden"
                onChange={(e) => void handleFileChange(e.target.files?.[0])}
              />
            </label>

            {uploadedResume && (
              <div className="mt-3 p-3.5 rounded-xl bg-[var(--bg-sage)] border border-[var(--border-hairline)]">
                <div className="flex items-center gap-2 text-xs font-medium">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  <FileText className="h-3.5 w-3.5 shrink-0" />
                  <span>{uploadedResume.originalName}</span>
                  <span className="ml-auto font-mono">{uploadedResume.extractedSkills.length} skills found</span>
                </div>
                {uploadedResume.extractedSkills.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {uploadedResume.extractedSkills.map((s) => (
                      <span
                        key={s}
                        className="px-2.5 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[11px]"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                GitHub Username or URL
              </label>
              <div className="relative">
                <Github className="h-4 w-4 text-[var(--text-muted)] absolute left-3.5 top-3" />
                <input
                  type="text"
                  value={githubInput}
                  onChange={(e) => setGithubInput(e.target.value)}
                  placeholder="username or https://github.com/..."
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl text-sm spark-input"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--text-secondary)] mb-1.5">
                Additional Skills (Comma separated)
              </label>
              <input
                type="text"
                value={extraSkillsInput}
                onChange={(e) => setExtraSkillsInput(e.target.value)}
                placeholder="React, PostgreSQL, Docker"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm spark-input"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate('/studio')}
              className="px-5 py-2.5 text-xs font-medium spark-pill-ghost cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploading}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-semibold spark-pill-primary disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Analyzing...' : 'Generate Report'}
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
