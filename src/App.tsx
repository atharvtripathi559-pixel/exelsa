import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkCheck,
  Columns3,
  Compass,
  LogIn,
  Moon,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  Users,
} from 'lucide-react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import {
  DEFAULT_PROFILE,
  SEED_ADMIN_SETTINGS,
  SEED_OPPORTUNITIES,
  SEED_PROJECTS,
  SEED_TRACKER,
} from './data/seedData';
import {
  advanceScoutTimestampDoc,
  approveReviewQueueItemAdmin,
  createProjectDoc,
  createReportDoc,
  createReviewQueueDoc,
  createTeamRequestDoc,
  decideTeamRequestDoc,
  deleteOpportunityDoc,
  deleteProjectDoc,
  deleteReviewQueueDoc,
  deleteTrackerEntryDoc,
  fetchAccessibleRequests,
  fetchOpportunities,
  fetchProjects,
  fetchReportsAdmin,
  fetchReviewQueueAdmin,
  fetchScoutLogsAdmin,
  fetchScoutSettings,
  fetchTrackerEntries,
  fetchUserProfile,
  resolveReportDoc,
  saveOpportunityDoc,
  saveScoutLogDoc,
  saveScoutSettingsAdmin,
  saveTrackerEntryDoc,
  seedInitialCatalogAdmin,
  updateProjectSpots,
  updateReviewQueueDoc,
  upsertUserProfile,
} from './services/firestoreService';
import type {
  AdminSettings,
  NavView,
  Opportunity,
  PostReport,
  ScoutChatMessage,
  ScoutRunLog,
  ScoutSuggestedOpportunity,
  StudentProfile,
  StudentProject,
  TeamRequest,
  TrackerEntry,
} from './types/exelsa';
import {
  computeMatchScore,
  createDefaultChecklist,
  deduplicateOpportunities,
  isAdminEmail,
  isDailyScoutDue,
  sanitizeExternalUrl,
} from './utils/matching';
import {
  loadCompareIds,
  loadScoutMessages,
  loadTheme,
  saveCompareIds,
  saveScoutMessages,
  saveTheme,
} from './utils/storage';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { PWAInstallButton } from './components/PWAInstallButton';
import { CommandPalette } from './components/CommandPalette';
import { ProfileModal } from './components/ProfileModal';
import { OpportunityDrawer } from './components/OpportunityDrawer';
import { ExploreView } from './components/ExploreView';
import { TrackerView } from './components/TrackerView';
import { CompareView } from './components/CompareView';
import { TeamHubView } from './components/TeamHubView';
import { AIScoutView } from './components/AIScoutView';
import { AdminStudioView } from './components/AdminStudioView';
import { QuickAIWidget } from './components/QuickAIWidget';

function friendlyErrorMessage(err: unknown, fallback: string): string {
  if (!(err instanceof Error)) return fallback;
  try {
    const parsed = JSON.parse(err.message);
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied by Firestore security rules. Check your signed-in Google account.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  return err.message || fallback;
}

export default function App() {
  const [view, setView] = useState<NavView>('explore');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [profileExistsInCloud, setProfileExistsInCloud] = useState(false);

  const [opportunities, setOpportunities] = useState<Opportunity[]>(SEED_OPPORTUNITIES);
  const [reviewQueueItems, setReviewQueueItems] = useState<Opportunity[]>([]);
  const [tracker, setTracker] = useState<TrackerEntry[]>(SEED_TRACKER);
  const [profile, setProfile] = useState<StudentProfile>({ ...DEFAULT_PROFILE, email: '' });
  const [projects, setProjects] = useState<StudentProject[]>(SEED_PROJECTS);
  const [requests, setRequests] = useState<TeamRequest[]>([]);
  const [reports, setReports] = useState<PostReport[]>([]);
  const [scoutLogs, setScoutLogs] = useState<ScoutRunLog[]>([]);
  const [scoutMessages, setScoutMessages] = useState<ScoutChatMessage[]>(() => loadScoutMessages());
  const [adminSettings, setAdminSettings] = useState<AdminSettings>(SEED_ADMIN_SETTINGS);
  const [scoutSettingsLoaded, setScoutSettingsLoaded] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>(() => loadCompareIds());

  const [drawerOppId, setDrawerOppId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);
  const [scoutRunning, setScoutRunning] = useState(false);
  const [scoutError, setScoutError] = useState('');
  const [scoutSummary, setScoutSummary] = useState('');
  const [isSeeding, setIsSeeding] = useState(false);
  const [toast, setToast] = useState('');

  const isOnline = useOnlineStatus();
  const isAdmin = Boolean(
    firebaseUser && firebaseUser.emailVerified && isAdminEmail(firebaseUser.email || '')
  );
  const autoDailyAttempted = useRef(false);
  const scoutRunningRef = useRef(false);

  const flashToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3600);
  }, []);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  // Persist lightweight local preferences/chat cache
  useEffect(() => { saveScoutMessages(scoutMessages); }, [scoutMessages]);
  useEffect(() => { saveCompareIds(compareIds); }, [compareIds]);

  // Guard Admin Studio view strictly behind verified admin account
  useEffect(() => {
    if (view === 'admin' && !isAdmin) {
      setView('explore');
    }
  }, [view, isAdmin]);

  // Global Ctrl/Cmd + K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const hydrateForUser = useCallback(async (user: FirebaseUser | null) => {
    if (!user) {
      setProfileExistsInCloud(false);
      setRequests([]);
      setReports([]);
      setScoutLogs([]);
      setReviewQueueItems([]);
      setScoutSettingsLoaded(false);
      setAdminSettings(SEED_ADMIN_SETTINGS);
      setProfile({ ...DEFAULT_PROFILE, email: '' });
      setTracker(SEED_TRACKER);

      try {
        const [publicOpps, publicProjects, scoutCfg] = await Promise.all([
          fetchOpportunities(false),
          fetchProjects(),
          fetchScoutSettings().catch(() => null),
        ]);
        setOpportunities(publicOpps.length > 0 ? publicOpps : SEED_OPPORTUNITIES);
        setProjects(publicProjects.length > 0 ? publicProjects : SEED_PROJECTS);
        if (scoutCfg) {
          setAdminSettings(scoutCfg);
          setScoutSettingsLoaded(true);
        }
      } catch {
        setOpportunities(SEED_OPPORTUNITIES);
        setProjects(SEED_PROJECTS);
      }
      return;
    }

    const userIsAdmin = Boolean(user.emailVerified && isAdminEmail(user.email || ''));
    try {
      const [existingProfile, cloudOpps, cloudProjects, cloudTracker, scoutCfg] = await Promise.all([
        fetchUserProfile(user.uid),
        fetchOpportunities(userIsAdmin),
        fetchProjects(),
        fetchTrackerEntries(user.uid),
        fetchScoutSettings().catch(() => null),
      ]);

      if (scoutCfg) {
        setAdminSettings(scoutCfg);
        setScoutSettingsLoaded(true);
      } else {
        setScoutSettingsLoaded(false);
      }

      if (existingProfile) {
        setProfile({ ...existingProfile, email: user.email || '' });
        setProfileExistsInCloud(true);
      } else {
        const initial: StudentProfile = {
          ...DEFAULT_PROFILE,
          name: user.displayName || 'Student',
          email: user.email || '',
          onboarded: false,
        };
        setProfile(initial);
        if (user.emailVerified) {
          await upsertUserProfile(user.uid, initial, user.email || '', true);
          setProfileExistsInCloud(true);
        }
      }

      setOpportunities(cloudOpps.length > 0 ? cloudOpps : SEED_OPPORTUNITIES);
      setProjects(cloudProjects.length > 0 ? cloudProjects : SEED_PROJECTS);
      setTracker(cloudTracker);

      if (cloudProjects.length > 0) {
        const accessibleRequests = await fetchAccessibleRequests(user.uid, userIsAdmin, cloudProjects);
        setRequests(accessibleRequests);
      } else {
        setRequests([]);
      }

      if (userIsAdmin) {
        const [queueDocs, logsDocs, reportDocs] = await Promise.all([
          fetchReviewQueueAdmin(),
          fetchScoutLogsAdmin(),
          fetchReportsAdmin(),
        ]);
        setReviewQueueItems(queueDocs);
        setScoutLogs(logsDocs);
        setReports(reportDocs);
      } else {
        setReviewQueueItems([]);
        setReports([]);
        setScoutLogs([]);
      }
    } catch (err) {
      flashToast(friendlyErrorMessage(err, 'Could not sync data from Cloud Firestore.'));
    }
  }, [flashToast]);

  // Listen to Firebase Authentication state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthError('');
      await hydrateForUser(user);
      setAuthReady(true);
    });
    return () => unsub();
  }, [hydrateForUser]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
      flashToast('Signed in with Google.');
    } catch (err: any) {
      if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
        return;
      }
      setAuthError(friendlyErrorMessage(err, 'Google Sign-In failed. Please try again.'));
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setView('explore');
      flashToast('Signed out.');
    } catch (err) {
      flashToast(friendlyErrorMessage(err, 'Sign-out failed.'));
    }
  };

  const requireAuth = useCallback(() => {
    setProfileOpen(true);
    flashToast('Sign in with Google to save your changes to Cloud Firestore.');
  }, [flashToast]);

  // Merge catalog opportunities with any AI Scout snapshot items saved in the student's private tracker
  const resolvedOpportunities = useMemo(() => {
    const byId = new Set(opportunities.map((o) => o.id));
    const extras: Opportunity[] = [];
    for (const entry of tracker) {
      if (!byId.has(entry.opportunityId) && entry.snapshot) {
        const s = entry.snapshot;
        extras.push({
          id: entry.opportunityId,
          title: String(s.title || 'Saved AI Scout Opportunity'),
          organization: String(s.organization || 'External Program'),
          category: (s.category || 'Summer Program') as Opportunity['category'],
          scope: (s.scope || 'Online') as Opportunity['scope'],
          location: String(s.location || 'Online (Global)'),
          deadline: String(s.deadline || '2027-03-15'),
          minAge: Number(s.minAge) || 14,
          maxAge: Number(s.maxAge) || 17,
          cost: (s.cost || 'Free') as Opportunity['cost'],
          costDetails: String(s.costDetails || s.cost || 'Check official page'),
          selectivity: String(s.selectivity || 'See program page'),
          duration: String(s.duration || 'Varies'),
          summary: String(s.summary || 'Discovered via Gemini AI Scout.'),
          eligibility: Array.isArray(s.eligibility) ? s.eligibility : [`Ages ${s.minAge || 14}–${s.maxAge || 17}`],
          benefits: Array.isArray(s.benefits) ? s.benefits : ['Discovered live by Gemini AI Scout'],
          interests: Array.isArray(s.interests) ? s.interests : [],
          applyUrl: String(s.applyUrl || 'https://example.org'),
          source: 'AI Daily Scout',
          status: 'published',
          founderGuide:
            '## Saved from Gemini AI Scout\n\nReview the official application page and deadlines carefully. Use **Generate AI Prep Roadmap** inside My Tracker to build a weekly schedule.',
          createdAt: entry.updatedAt,
        });
      }
    }
    return [...opportunities, ...extras];
  }, [opportunities, tracker]);

  const trackedIds = useMemo(
    () => new Set(tracker.map((entry) => entry.opportunityId)),
    [tracker]
  );

  const drawerOpp = useMemo(
    () => resolvedOpportunities.find((o) => o.id === drawerOppId) || null,
    [resolvedOpportunities, drawerOppId]
  );

  const toggleTrack = async (oppId: string) => {
    if (!firebaseUser) {
      requireAuth();
      return;
    }
    const existing = tracker.find((e) => e.opportunityId === oppId);
    try {
      if (existing) {
        await deleteTrackerEntryDoc(firebaseUser.uid, oppId);
        setTracker((prev) => prev.filter((e) => e.opportunityId !== oppId));
        flashToast('Removed from My Tracker.');
      } else {
        const entry: TrackerEntry = {
          opportunityId: oppId,
          stage: 'Saved',
          checklist: createDefaultChecklist(),
          notes: '',
          updatedAt: new Date().toISOString(),
        };
        await saveTrackerEntryDoc(firebaseUser.uid, entry);
        setTracker((prev) => [entry, ...prev]);
        flashToast('Saved to My Tracker.');
      }
    } catch (err) {
      flashToast(friendlyErrorMessage(err, 'Could not update your tracker.'));
    }
  };

  const toggleCompare = (oppId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(oppId)) return prev.filter((id) => id !== oppId);
      if (prev.length >= 3) {
        flashToast('You can compare up to 3 programs at once.');
        return prev;
      }
      return [...prev, oppId];
    });
  };

  const updateTrackerEntry = async (oppId: string, patch: Partial<TrackerEntry>) => {
    if (!firebaseUser) {
      requireAuth();
      return;
    }
    const current = tracker.find((e) => e.opportunityId === oppId);
    if (!current) return;
    const next: TrackerEntry = {
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    setTracker((prev) => prev.map((entry) => (entry.opportunityId === oppId ? next : entry)));
    try {
      await saveTrackerEntryDoc(firebaseUser.uid, next);
    } catch (err) {
      setTracker((prev) => prev.map((entry) => (entry.opportunityId === oppId ? current : entry)));
      flashToast(friendlyErrorMessage(err, 'Failed to sync tracker update.'));
    }
  };

  const removeTrackerEntry = async (oppId: string) => {
    if (!firebaseUser) {
      requireAuth();
      return;
    }
    try {
      await deleteTrackerEntryDoc(firebaseUser.uid, oppId);
      setTracker((prev) => prev.filter((e) => e.opportunityId !== oppId));
      flashToast('Application removed from tracker.');
    } catch (err) {
      flashToast(friendlyErrorMessage(err, 'Could not remove tracker item.'));
    }
  };

  const handleSaveProfile = async (next: StudentProfile) => {
    if (!firebaseUser) {
      setProfile({ ...next, email: '' });
      flashToast('Profile updated locally. Sign in with Google to sync.');
      return;
    }
    await upsertUserProfile(
      firebaseUser.uid,
      next,
      firebaseUser.email || '',
      !profileExistsInCloud
    );
    setProfileExistsInCloud(true);
    setProfile({ ...next, email: firebaseUser.email || '' });
    flashToast('Profile saved to Cloud Firestore — Match % recalculated.');
  };

  const handleCreateProject = async (
    proj: Omit<StudentProject, 'id' | 'createdAt' | 'filledSpots'>
  ) => {
    if (!firebaseUser) {
      requireAuth();
      return;
    }
    const created: StudentProject = {
      ...proj,
      id: `proj-${Date.now()}`,
      creatorUid: firebaseUser.uid,
      filledSpots: 1,
      createdAt: new Date().toISOString(),
    };
    try {
      await createProjectDoc(firebaseUser.uid, created);
      setProjects((prev) => [created, ...prev]);
    } catch (err) {
      flashToast(friendlyErrorMessage(err, 'Could not publish project.'));
    }
  };

  const handleSubmitRequest = async (
    req: Omit<TeamRequest, 'id' | 'status' | 'createdAt'>
  ) => {
    if (!firebaseUser) {
      requireAuth();
      return;
    }
    const created: TeamRequest = {
      ...req,
      id: `req-${Date.now()}`,
      applicantUid: firebaseUser.uid,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    try {
      await createTeamRequestDoc(firebaseUser.uid, created);
      setRequests((prev) => [created, ...prev]);
    } catch (err) {
      flashToast(friendlyErrorMessage(err, 'Could not submit team join request.'));
    }
  };

  const handleDecideRequest = async (requestId: string, decision: 'accepted' | 'declined') => {
    if (!firebaseUser) {
      requireAuth();
      return;
    }
    const target = requests.find((r) => r.id === requestId);
    if (!target || target.status !== 'pending') return;

    try {
      await decideTeamRequestDoc(target.projectId, requestId, decision);
      setRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: decision } : r))
      );
      if (decision === 'accepted') {
        const proj = projects.find((p) => p.id === target.projectId);
        if (proj && proj.filledSpots < proj.totalSpots) {
          const nextFilled = proj.filledSpots + 1;
          await updateProjectSpots(proj.id, nextFilled);
          setProjects((prev) =>
            prev.map((p) => (p.id === proj.id ? { ...p, filledSpots: nextFilled } : p))
          );
        }
        flashToast(`Accepted ${target.applicantName} onto the team.`);
      } else {
        flashToast(`Declined request from ${target.applicantName}.`);
      }
    } catch (err) {
      flashToast(friendlyErrorMessage(err, 'Could not update team request.'));
    }
  };

  const handleReportPost = async (project: StudentProject, reason: string, details: string) => {
    if (!firebaseUser) {
      requireAuth();
      return;
    }
    const report: PostReport = {
      id: `rep-${Date.now()}`,
      projectId: project.id,
      projectTitle: project.title,
      reason,
      details,
      reporterUid: firebaseUser.uid,
      reportedBy: profile.name || 'Student',
      createdAt: new Date().toISOString(),
      resolved: false,
    };
    try {
      await createReportDoc(firebaseUser.uid, report);
      if (isAdmin) {
        setReports((prev) => [report, ...prev]);
      }
    } catch (err) {
      flashToast(friendlyErrorMessage(err, 'Could not send report.'));
    }
  };

  const handleSendScoutMessage = async (text: string) => {
    const userMsg: ScoutChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString(),
    };
    setScoutMessages((prev) => [...prev, userMsg]);
    setChatLoading(true);
    try {
      const historyPayload = scoutMessages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));
      const res = await fetch('/api/scout/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text, profile, history: historyPayload }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gemini AI Scout could not respond.');
      }
      const botMsg: ScoutChatMessage = {
        id: `msg-a-${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        sources: data.sources,
        opportunities: data.opportunities,
        timestamp: new Date().toISOString(),
      };
      setScoutMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      const errMsg: ScoutChatMessage = {
        id: `msg-e-${Date.now()}`,
        role: 'assistant',
        content: err instanceof Error ? err.message : 'Unable to reach Gemini AI Scout.',
        timestamp: new Date().toISOString(),
        isError: true,
      };
      setScoutMessages((prev) => [...prev, errMsg]);
    } finally {
      setChatLoading(false);
    }
  };

  // Store AI Scout discoveries privately in the student's tracker snapshot (only admin writes to /opportunities)
  const handleSaveSuggestedOpportunity = async (item: ScoutSuggestedOpportunity) => {
    if (!firebaseUser) {
      requireAuth();
      return;
    }
    const existing = opportunities.find(
      (o) =>
        o.title.toLowerCase() === item.title.toLowerCase() &&
        o.organization.toLowerCase() === item.organization.toLowerCase()
    );
    if (existing) {
      if (!trackedIds.has(existing.id)) {
        await toggleTrack(existing.id);
      } else {
        flashToast('Already saved in My Tracker.');
      }
      return;
    }

    const oppId = `opp-scout-${Date.now()}`;
    const safeUrl = sanitizeExternalUrl(item.officialUrl || item.applyUrl) || 'https://example.org';
    const costVal = item.costType || item.cost || 'Free';
    const snapshot: Partial<Opportunity> = {
      title: item.title,
      organization: item.organization,
      category: item.category,
      scope: item.scope,
      location: item.location || 'Online (Global)',
      deadline: item.deadline,
      minAge: item.minAge || 14,
      maxAge: item.maxAge || 17,
      cost: costVal,
      costDetails: item.costDetails || costVal || 'Check official website',
      duration: item.duration || 'Varies',
      summary: item.summary,
      interests: item.interests && item.interests.length ? item.interests : profile.interests.slice(0, 2),
      applyUrl: safeUrl,
      source: 'AI Daily Scout',
    };

    const entry: TrackerEntry = {
      opportunityId: oppId,
      stage: 'Saved',
      checklist: createDefaultChecklist(),
      notes: item.applicationTips
        ? `AI Scout tip: ${item.applicationTips}`
        : 'Discovered via Gemini AI Scout.',
      snapshot,
      updatedAt: new Date().toISOString(),
    };
    try {
      await saveTrackerEntryDoc(firebaseUser.uid, entry);
      setTracker((prev) => [entry, ...prev]);
      flashToast(`Saved "${item.title}" to My Tracker.`);
    } catch (err) {
      flashToast(friendlyErrorMessage(err, 'Could not save AI discovery to tracker.'));
    }
  };

  const runDailyScout = useCallback(async (trigger: 'manual' | 'auto_daily' = 'manual') => {
    if (!firebaseUser || !firebaseUser.emailVerified) return;
    if (trigger === 'manual' && !isAdmin) return;
    if (scoutRunningRef.current) return;

    scoutRunningRef.current = true;
    setScoutRunning(true);
    setScoutError('');
    setScoutSummary('');

    try {
      const existingPool = isAdmin ? [...opportunities, ...reviewQueueItems] : opportunities;
      const res = await fetch('/api/scout-opportunities', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          location: 'India & Global',
          existingTitles: existingPool.map((o) => o.title),
          existingUrls: existingPool.map((o) => o.officialUrl || o.applyUrl),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Daily Gemini AI Scout failed.');
      }

      const freshList = deduplicateOpportunities(existingPool, data.opportunities || []);
      const publishLive = adminSettings.autoPublish;
      const targetStatus = publishLive ? 'published' : 'review_queue';
      const nowMs = Date.now();

      const created: Opportunity[] = freshList.map((item: any, idx: number) => {
        const safeUrl = sanitizeExternalUrl(item.officialUrl || item.applyUrl) || 'https://example.org';
        const costVal = item.costType || item.cost || 'Free';
        const tipsBlock = item.applicationTips
          ? `\n\n### Quick Application Tips\n${item.applicationTips}`
          : '';
        return {
          id: `opp-daily-${nowMs}-${idx}`,
          title: item.title,
          organization: item.organization,
          category: item.category,
          scope: item.scope,
          location: item.location || 'Online (Global)',
          deadline: item.deadline,
          minAge: item.minAge || 14,
          maxAge: item.maxAge || 17,
          cost: costVal,
          costDetails: item.costDetails || costVal,
          selectivity: item.selectivity || 'Selective',
          duration: item.duration || 'Varies',
          summary: item.summary,
          applicationTips: item.applicationTips || undefined,
          eligibility: [`Ages ${item.minAge || 14}–${item.maxAge || 17}`],
          benefits: ['Discovered via Exelsa AI Daily Scout'],
          interests: item.interests || [],
          applyUrl: safeUrl,
          officialUrl: safeUrl,
          source: 'AI Daily Scout',
          status: targetStatus,
          founderGuide: `## Exelsa AI Daily Scout Notes\n\n*Pending founder annotations.* Verify deadlines and scholarship requirements on the official page.${tipsBlock}`,
          createdAt: new Date().toISOString(),
        };
      });

      // 1. Insert new unique docs first (before advancing lastScoutRunAt lock timestamp)
      for (const opp of created) {
        if (publishLive) {
          await saveOpportunityDoc(opp, true);
        } else {
          await createReviewQueueDoc(opp);
        }
      }

      if (created.length > 0) {
        if (publishLive) {
          setOpportunities((prev) => [...created, ...prev]);
        } else if (isAdmin) {
          setReviewQueueItems((prev) => [...created, ...prev]);
        }
      }

      // 2. Write run log to ai_scout_logs
      const nowIso = new Date().toISOString();
      const summaryText = `Found ${data.foundCount || 0} opportunities via Tavily live search & Gemini; added ${created.length} unique upcoming listing(s) to ${publishLive ? 'Live Explore' : 'AI Review Queue'}.`;
      const newLog: ScoutRunLog = {
        id: `log-${nowMs}`,
        timestamp: nowIso,
        trigger,
        foundCount: data.foundCount || 0,
        addedCount: created.length,
        mode: publishLive ? 'auto_publish' : 'review_queue',
        summary: summaryText,
        status: 'success',
      };
      await saveScoutLogDoc(newLog);
      if (isAdmin) {
        setScoutLogs((prev) => [newLog, ...prev]);
      }

      // 3. Advance lastScoutRun timestamp last to seal the 24-hour window
      const nextSettings: AdminSettings = { ...adminSettings, lastScoutRun: nowIso };
      if (isAdmin) {
        await saveScoutSettingsAdmin(nextSettings, true);
      } else {
        await advanceScoutTimestampDoc(nowIso);
      }
      setAdminSettings(nextSettings);

      if (trigger === 'manual') {
        setScoutSummary(summaryText);
        flashToast(`AI Scout added ${created.length} new listing(s).`);
      }
    } catch (err) {
      const message = friendlyErrorMessage(err, 'Scout run failed.');
      setScoutError(message);
      const errLog: ScoutRunLog = {
        id: `log-err-${Date.now()}`,
        timestamp: new Date().toISOString(),
        trigger,
        foundCount: 0,
        addedCount: 0,
        mode: adminSettings.autoPublish ? 'auto_publish' : 'review_queue',
        summary: message,
        status: 'error',
      };
      try {
        await saveScoutLogDoc(errLog);
      } catch {
        // Ignore secondary log write failure
      }
      if (isAdmin) {
        setScoutLogs((prev) => [errLog, ...prev]);
      }
    } finally {
      scoutRunningRef.current = false;
      setScoutRunning(false);
    }
  }, [firebaseUser, isAdmin, opportunities, reviewQueueItems, adminSettings, flashToast]);

  // Automatic 24-hour self-updating scout trigger (runs once per load when >24h stale in app_settings/scout)
  useEffect(() => {
    if (!authReady || !firebaseUser?.emailVerified || !scoutSettingsLoaded) return;
    if (autoDailyAttempted.current || scoutRunningRef.current) return;
    if (!isDailyScoutDue(adminSettings.lastScoutRun)) return;

    autoDailyAttempted.current = true;
    fetch('/api/health')
      .then((r) => r.json())
      .then((health) => {
        if (health?.hasGeminiKey && health?.hasTavilyKey) {
          void runDailyScout('auto_daily');
        }
      })
      .catch(() => {
        // Ignore offline/health check errors on boot
      });
  }, [authReady, firebaseUser, scoutSettingsLoaded, adminSettings.lastScoutRun, runDailyScout]);

  const handleSeedCatalog = async () => {
    if (!firebaseUser || !isAdmin) return;
    setIsSeeding(true);
    try {
      await seedInitialCatalogAdmin(firebaseUser.uid, SEED_OPPORTUNITIES, SEED_PROJECTS);
      if (!scoutSettingsLoaded) {
        const initSettings: AdminSettings = { autoPublish: true, lastScoutRun: null };
        await saveScoutSettingsAdmin(initSettings, false);
        setAdminSettings(initSettings);
        setScoutSettingsLoaded(true);
      }
      const [opps, projs] = await Promise.all([fetchOpportunities(true), fetchProjects()]);
      setOpportunities(opps);
      setProjects(projs);
      flashToast('Seeded 8 opportunities, 3 student projects, and app_settings/scout.');
    } catch (err) {
      flashToast(friendlyErrorMessage(err, 'Could not seed starter catalog.'));
    } finally {
      setIsSeeding(false);
    }
  };

  const navItems: Array<{
    id: NavView;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    badge?: number;
  }> = [
    { id: 'explore', label: 'Explore Opportunities', shortLabel: 'Explore', icon: <Compass className="w-4 h-4" /> },
    { id: 'tracker', label: 'My Tracker', shortLabel: 'Tracker', icon: <BookmarkCheck className="w-4 h-4" />, badge: tracker.length },
    { id: 'team', label: 'Team & Project Hub', shortLabel: 'Teams', icon: <Users className="w-4 h-4" /> },
    { id: 'compare', label: 'Compare Programs', shortLabel: 'Compare', icon: <Columns3 className="w-4 h-4" />, badge: compareIds.length || undefined },
    { id: 'scout', label: 'Gemini AI Scout', shortLabel: 'AI Scout', icon: <Sparkles className="w-4 h-4" /> },
  ];

  if (isAdmin) {
    navItems.push({
      id: 'admin',
      label: 'Admin Studio',
      shortLabel: 'Admin',
      icon: <ShieldCheck className="w-4 h-4" />,
    });
  }

  const activeTitle = navItems.find((n) => n.id === view)?.label || 'Explore Opportunities';

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] text-[#111827] dark:bg-[#0B0D11] dark:text-[#F3F4F6]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-[#0F131A]">
        <div className="px-5 py-5 border-b border-neutral-100 dark:border-neutral-800/80">
          <div className="flex items-center gap-2.5">
            <img
              src="/icon.svg"
              alt="Exelsa"
              className="h-7 w-7 rounded-lg shrink-0"
            />
            <div>
              <div className="text-base font-bold tracking-tight text-neutral-900 dark:text-neutral-100 leading-none">
                Exelsa
              </div>
              <div className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400 leading-none">
                Discover. Collaborate. Launch.
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1" aria-label="Primary navigation">
          {navItems.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-200'
                    : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800/60 hover:text-neutral-900 dark:hover:text-neutral-100'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className={active ? 'text-indigo-700 dark:text-indigo-400' : 'text-neutral-400'}>
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400 tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-neutral-100 dark:border-neutral-800/80 space-y-2.5">
          <PWAInstallButton />

          {!firebaseUser && authReady && (
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-neutral-900 hover:bg-neutral-800 dark:bg-white dark:hover:bg-neutral-200 dark:text-neutral-900 px-3 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              Sign in with Google
            </button>
          )}

          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="w-full flex items-center justify-between gap-2 rounded-lg border border-neutral-200 dark:border-neutral-800 p-2.5 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-8 w-8 rounded-full bg-indigo-100 dark:bg-indigo-950 flex items-center justify-center text-indigo-800 dark:text-indigo-300 shrink-0">
                <User className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                  {firebaseUser ? profile.name : 'Guest Preview'}
                </div>
                <div className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate">
                  {firebaseUser
                    ? `Age ${profile.age} · ${isAdmin ? 'Admin' : profile.grade}`
                    : 'Profile & Google Sign-In'}
                </div>
              </div>
            </div>
          </button>

          <div className="rounded-lg border border-neutral-100 dark:border-neutral-800/80 bg-neutral-50/70 dark:bg-[#0B0D11]/60 px-2.5 py-2 text-center">
            <p className="text-[11px] leading-snug text-neutral-500 dark:text-neutral-400">
              Built by{' '}
              <span className="font-semibold text-neutral-700 dark:text-neutral-200 whitespace-nowrap">
                Atharv Tripathi
              </span>
              <br />
              &amp;{' '}
              <span className="font-medium text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
                Google AI Studio
              </span>
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Sticky Top Bar */}
        <header className="sticky top-0 z-30 h-14 border-b border-neutral-200 dark:border-neutral-800 bg-white/90 dark:bg-[#0B0D11]/90 backdrop-blur px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/icon.svg"
              alt="Exelsa"
              className="h-6 w-6 rounded-md lg:hidden shrink-0"
            />
            <span className="text-sm font-semibold text-neutral-900 dark:text-neutral-100 truncate whitespace-nowrap">
              {activeTitle}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open quick search command palette"
              className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/80 dark:bg-[#12161F] px-3 py-1.5 text-xs text-neutral-500 dark:text-neutral-400 hover:border-neutral-300 dark:hover:border-neutral-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Quick search…</span>
              <span className="hidden sm:inline font-mono text-[10px] border border-neutral-200 dark:border-neutral-700 rounded px-1 py-0.5 text-neutral-400">
                Ctrl K
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              className="rounded-lg border border-neutral-200 dark:border-neutral-800 p-2 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              {theme === 'light' ? (
                <Moon className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              aria-label="Open student profile"
              className="lg:hidden rounded-lg border border-neutral-200 dark:border-neutral-800 p-2 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              <User className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Viewport content */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-10">
          {view === 'explore' && (
            <ExploreView
              opportunities={opportunities}
              profile={profile}
              trackedIds={trackedIds}
              compareIds={compareIds}
              onOpenDrawer={(opp) => setDrawerOppId(opp.id)}
              onToggleTrack={(id) => void toggleTrack(id)}
              onToggleCompare={toggleCompare}
              onOpenCompare={() => setView('compare')}
              onOpenProfile={() => setProfileOpen(true)}
              onOpenScout={() => setView('scout')}
            />
          )}

          {view === 'tracker' && (
            <TrackerView
              tracker={tracker}
              opportunities={resolvedOpportunities}
              profile={profile}
              onUpdateEntry={(id, patch) => void updateTrackerEntry(id, patch)}
              onRemoveEntry={(id) => void removeTrackerEntry(id)}
              onOpenDrawer={(opp) => setDrawerOppId(opp.id)}
              onGoExplore={() => setView('explore')}
            />
          )}

          {view === 'team' && (
            <TeamHubView
              projects={projects}
              requests={requests}
              profile={profile}
              isSignedIn={Boolean(firebaseUser)}
              currentUid={firebaseUser?.uid || null}
              isAdmin={isAdmin}
              onRequireAuth={requireAuth}
              onCreateProject={(p) => void handleCreateProject(p)}
              onSubmitRequest={(r) => void handleSubmitRequest(r)}
              onDecideRequest={(id, decision) => void handleDecideRequest(id, decision)}
              onReportPost={(proj, reason, details) => void handleReportPost(proj, reason, details)}
            />
          )}

          {view === 'compare' && (
            <CompareView
              compareIds={compareIds}
              opportunities={resolvedOpportunities}
              profile={profile}
              onRemoveCompare={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
              onAddCompare={toggleCompare}
              onOpenDrawer={(opp) => setDrawerOppId(opp.id)}
              onGoExplore={() => setView('explore')}
            />
          )}

          {view === 'scout' && (
            <AIScoutView
              messages={scoutMessages}
              profile={profile}
              onSendMessage={handleSendScoutMessage}
              onSaveSuggested={(item) => void handleSaveSuggestedOpportunity(item)}
              onClearChat={() => setScoutMessages([])}
              isLoading={chatLoading}
            />
          )}

          {view === 'admin' && isAdmin && (
            <AdminStudioView
              opportunities={opportunities}
              reviewQueueItems={reviewQueueItems}
              projects={projects}
              reports={reports}
              scoutLogs={scoutLogs}
              settings={adminSettings}
              isScoutRunning={scoutRunning}
              scoutError={scoutError}
              scoutSummary={scoutSummary}
              isSeeding={isSeeding}
              onSeedCatalog={handleSeedCatalog}
              onRunDailyScout={() => runDailyScout('manual')}
              onUpdateSettings={async (patch) => {
                const next = { ...adminSettings, ...patch };
                setAdminSettings(next);
                try {
                  await saveScoutSettingsAdmin(next, false);
                  setScoutSettingsLoaded(true);
                  flashToast('Admin AI settings saved to app_settings/scout.');
                } catch (err) {
                  setAdminSettings(adminSettings);
                  flashToast(friendlyErrorMessage(err, 'Could not update AI settings.'));
                }
              }}
              onSaveOpportunity={async (opp) => {
                const inQueue = reviewQueueItems.some((q) => q.id === opp.id);
                if (inQueue) {
                  try {
                    await updateReviewQueueDoc(opp);
                    setReviewQueueItems((prev) => prev.map((q) => (q.id === opp.id ? opp : q)));
                    flashToast('Queued item updated in ai_review_queue.');
                  } catch (err) {
                    flashToast(friendlyErrorMessage(err, 'Could not update queued item.'));
                  }
                  return;
                }
                const isNew = !opportunities.some((o) => o.id === opp.id);
                try {
                  await saveOpportunityDoc(opp, isNew);
                  setOpportunities((prev) =>
                    isNew ? [opp, ...prev] : prev.map((o) => (o.id === opp.id ? opp : o))
                  );
                  flashToast('Opportunity saved to Cloud Firestore.');
                } catch (err) {
                  flashToast(friendlyErrorMessage(err, 'Could not save opportunity.'));
                }
              }}
              onDeleteOpportunity={async (id) => {
                try {
                  await deleteOpportunityDoc(id);
                  setOpportunities((prev) => prev.filter((o) => o.id !== id));
                  setTracker((prev) => prev.filter((e) => e.opportunityId !== id));
                  setCompareIds((prev) => prev.filter((c) => c !== id));
                  flashToast('Opportunity removed.');
                } catch (err) {
                  flashToast(friendlyErrorMessage(err, 'Could not remove opportunity.'));
                }
              }}
              onApproveReviewItem={async (opp) => {
                try {
                  const published = await approveReviewQueueItemAdmin(opp);
                  setReviewQueueItems((prev) => prev.filter((q) => q.id !== opp.id));
                  setOpportunities((prev) => [published, ...prev]);
                  flashToast('Approved and published live to Explore.');
                } catch (err) {
                  flashToast(friendlyErrorMessage(err, 'Could not approve queued item.'));
                }
              }}
              onRejectReviewItem={async (id) => {
                try {
                  await deleteReviewQueueDoc(id);
                  setReviewQueueItems((prev) => prev.filter((q) => q.id !== id));
                  flashToast('Rejected and removed from ai_review_queue.');
                } catch (err) {
                  flashToast(friendlyErrorMessage(err, 'Could not reject queued item.'));
                }
              }}
              onResolveReport={async (reportId) => {
                try {
                  await resolveReportDoc(reportId);
                  setReports((prev) =>
                    prev.map((r) => (r.id === reportId ? { ...r, resolved: true } : r))
                  );
                } catch (err) {
                  flashToast(friendlyErrorMessage(err, 'Could not resolve report.'));
                }
              }}
              onDeleteProject={async (projectId) => {
                try {
                  await deleteProjectDoc(projectId);
                  setProjects((prev) => prev.filter((p) => p.id !== projectId));
                  setRequests((prev) => prev.filter((r) => r.projectId !== projectId));
                  flashToast('Project removed from Team Hub.');
                } catch (err) {
                  flashToast(friendlyErrorMessage(err, 'Could not remove project.'));
                }
              }}
            />
          )}
        </main>

        {/* Global Footer */}
        <footer className="mt-auto border-t border-neutral-200/80 dark:border-neutral-800/80 bg-white/70 dark:bg-[#0F131A]/70 backdrop-blur px-4 sm:px-6 lg:px-8 py-5 pb-36 lg:pb-6">
          <div
            className={`w-full max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 ${
              view !== 'scout' ? 'sm:pr-36' : ''
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-indigo-600 dark:bg-indigo-400" aria-hidden="true" />
              <span className="font-semibold text-neutral-800 dark:text-neutral-200">Exelsa</span>
              <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">·</span>
              <span>Discover. Collaborate. Launch.</span>
            </div>
            <p className="text-center sm:text-right">
              Built by{' '}
              <span className="font-semibold text-neutral-800 dark:text-neutral-200 whitespace-nowrap">
                Atharv Tripathi
              </span>{' '}
              &amp;{' '}
              <span className="font-medium text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
                Google AI Studio
              </span>
            </p>
          </div>
        </footer>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-16 border-t border-neutral-200 dark:border-neutral-800 bg-white/95 dark:bg-[#0F131A]/95 backdrop-blur flex items-center justify-around px-1"
      >
        {navItems.slice(0, isAdmin ? 6 : 5).map((item) => {
          const active = view === item.id;
          return (
            <button
              key={`mob-${item.id}`}
              type="button"
              onClick={() => setView(item.id)}
              className={`flex flex-col items-center justify-center gap-1 min-w-[52px] h-full text-[10px] font-medium transition-colors cursor-pointer ${
                active
                  ? 'text-indigo-700 dark:text-indigo-400'
                  : 'text-neutral-500 dark:text-neutral-400'
              }`}
            >
              {item.icon}
              <span className="whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Floating Quick-Ask AI Widget */}
      {view !== 'scout' && (
        <QuickAIWidget
          messages={scoutMessages}
          isLoading={chatLoading}
          onSendMessage={handleSendScoutMessage}
          onOpenFullScout={() => setView('scout')}
        />
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 left-4 lg:bottom-6 z-50 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-lg">
          Offline Mode — Using cached Exelsa data
        </div>
      )}

      {/* Subtle Toast */}
      {toast && (
        <div className="fixed top-16 right-4 z-50 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-[#12161F] px-4 py-2 text-xs font-medium text-neutral-900 dark:text-neutral-100 shadow-lg max-w-sm">
          {toast}
        </div>
      )}

      {/* Slide-over Opportunity Drawer */}
      <OpportunityDrawer
        opportunity={drawerOpp}
        matchScore={drawerOpp ? computeMatchScore(drawerOpp, profile) : 0}
        isTracked={drawerOpp ? trackedIds.has(drawerOpp.id) : false}
        isCompared={drawerOpp ? compareIds.includes(drawerOpp.id) : false}
        onClose={() => setDrawerOppId(null)}
        onToggleTrack={(id) => void toggleTrack(id)}
        onToggleCompare={toggleCompare}
      />

      {/* Global Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        opportunities={resolvedOpportunities}
        projects={projects}
        tracker={tracker}
        isAdmin={isAdmin}
        onSelectOpportunity={(opp) => setDrawerOppId(opp.id)}
        onNavigate={(nextView) => setView(nextView)}
      />

      {/* Student Profile & Account Modal */}
      <ProfileModal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        profile={profile}
        firebaseUser={firebaseUser}
        authReady={authReady}
        authError={authError}
        onGoogleSignIn={handleGoogleSignIn}
        onSignOut={handleSignOut}
        onSave={handleSaveProfile}
      />
    </div>
  );
}
