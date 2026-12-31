import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Flag,
  Plus,
  Users,
  X,
} from 'lucide-react';
import {
  PROJECT_CATEGORIES,
  type ProjectCategory,
  type StudentProfile,
  type StudentProject,
  type TeamRequest,
} from '../types/exelsa';
import { sanitizeExternalUrl } from '../utils/matching';

interface TeamHubViewProps {
  projects: StudentProject[];
  requests: TeamRequest[];
  profile: StudentProfile;
  isSignedIn?: boolean;
  currentUid?: string | null;
  isAdmin?: boolean;
  onRequireAuth?: () => void;
  onCreateProject: (proj: Omit<StudentProject, 'id' | 'createdAt' | 'filledSpots'>) => void;
  onSubmitRequest: (req: Omit<TeamRequest, 'id' | 'status' | 'createdAt'>) => void;
  onDecideRequest: (requestId: string, decision: 'accepted' | 'declined') => void;
  onReportPost: (project: StudentProject, reason: string, details: string) => void;
}

export const TeamHubView: React.FC<TeamHubViewProps> = ({
  projects,
  requests,
  profile,
  isSignedIn = true,
  currentUid = null,
  isAdmin = false,
  onRequireAuth,
  onCreateProject,
  onSubmitRequest,
  onDecideRequest,
  onReportPost,
}) => {
  const [tab, setTab] = useState<'browse' | 'requests'>('browse');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [showPostModal, setShowPostModal] = useState(false);
  const [joinProject, setJoinProject] = useState<StudentProject | null>(null);
  const [reportProject, setReportProject] = useState<StudentProject | null>(null);
  const [bannerMsg, setBannerMsg] = useState('');

  // Post Project form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ProjectCategory>('Tech/App');
  const [description, setDescription] = useState('');
  const [rolesText, setRolesText] = useState('');
  const [skillsAndEligibility, setSkillsAndEligibility] = useState('');
  const [weeklyHours, setWeeklyHours] = useState('4–5 hrs/week');
  const [totalSpots, setTotalSpots] = useState(4);

  // Join Request form state
  const [roleRequested, setRoleRequested] = useState('');
  const [pitch, setPitch] = useState('');
  const [skills, setSkills] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');

  // Report form state
  const [reportReason, setReportReason] = useState('Safety concern');
  const [reportDetails, setReportDetails] = useState('');

  const filteredProjects = useMemo(() => {
    if (categoryFilter === 'All') return projects;
    return projects.filter((p) => p.category === categoryFilter);
  }, [projects, categoryFilter]);

  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rolesNeeded = rolesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!title.trim() || !description.trim() || rolesNeeded.length === 0) return;

    const handleSlug = profile.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'student';
    onCreateProject({
      title: title.trim(),
      category,
      creatorName: profile.name || 'Student Creator',
      creatorHandle: `@${handleSlug}_${profile.grade.replace(/\D/g, '') || 'hs'}`,
      creatorEmailInternal: profile.email || 'local@exelsa.app',
      description: description.trim(),
      rolesNeeded,
      skillsAndEligibility: skillsAndEligibility.trim() || `Ages 14–17 · Open to motivated high school teammates.`,
      weeklyHours: weeklyHours.trim() || '3–5 hrs/week',
      totalSpots: Math.max(2, Math.min(8, Number(totalSpots) || 4)),
    });
    setTitle('');
    setDescription('');
    setRolesText('');
    setSkillsAndEligibility('');
    setShowPostModal(false);
    setBannerMsg('Project published to the Team & Project Hub.');
    setTimeout(() => setBannerMsg(''), 3500);
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinProject || !pitch.trim()) return;
    onSubmitRequest({
      projectId: joinProject.id,
      applicantName: profile.name || 'Student Applicant',
      applicantAge: profile.age,
      applicantGrade: profile.grade,
      roleRequested: roleRequested || joinProject.rolesNeeded[0] || 'Collaborator',
      pitch: pitch.trim(),
      skills: skills.trim(),
      portfolioUrl: sanitizeExternalUrl(portfolioUrl) || undefined,
    });
    setJoinProject(null);
    setPitch('');
    setSkills('');
    setPortfolioUrl('');
    setBannerMsg('Your join request was sent privately inside Exelsa.');
    setTimeout(() => setBannerMsg(''), 3500);
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportProject) return;
    onReportPost(reportProject, reportReason, reportDetails.trim());
    setReportProject(null);
    setReportDetails('');
    setBannerMsg('Report sent to Exelsa Admin Studio for review.');
    setTimeout(() => setBannerMsg(''), 3500);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900 dark:text-neutral-100">
            Team & Project Hub
          </h1>
          <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
            Launch student research papers, apps, NGOs, or competition teams. Personal emails and phone numbers are never shared publicly.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!isSignedIn && onRequireAuth) {
              onRequireAuth();
              return;
            }
            setShowPostModal(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          Post a Project
        </button>
      </div>

      {bannerMsg && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
          {bannerMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-1">
          <button
            type="button"
            onClick={() => setTab('browse')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'browse'
                ? 'bg-neutral-900 text-white dark:bg-indigo-600'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            All Projects ({projects.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('requests')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
              tab === 'requests'
                ? 'bg-neutral-900 text-white dark:bg-indigo-600'
                : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100'
            }`}
          >
            Creator Requests ({pendingCount} pending)
          </button>
        </div>

        {tab === 'browse' && (
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Filter projects by category"
            className="rounded-lg border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] px-3 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-200"
          >
            <option value="All">All Categories</option>
            {PROJECT_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        )}
      </div>

      {tab === 'browse' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProjects.map((proj) => {
            const spotsFull = proj.filledSpots >= proj.totalSpots;
            return (
              <article
                key={proj.id}
                className="flex flex-col rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-5"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                  <span className="font-medium text-indigo-700 dark:text-indigo-400">
                    {proj.category}
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-neutral-700 dark:text-neutral-300">
                    {proj.filledSpots}/{proj.totalSpots} filled
                  </span>
                </div>

                <h2 className="mt-2 text-base font-semibold tracking-tight text-neutral-900 dark:text-neutral-100 leading-snug">
                  {proj.title}
                </h2>
                <div className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                  Led by {proj.creatorName} <span aria-hidden="true">·</span>{' '}
                  <span className="font-mono">{proj.creatorHandle}</span>
                </div>

                <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed flex-1">
                  {proj.description}
                </p>

                <div className="mt-4 space-y-2 border-t border-neutral-100 dark:border-neutral-800 pt-3 text-xs">
                  <div>
                    <span className="font-medium text-neutral-700 dark:text-neutral-300">
                      Roles needed:{' '}
                    </span>
                    <span className="text-neutral-600 dark:text-neutral-400">
                      {proj.rolesNeeded.join(' · ')}
                    </span>
                  </div>
                  <div className="text-neutral-500 dark:text-neutral-400">
                    {proj.skillsAndEligibility}
                  </div>
                  <div className="flex items-center gap-1.5 text-neutral-500 dark:text-neutral-400">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    {proj.weeklyHours}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={spotsFull}
                    onClick={() => {
                      if (!isSignedIn && onRequireAuth) {
                        onRequireAuth();
                        return;
                      }
                      setJoinProject(proj);
                      setRoleRequested(proj.rolesNeeded[0] || '');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:bg-neutral-300 dark:disabled:bg-neutral-800 px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    {spotsFull ? 'Team Full' : 'Apply to Join Team'}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isSignedIn && onRequireAuth) {
                        onRequireAuth();
                        return;
                      }
                      setReportProject(proj);
                    }}
                    aria-label={`Report ${proj.title}`}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-neutral-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                    Report Post
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="space-y-3">
          {requests.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] py-16 text-center text-sm text-neutral-500">
              No incoming team join requests yet.
            </div>
          ) : (
            requests.map((req) => {
              const proj = projects.find((p) => p.id === req.projectId);
              const safePortfolio = sanitizeExternalUrl(req.portfolioUrl);
              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                      <span className="font-semibold text-neutral-900 dark:text-neutral-100">
                        {req.applicantName}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Age {req.applicantAge}, {req.applicantGrade}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-indigo-700 dark:text-indigo-400 font-medium">
                        {req.roleRequested}
                      </span>
                    </div>
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                      Applying to: <span className="text-neutral-800 dark:text-neutral-200 font-medium">{proj?.title || 'Project'}</span>
                    </div>
                    <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {req.pitch}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400">
                      {req.skills && <span>Skills: {req.skills}</span>}
                      {safePortfolio && (
                        <a
                          href={safePortfolio}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-indigo-700 dark:text-indigo-400 underline"
                        >
                          Portfolio link
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {req.status === 'pending' && (isAdmin || (currentUid && proj?.creatorUid === currentUid)) ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onDecideRequest(req.id, 'accepted')}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => onDecideRequest(req.id, 'declined')}
                          className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-3.5 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer"
                        >
                          Decline
                        </button>
                      </>
                    ) : (
                      <span
                        className={`text-xs font-semibold capitalize ${
                          req.status === 'accepted'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : req.status === 'pending'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-neutral-500'
                        }`}
                      >
                        {req.status}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Post Project modal */}
      {showPostModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 glass-panel"
          role="dialog"
          aria-modal="true"
          aria-label="Post a student project"
          onClick={() => setShowPostModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                Launch a Student Project
              </h2>
              <button
                type="button"
                aria-label="Close post project modal"
                onClick={() => setShowPostModal(false)}
                className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-3.5">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Project Title</span>
                <input
                  required
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Solar Air Quality Sensor Network"
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProjectCategory)}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                  >
                    {PROJECT_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Total Team Spots</span>
                  <input
                    type="number"
                    min={2}
                    max={8}
                    value={totalSpots}
                    onChange={(e) => setTotalSpots(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Description</span>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="What are you building and what milestone are you aiming for?"
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">
                  Roles Needed (comma-separated)
                </span>
                <input
                  required
                  type="text"
                  value={rolesText}
                  onChange={(e) => setRolesText(e.target.value)}
                  placeholder="Python Developer, Writer, Graphic Designer"
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Skills & Eligibility</span>
                  <input
                    type="text"
                    value={skillsAndEligibility}
                    onChange={(e) => setSkillsAndEligibility(e.target.value)}
                    placeholder="Ages 14–17 · Python / Figma"
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Weekly Commitment</span>
                  <input
                    type="text"
                    value={weeklyHours}
                    onChange={(e) => setWeeklyHours(e.target.value)}
                    placeholder="4–5 hrs/week"
                    className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                  />
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPostModal(false)}
                  className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-4 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-700 hover:bg-indigo-800 px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Publish Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Join Request modal */}
      {joinProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 glass-panel"
          role="dialog"
          aria-modal="true"
          aria-label={`Apply to join ${joinProject.title}`}
          onClick={() => setJoinProject(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
                  Apply to Join Team
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  {joinProject.title}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close join team modal"
                onClick={() => setJoinProject(null)}
                className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleJoinSubmit} className="mt-4 space-y-3.5">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Role</span>
                <select
                  value={roleRequested}
                  onChange={(e) => setRoleRequested(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                >
                  {joinProject.rolesNeeded.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Short Pitch</span>
                <textarea
                  required
                  rows={3}
                  value={pitch}
                  onChange={(e) => setPitch(e.target.value)}
                  placeholder="Share why you are excited and one thing you can contribute right away..."
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Skills & Tools</span>
                <input
                  type="text"
                  value={skills}
                  onChange={(e) => setSkills(e.target.value)}
                  placeholder="e.g., React, Figma, academic writing"
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Optional Work Link (https)</span>
                <input
                  type="url"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://github.com/..."
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                />
              </label>
              <p className="text-[11px] text-neutral-500">
                Kept private inside Exelsa — no phone numbers or personal emails are exposed.
              </p>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setJoinProject(null)}
                  className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-4 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-indigo-700 hover:bg-indigo-800 px-5 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Submit Request
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Post modal */}
      {reportProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 glass-panel"
          role="dialog"
          aria-modal="true"
          aria-label="Report student project post"
          onClick={() => setReportProject(null)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#12161F] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h2 className="text-base font-semibold text-neutral-900 dark:text-neutral-100">
                Report Post to Admin Studio
              </h2>
              <button
                type="button"
                aria-label="Close report modal"
                onClick={() => setReportProject(null)}
                className="rounded-md p-1 text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
              {reportProject.title}
            </p>
            <form onSubmit={handleReportSubmit} className="mt-4 space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Reason</span>
                <select
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                >
                  <option>Safety concern</option>
                  <option>Personal contact info exposed</option>
                  <option>Spam or misleading</option>
                  <option>Inappropriate content</option>
                  <option>Clarification needed</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Details</span>
                <textarea
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  placeholder="Briefly describe what reviewers should check..."
                  className="mt-1 w-full rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#0B0D11] px-3 py-2 text-sm text-neutral-900 dark:text-neutral-100"
                />
              </label>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReportProject(null)}
                  className="rounded-lg border border-neutral-200 dark:border-neutral-700 px-4 py-2 text-xs font-medium text-neutral-700 dark:text-neutral-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-red-600 hover:bg-red-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  Send Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
