import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AdminSettings,
  Opportunity,
  PostReport,
  ScoutRunLog,
  StudentProfile,
  StudentProject,
  TeamRequest,
  TrackerEntry,
} from '../types/exelsa';
import { sanitizeExternalUrl } from '../utils/matching';

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return new Date().toISOString();
}

function clampStr(val: string | undefined | null, max: number): string {
  return (val || '').trim().slice(0, max);
}

function safeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || `id-${Date.now()}`;
}

export async function fetchUserProfile(uid: string): Promise<StudentProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      name: String(d.name || 'Student'),
      email: String(d.email || ''),
      age: Number(d.age) || 15,
      grade: String(d.grade || '10th Grade'),
      city: String(d.city || ''),
      country: String(d.country || ''),
      interests: Array.isArray(d.interests) ? d.interests.slice(0, 6).map(String) : [],
      needsFinancialAid: Boolean(d.needsFinancialAid),
      onboarded: Boolean(d.onboarded),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function upsertUserProfile(
  uid: string,
  profile: StudentProfile,
  verifiedEmail: string,
  isNew: boolean
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const payload = {
      name: clampStr(profile.name, 80) || 'Student',
      email: clampStr(verifiedEmail, 120),
      age: Math.max(14, Math.min(17, Math.round(profile.age))),
      grade: clampStr(profile.grade, 40) || '10th Grade',
      city: clampStr(profile.city, 60),
      country: clampStr(profile.country, 60),
      interests: profile.interests.slice(0, 6).map((s) => clampStr(s, 80)),
      needsFinancialAid: Boolean(profile.needsFinancialAid),
      onboarded: Boolean(profile.onboarded),
      updatedAt: serverTimestamp(),
    };
    if (isNew) {
      await setDoc(ref, { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function fetchOpportunities(isAdmin: boolean): Promise<Opportunity[]> {
  const path = 'opportunities';
  try {
    const q = isAdmin
      ? query(collection(db, path), limit(100))
      : query(collection(db, path), where('status', '==', 'published'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: String(d.id || docSnap.id),
        title: String(d.title || ''),
        organization: String(d.organization || ''),
        category: d.category,
        scope: d.scope,
        location: String(d.location || ''),
        deadline: String(d.deadline || '2027-03-01'),
        minAge: Number(d.minAge) || 14,
        maxAge: Number(d.maxAge) || 17,
        cost: d.cost,
        costDetails: String(d.costDetails || ''),
        selectivity: String(d.selectivity || 'Selective'),
        duration: String(d.duration || ''),
        summary: String(d.summary || ''),
        eligibility: Array.isArray(d.eligibility) ? d.eligibility.map(String) : [],
        benefits: Array.isArray(d.benefits) ? d.benefits.map(String) : [],
        interests: Array.isArray(d.interests) ? d.interests.map(String) : [],
        applyUrl: String(d.applyUrl || d.officialUrl || 'https://example.org'),
        officialUrl: d.officialUrl ? String(d.officialUrl) : String(d.applyUrl || ''),
        applicationTips: d.applicationTips ? String(d.applicationTips) : undefined,
        source: d.source === 'AI Daily Scout' ? 'AI Daily Scout' : 'Founder Curated',
        status: d.status === 'review_queue' ? 'review_queue' : 'published',
        founderGuide: String(d.founderGuide || ''),
        bannerImage: d.bannerImage ? String(d.bannerImage) : undefined,
        createdAt: toIsoString(d.createdAt),
      } as Opportunity;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

function buildOpportunityWritePayload(opp: Opportunity, id: string): Record<string, unknown> {
  const safeUrl = sanitizeExternalUrl(opp.officialUrl || opp.applyUrl) || 'https://example.org';
  const base: Record<string, unknown> = {
    title: clampStr(opp.title, 140),
    organization: clampStr(opp.organization, 120),
    category: opp.category,
    scope: opp.scope,
    location: clampStr(opp.location, 100) || 'Online',
    deadline: /^\d{4}-\d{2}-\d{2}$/.test(opp.deadline) ? opp.deadline : '2027-03-15',
    minAge: Math.max(13, Math.min(18, Math.round(opp.minAge))),
    maxAge: Math.max(Math.max(13, Math.round(opp.minAge)), Math.min(18, Math.round(opp.maxAge))),
    cost: opp.cost,
    costDetails: clampStr(opp.costDetails, 250),
    selectivity: clampStr(opp.selectivity, 80),
    duration: clampStr(opp.duration, 80),
    summary: clampStr(opp.summary, 600),
    eligibility: (opp.eligibility || []).slice(0, 15).map((s) => clampStr(s, 200)),
    benefits: (opp.benefits || []).slice(0, 15).map((s) => clampStr(s, 200)),
    interests: (opp.interests || []).slice(0, 10).map((s) => clampStr(s, 100)),
    applyUrl: clampStr(safeUrl, 500),
    officialUrl: clampStr(safeUrl, 500),
    source: opp.source,
    status: opp.status,
    founderGuide: (opp.founderGuide || '').slice(0, 15000),
    updatedAt: serverTimestamp(),
  };
  if (opp.applicationTips) {
    base.applicationTips = clampStr(opp.applicationTips, 600);
  }
  if (opp.bannerImage) {
    base.bannerImage = clampStr(opp.bannerImage, 300);
  }
  void id;
  return base;
}

export async function saveOpportunityDoc(opp: Opportunity, isNew: boolean): Promise<void> {
  const id = safeId(opp.id);
  const path = `opportunities/${id}`;
  try {
    const base = buildOpportunityWritePayload(opp, id);
    const ref = doc(db, 'opportunities', id);
    if (isNew) {
      await setDoc(ref, {
        ...base,
        id,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, base);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function fetchReviewQueueAdmin(): Promise<Opportunity[]> {
  const path = 'ai_review_queue';
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: String(d.id || docSnap.id),
        title: String(d.title || ''),
        organization: String(d.organization || ''),
        category: d.category,
        scope: d.scope,
        location: String(d.location || ''),
        deadline: String(d.deadline || '2027-03-01'),
        minAge: Number(d.minAge) || 14,
        maxAge: Number(d.maxAge) || 17,
        cost: d.cost,
        costDetails: String(d.costDetails || ''),
        selectivity: String(d.selectivity || 'Selective'),
        duration: String(d.duration || ''),
        summary: String(d.summary || ''),
        eligibility: Array.isArray(d.eligibility) ? d.eligibility.map(String) : [],
        benefits: Array.isArray(d.benefits) ? d.benefits.map(String) : [],
        interests: Array.isArray(d.interests) ? d.interests.map(String) : [],
        applyUrl: String(d.applyUrl || d.officialUrl || 'https://example.org'),
        officialUrl: d.officialUrl ? String(d.officialUrl) : String(d.applyUrl || ''),
        applicationTips: d.applicationTips ? String(d.applicationTips) : undefined,
        source: 'AI Daily Scout',
        status: 'review_queue',
        founderGuide: String(d.founderGuide || ''),
        bannerImage: d.bannerImage ? String(d.bannerImage) : undefined,
        createdAt: toIsoString(d.createdAt),
      } as Opportunity;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createReviewQueueDoc(opp: Opportunity): Promise<void> {
  const id = safeId(opp.id);
  const path = `ai_review_queue/${id}`;
  try {
    const queued: Opportunity = { ...opp, source: 'AI Daily Scout', status: 'review_queue' };
    const base = buildOpportunityWritePayload(queued, id);
    await setDoc(doc(db, 'ai_review_queue', id), {
      ...base,
      id,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateReviewQueueDoc(opp: Opportunity): Promise<void> {
  const id = safeId(opp.id);
  const path = `ai_review_queue/${id}`;
  try {
    const queued: Opportunity = { ...opp, source: 'AI Daily Scout', status: 'review_queue' };
    const base = buildOpportunityWritePayload(queued, id);
    await updateDoc(doc(db, 'ai_review_queue', id), base);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteReviewQueueDoc(id: string): Promise<void> {
  const cleanId = safeId(id);
  const path = `ai_review_queue/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'ai_review_queue', cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function approveReviewQueueItemAdmin(opp: Opportunity): Promise<Opportunity> {
  const id = safeId(opp.id);
  const published: Opportunity = { ...opp, id, status: 'published', source: 'AI Daily Scout' };
  const batch = writeBatch(db);
  try {
    batch.set(doc(db, 'opportunities', id), {
      ...buildOpportunityWritePayload(published, id),
      id,
      createdAt: serverTimestamp(),
    });
    batch.delete(doc(db, 'ai_review_queue', id));
    await batch.commit();
    return published;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `approve ai_review_queue/${id}`);
  }
}

export async function deleteOpportunityDoc(id: string): Promise<void> {
  const cleanId = safeId(id);
  const path = `opportunities/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'opportunities', cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchTrackerEntries(uid: string): Promise<TrackerEntry[]> {
  const path = `users/${uid}/tracker`;
  try {
    const q = query(collection(db, 'users', uid, 'tracker'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        opportunityId: String(d.opportunityId || docSnap.id),
        stage: d.stage,
        checklist: Array.isArray(d.checklist) ? d.checklist : [],
        notes: String(d.notes || ''),
        aiRoadmap: typeof d.aiRoadmap === 'string' ? d.aiRoadmap : undefined,
        snapshot: d.snapshot && typeof d.snapshot === 'object' ? d.snapshot : undefined,
        updatedAt: toIsoString(d.updatedAt),
      } as TrackerEntry;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveTrackerEntryDoc(
  uid: string,
  entry: TrackerEntry
): Promise<void> {
  const oppId = safeId(entry.opportunityId);
  const path = `users/${uid}/tracker/${oppId}`;
  try {
    const payload: Record<string, unknown> = {
      opportunityId: oppId,
      ownerUid: uid,
      stage: entry.stage,
      checklist: (entry.checklist || []).slice(0, 25),
      notes: (entry.notes || '').slice(0, 5000),
      updatedAt: serverTimestamp(),
    };
    if (entry.aiRoadmap) {
      payload.aiRoadmap = entry.aiRoadmap.slice(0, 16000);
    }
    if (entry.snapshot) {
      payload.snapshot = entry.snapshot;
    }
    await setDoc(doc(db, 'users', uid, 'tracker', oppId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteTrackerEntryDoc(uid: string, oppId: string): Promise<void> {
  const cleanId = safeId(oppId);
  const path = `users/${uid}/tracker/${cleanId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tracker', cleanId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchProjects(): Promise<StudentProject[]> {
  const path = 'projects';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: String(d.id || docSnap.id),
        title: String(d.title || ''),
        category: d.category,
        creatorUid: String(d.creatorUid || ''),
        creatorName: String(d.creatorName || 'Student'),
        creatorHandle: String(d.creatorHandle || '@student'),
        creatorEmailInternal: '',
        description: String(d.description || ''),
        rolesNeeded: Array.isArray(d.rolesNeeded) ? d.rolesNeeded.map(String) : [],
        skillsAndEligibility: String(d.skillsAndEligibility || ''),
        weeklyHours: String(d.weeklyHours || ''),
        filledSpots: Number(d.filledSpots) || 1,
        totalSpots: Number(d.totalSpots) || 4,
        createdAt: toIsoString(d.createdAt),
      } as StudentProject;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createProjectDoc(
  uid: string,
  proj: StudentProject
): Promise<void> {
  const id = safeId(proj.id);
  const path = `projects/${id}`;
  try {
    await setDoc(doc(db, 'projects', id), {
      id,
      title: clampStr(proj.title, 120),
      category: proj.category,
      creatorUid: uid,
      creatorName: clampStr(proj.creatorName, 80),
      creatorHandle: clampStr(proj.creatorHandle, 40),
      description: clampStr(proj.description, 1200),
      rolesNeeded: proj.rolesNeeded.slice(0, 10).map((r) => clampStr(r, 80)),
      skillsAndEligibility: clampStr(proj.skillsAndEligibility, 280),
      weeklyHours: clampStr(proj.weeklyHours, 60),
      filledSpots: 1,
      totalSpots: Math.max(2, Math.min(8, Math.round(proj.totalSpots))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateProjectSpots(
  projectId: string,
  filledSpots: number
): Promise<void> {
  const id = safeId(projectId);
  const path = `projects/${id}`;
  try {
    await updateDoc(doc(db, 'projects', id), {
      filledSpots: Math.max(1, Math.min(8, Math.round(filledSpots))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteProjectDoc(projectId: string): Promise<void> {
  const id = safeId(projectId);
  const path = `projects/${id}`;
  try {
    await deleteDoc(doc(db, 'projects', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchAccessibleRequests(
  uid: string,
  isAdmin: boolean,
  projects: StudentProject[]
): Promise<TeamRequest[]> {
  const results: TeamRequest[] = [];
  const seen = new Set<string>();

  for (const proj of projects) {
    const canReadAll = isAdmin || proj.creatorUid === uid;
    const path = `projects/${proj.id}/requests`;
    try {
      const q = canReadAll
        ? query(collection(db, 'projects', proj.id, 'requests'), limit(40))
        : query(
            collection(db, 'projects', proj.id, 'requests'),
            where('applicantUid', '==', uid),
            limit(20)
          );
      const snap = await getDocs(q);
      for (const docSnap of snap.docs) {
        if (seen.has(docSnap.id)) continue;
        seen.add(docSnap.id);
        const d = docSnap.data();
        results.push({
          id: String(d.id || docSnap.id),
          projectId: String(d.projectId || proj.id),
          applicantUid: String(d.applicantUid || ''),
          applicantName: String(d.applicantName || ''),
          applicantAge: Number(d.applicantAge) || 15,
          applicantGrade: String(d.applicantGrade || ''),
          roleRequested: String(d.roleRequested || ''),
          pitch: String(d.pitch || ''),
          skills: String(d.skills || ''),
          portfolioUrl: d.portfolioUrl ? String(d.portfolioUrl) : undefined,
          status: d.status,
          createdAt: toIsoString(d.createdAt),
        } as TeamRequest);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, path);
    }
  }
  return results;
}

export async function createTeamRequestDoc(
  uid: string,
  req: TeamRequest
): Promise<void> {
  const projId = safeId(req.projectId);
  const id = safeId(req.id);
  const path = `projects/${projId}/requests/${id}`;
  try {
    const payload: Record<string, unknown> = {
      id,
      projectId: projId,
      applicantUid: uid,
      applicantName: clampStr(req.applicantName, 80),
      applicantAge: Math.max(14, Math.min(17, Math.round(req.applicantAge))),
      applicantGrade: clampStr(req.applicantGrade, 40),
      roleRequested: clampStr(req.roleRequested, 80),
      pitch: clampStr(req.pitch, 1000),
      skills: clampStr(req.skills, 300),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    const safeUrl = sanitizeExternalUrl(req.portfolioUrl);
    if (safeUrl) payload.portfolioUrl = clampStr(safeUrl, 400);
    await setDoc(doc(db, 'projects', projId, 'requests', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function decideTeamRequestDoc(
  projectId: string,
  requestId: string,
  decision: 'accepted' | 'declined'
): Promise<void> {
  const projId = safeId(projectId);
  const reqId = safeId(requestId);
  const path = `projects/${projId}/requests/${reqId}`;
  try {
    await updateDoc(doc(db, 'projects', projId, 'requests', reqId), {
      status: decision,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function createReportDoc(uid: string, report: PostReport): Promise<void> {
  const id = safeId(report.id);
  const path = `reports/${id}`;
  try {
    await setDoc(doc(db, 'reports', id), {
      id,
      projectId: safeId(report.projectId),
      projectTitle: clampStr(report.projectTitle, 140),
      reason: clampStr(report.reason, 80),
      details: clampStr(report.details, 1000),
      reporterUid: uid,
      reportedBy: clampStr(report.reportedBy, 80),
      resolved: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchReportsAdmin(): Promise<PostReport[]> {
  const path = 'reports';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return {
        id: String(d.id || docSnap.id),
        projectId: String(d.projectId || ''),
        projectTitle: String(d.projectTitle || ''),
        reason: String(d.reason || ''),
        details: String(d.details || ''),
        reporterUid: String(d.reporterUid || ''),
        reportedBy: String(d.reportedBy || ''),
        resolved: Boolean(d.resolved),
        createdAt: toIsoString(d.createdAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function resolveReportDoc(reportId: string): Promise<void> {
  const id = safeId(reportId);
  const path = `reports/${id}`;
  try {
    await updateDoc(doc(db, 'reports', id), {
      resolved: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchScoutSettings(): Promise<AdminSettings | null> {
  const path = 'app_settings/scout';
  try {
    const snap = await getDoc(doc(db, 'app_settings', 'scout'));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      autoPublish: typeof d.autoPublish === 'boolean' ? d.autoPublish : true,
      lastScoutRun:
        typeof d.lastScoutRun === 'string'
          ? d.lastScoutRun
          : d.lastScoutRunAt instanceof Timestamp
            ? d.lastScoutRunAt.toDate().toISOString()
            : null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveScoutSettingsAdmin(settings: AdminSettings, updateTimestamp: boolean): Promise<void> {
  const path = 'app_settings/scout';
  try {
    const payload: Record<string, unknown> = {
      autoPublish: Boolean(settings.autoPublish),
      lastScoutRun: settings.lastScoutRun || null,
      updatedAt: serverTimestamp(),
    };
    if (updateTimestamp) {
      payload.lastScoutRunAt = serverTimestamp();
    }
    await setDoc(doc(db, 'app_settings', 'scout'), payload, { merge: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function advanceScoutTimestampDoc(nowIso: string): Promise<void> {
  const path = 'app_settings/scout';
  try {
    await updateDoc(doc(db, 'app_settings', 'scout'), {
      lastScoutRun: nowIso,
      lastScoutRunAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchScoutLogsAdmin(): Promise<ScoutRunLog[]> {
  const path = 'ai_scout_logs';
  try {
    const snap = await getDocs(query(collection(db, path), limit(30)));
    return snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: String(d.id || docSnap.id),
          timestamp: String(d.timestamp || ''),
          trigger: d.trigger === 'auto_daily' ? 'auto_daily' : 'manual',
          foundCount: Number(d.foundCount) || 0,
          addedCount: Number(d.addedCount) || 0,
          mode: d.mode === 'review_queue' ? 'review_queue' : 'auto_publish',
          summary: String(d.summary || ''),
          status: d.status === 'error' ? 'error' : 'success',
        } as ScoutRunLog;
      })
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveScoutLogDoc(log: ScoutRunLog): Promise<void> {
  const id = safeId(log.id);
  const path = `ai_scout_logs/${id}`;
  try {
    await setDoc(doc(db, 'ai_scout_logs', id), {
      id,
      timestamp: clampStr(log.timestamp, 40),
      trigger: log.trigger,
      foundCount: Math.max(0, Math.min(50, Math.round(log.foundCount))),
      addedCount: Math.max(0, Math.min(50, Math.round(log.addedCount))),
      mode: log.mode,
      summary: clampStr(log.summary, 600),
      status: log.status,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

/**
 * Explicit admin-only starter seed (<= 11 docs in one atomic batch, never called automatically on mount).
 */
export async function seedInitialCatalogAdmin(
  adminUid: string,
  opportunities: Opportunity[],
  projects: StudentProject[]
): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const opp of opportunities.slice(0, 8)) {
      const id = safeId(opp.id);
      batch.set(doc(db, 'opportunities', id), {
        id,
        title: clampStr(opp.title, 140),
        organization: clampStr(opp.organization, 120),
        category: opp.category,
        scope: opp.scope,
        location: clampStr(opp.location, 100),
        deadline: opp.deadline,
        minAge: opp.minAge,
        maxAge: opp.maxAge,
        cost: opp.cost,
        costDetails: clampStr(opp.costDetails, 250),
        selectivity: clampStr(opp.selectivity, 80),
        duration: clampStr(opp.duration, 80),
        summary: clampStr(opp.summary, 600),
        eligibility: opp.eligibility.slice(0, 15).map((s) => clampStr(s, 200)),
        benefits: opp.benefits.slice(0, 15).map((s) => clampStr(s, 200)),
        interests: opp.interests.slice(0, 10).map((s) => clampStr(s, 100)),
        applyUrl: sanitizeExternalUrl(opp.applyUrl) || 'https://example.org',
        source: opp.source,
        status: opp.status,
        founderGuide: opp.founderGuide.slice(0, 15000),
        ...(opp.bannerImage ? { bannerImage: clampStr(opp.bannerImage, 300) } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const proj of projects.slice(0, 3)) {
      const id = safeId(proj.id);
      batch.set(doc(db, 'projects', id), {
        id,
        title: clampStr(proj.title, 120),
        category: proj.category,
        creatorUid: adminUid,
        creatorName: clampStr(proj.creatorName, 80),
        creatorHandle: clampStr(proj.creatorHandle, 40),
        description: clampStr(proj.description, 1200),
        rolesNeeded: proj.rolesNeeded.slice(0, 10).map((r) => clampStr(r, 80)),
        skillsAndEligibility: clampStr(proj.skillsAndEligibility, 280),
        weeklyHours: clampStr(proj.weeklyHours, 60),
        filledSpots: 1,
        totalSpots: proj.totalSpots,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'opportunities+projects seed batch');
  }
}
