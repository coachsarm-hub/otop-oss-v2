import type {
  AuditLogEntry,
  District,
  DistrictDashboardRow,
  Enterprise,
  KnowledgeAccessLevel,
  KnowledgeDocument,
  OtopProduct,
  OtopProductCategory,
  RequestStatus,
  ServiceLogEntry,
  ServiceRequest,
  ServiceType,
  StagingDryRunReport,
  UserAccount,
  UserRole,
} from '../types/otop';

export interface MetaResponse {
  province: string;
  districts: District[];
  services: Record<
    ServiceType,
    {
      titleTh: string;
      shortTitleTh: string;
      summaryTh: string;
      disclaimerTh?: string;
    }
  >;
  roles: Record<UserRole, string>;
  officialContactNotice: {
    officeName: string;
    addressStatus: string;
    phoneStatus: string;
    emailStatus: string;
    officeHoursStatus: string;
  };
  ohkShopBoundaryNotice: {
    separated: boolean;
    status: string;
    description: string;
  };
  environmentBanner: string;
}

export interface PublicTrackResponse {
  trackingCode: string;
  serviceType: ServiceType;
  serviceTitleTh: string;
  districtNameTh: string;
  status: RequestStatus;
  slaLabel: string;
  updatedAt: string;
  isSampleData: boolean;
  maskedTimeline: Array<{
    id: string;
    toStatus: RequestStatus;
    timestamp: string;
  }>;
  privacyNotice: string;
}

export interface RagQueryResponse {
  grounded: boolean;
  answerTh: string;
  citations: Array<{
    docId: string;
    title: string;
    sourceName: string;
    effectiveDate: string;
  }>;
  missingEvidenceNotice: string;
  filteredDocCount: number;
}

export interface OtopLookupResponse {
  found: boolean;
  otopCode: string;
  districtCode: string | null;
  districtNameTh: string | null;
  enterpriseNameTh: string | null;
  verified: boolean;
}

export interface ProductSearchResponse {
  total: number;
  products: OtopProduct[];
  categories: OtopProductCategory[];
  externalShopBaseUrl: string;
}

export interface DashboardSummaryResponse {
  scopeMode: 'province_all_18' | 'district_only';
  scopedDistrictCode: string | null;
  totals: {
    totalSessions: number;
    entrepreneurCount: number;
    citizenCount: number;
    officerAssistedCount: number;
    byService: Record<ServiceType, number>;
  };
  districts: DistrictDashboardRow[];
  recentLogs: ServiceLogEntry[];
}

export interface SheetsSnapshotResponse {
  mode: string;
  spreadsheetIdStatus: string;
  lastSyncedAt?: string | null;
  syncedEnterpriseCount?: number;
  districtsCount: number;
  tabs: Array<{
    tabName: string;
    purpose: string;
    rowCount: number;
    columns: string[];
  }>;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `เกิดข้อผิดพลาด (${res.status})`);
  }
  return data as T;
}

export const api = {
  getMeta: () => apiFetch<MetaResponse>('/api/meta'),
  getHumanChallenge: () =>
    apiFetch<{ challengeId: string; questionTh: string }>('/api/security/human-challenge'),
  lookupOtop: (otopCode: string) =>
    apiFetch<OtopLookupResponse>('/api/lookup/otop', {
      method: 'POST',
      body: JSON.stringify({ otopCode }),
    }),
  searchOtopProducts: (params?: { q?: string; districtCode?: string; category?: string }) => {
    const sp = new URLSearchParams();
    if (params?.q?.trim()) sp.set('q', params.q.trim());
    if (params?.districtCode) sp.set('districtCode', params.districtCode);
    if (params?.category) sp.set('category', params.category);
    const qs = sp.toString();
    return apiFetch<ProductSearchResponse>(`/api/products/search${qs ? `?${qs}` : ''}`);
  },
  startDirectApplicantSession: (payload: {
    applicantType: 'entrepreneur' | 'citizen';
    otopCode?: string;
    fullName: string;
    phone?: string;
    districtCode: string;
    pdpaConsent: boolean;
    humanChallengeId: string;
    humanAnswer: string;
  }) =>
    apiFetch<{
      token: string;
      user: UserAccount;
      districtNameTh: string;
      enterpriseNameTh?: string;
      expiresAt: number;
    }>('/api/auth/applicant/direct', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getOfficerDirectory: () =>
    apiFetch<{ officers: UserAccount[] }>('/api/auth/officer-directory'),
  getOfficerBootstrapStatus: () =>
    apiFetch<{ initialized: boolean }>('/api/auth/officer-bootstrap-status'),
  bootstrapOfficerPassword: (password: string) =>
    apiFetch<{ ok: boolean }>('/api/auth/officer-bootstrap', {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
  createApplicantChallenge: (payload: {
    applicantType: 'entrepreneur' | 'citizen';
    otopCode?: string;
    fullName: string;
    phone: string;
    districtCode: string;
    pdpaConsent: boolean;
  }) =>
    apiFetch<{
      challengeId: string;
      accountId: string;
      displayName: string;
      roleLabelTh: string;
      enterpriseStatusNote: string;
      mfaRequired: boolean;
      expiresInSeconds: number;
      sandboxCode?: string;
    }>('/api/auth/applicant/challenge', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createOfficerChallenge: (payload: {
    districtCode: string;
    username: string;
    password: string;
  }) =>
    apiFetch<{
      challengeId: string;
      accountId: string;
      displayName: string;
      roleLabelTh: string;
      mfaRequired: boolean;
      expiresInSeconds: number;
      sandboxCode?: string;
    }>('/api/auth/officer/challenge', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createPortalChallenge: (
    portalKey: 'province' | 'editorial' | 'admin',
    payload: { username: string; password: string }
  ) =>
    apiFetch<{
      challengeId: string;
      accountId: string;
      displayName: string;
      roleLabelTh: string;
      mfaRequired: boolean;
      expiresInSeconds: number;
      sandboxCode?: string;
    }>(`/api/auth/portal/${encodeURIComponent(portalKey)}/challenge`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  verifyChallenge: (challengeId: string, otpCode: string) =>
    apiFetch<{ token: string; expiresAt: number; user: UserAccount }>('/api/auth/verify', {
      method: 'POST',
      body: JSON.stringify({ challengeId, otpCode }),
    }),
  logout: (token: string | null) =>
    apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }, token),

  publicTrack: (code: string) =>
    apiFetch<PublicTrackResponse>(`/api/public/track?code=${encodeURIComponent(code)}`),

  getMyEnterprises: (token: string) =>
    apiFetch<{ enterprises: Enterprise[] }>('/api/enterprises/mine', {}, token),

  getOfficerEnterprises: (token: string) =>
    apiFetch<{
      enterprises: Array<{
        id: string;
        registrationCode: string;
        nameTh: string;
        districtCode: string;
        districtNameTh: string;
        category: string;
        verified: boolean;
      }>;
    }>('/api/officer/enterprises', {}, token),

  getRequests: (
    token: string,
    filters?: { districtCode?: string; status?: string; serviceType?: string }
  ) => {
    const params = new URLSearchParams();
    if (filters?.districtCode) params.set('districtCode', filters.districtCode);
    if (filters?.status) params.set('status', filters.status);
    if (filters?.serviceType) params.set('serviceType', filters.serviceType);
    const qs = params.toString();
    return apiFetch<{ requests: ServiceRequest[] }>(
      `/api/requests${qs ? `?${qs}` : ''}`,
      {},
      token
    );
  },

  createRequest: (
    token: string,
    payload: {
      serviceType: ServiceType;
      enterpriseId: string;
      districtCode: string;
      title: string;
      description: string;
      asDraft: boolean;
      formPayload: Record<string, string>;
      attachments: Array<{ fileName: string; mimeType: string; sizeBytes: number }>;
    }
  ) =>
    apiFetch<{ request: ServiceRequest }>(
      '/api/requests',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  transitionRequest: (
    token: string,
    id: string,
    payload: { toStatus: RequestStatus; reason: string; assignOfficerId?: string }
  ) =>
    apiFetch<{ request: ServiceRequest }>(
      `/api/requests/${encodeURIComponent(id)}/transition`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  addComment: (token: string, id: string, message: string, internalOnly = false) =>
    apiFetch<{ request: ServiceRequest }>(
      `/api/requests/${encodeURIComponent(id)}/comments`,
      { method: 'POST', body: JSON.stringify({ message, internalOnly }) },
      token
    ),

  evaluateRequest: (token: string, id: string, rating: number, comment: string) =>
    apiFetch<{ request: ServiceRequest }>(
      `/api/requests/${encodeURIComponent(id)}/evaluate`,
      { method: 'POST', body: JSON.stringify({ rating, comment }) },
      token
    ),

  getKnowledge: (
    token: string | null,
    params?: { serviceType?: string; q?: string; includeDrafts?: boolean }
  ) => {
    const qs = new URLSearchParams();
    if (params?.serviceType) qs.set('serviceType', params.serviceType);
    if (params?.q) qs.set('q', params.q);
    if (params?.includeDrafts) qs.set('includeDrafts', 'true');
    return apiFetch<{ documents: KnowledgeDocument[] }>(
      `/api/knowledge${qs.toString() ? `?${qs.toString()}` : ''}`,
      {},
      token
    );
  },

  createKnowledgeDraft: (
    token: string,
    payload: {
      title: string;
      serviceType: ServiceType;
      districtScope: string;
      sourceName: string;
      effectiveDate: string;
      accessLevel: KnowledgeAccessLevel;
      summary: string;
      content: string;
      submitForApproval: boolean;
    }
  ) =>
    apiFetch<{ document: KnowledgeDocument }>(
      '/api/knowledge',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  approveKnowledgeDoc: (token: string, id: string) =>
    apiFetch<{ document: KnowledgeDocument }>(
      `/api/knowledge/${encodeURIComponent(id)}/approve`,
      { method: 'POST' },
      token
    ),

  queryRag: (token: string | null, question: string, serviceType: ServiceType | 'all') =>
    apiFetch<RagQueryResponse>(
      '/api/rag/query',
      { method: 'POST', body: JSON.stringify({ question, serviceType }) },
      token
    ),

  sendChatMessage: (
    token: string,
    payload: {
      message: string;
      serviceCategory: ServiceType | 'all';
      history: Array<{ sender: 'user' | 'bot'; text: string }>;
    }
  ) =>
    apiFetch<RagQueryResponse>(
      '/api/chat/message',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  streamChatMessage: async (
    token: string,
    payload: {
      message: string;
      serviceCategory: ServiceType | 'all';
      history: Array<{ sender: 'user' | 'bot'; text: string }>;
    },
    handlers: {
      onChunk: (text: string) => void;
      onDone?: (meta: { citations?: RagQueryResponse['citations']; usedFallback?: boolean }) => void;
    }
  ) => {
    const res = await fetch('/api/chat/stream', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok || !res.body) {
      let errMsg = `HTTP ${res.status}`;
      try {
        const data = (await res.json()) as { error?: string };
        if (data.error) errMsg = data.error;
      } catch {
        // ignore parse error
      }
      throw new Error(errMsg);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split('\n\n');
      buffer = events.pop() || '';

      for (const evt of events) {
        const line = evt.split('\n').find((l) => l.startsWith('data: '));
        if (!line) continue;
        const parsed = JSON.parse(line.slice(6)) as {
          type: 'chunk' | 'done' | 'error';
          text?: string;
          citations?: RagQueryResponse['citations'];
          usedFallback?: boolean;
          error?: string;
        };
        if (parsed.type === 'chunk' && parsed.text) {
          handlers.onChunk(parsed.text);
        } else if (parsed.type === 'done') {
          handlers.onDone?.({ citations: parsed.citations, usedFallback: parsed.usedFallback });
        } else if (parsed.type === 'error') {
          throw new Error(parsed.error || 'เกิดข้อผิดพลาดในการสตรีมคำตอบ');
        }
      }
    }
  },

  completeServiceChat: (
    token: string,
    payload: {
      serviceCategory: ServiceType;
      districtCode: string;
      chatSummary: string;
      otopCode?: string;
      assistedTargetType?: 'entrepreneur' | 'citizen';
      contactName?: string;
      phone?: string;
      messageCount: number;
    }
  ) =>
    apiFetch<{ log: ServiceLogEntry }>(
      '/api/chat/complete',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getDashboardSummary: (token: string) =>
    apiFetch<DashboardSummaryResponse>('/api/dashboard/summary', {}, token),

  getSheetsSnapshot: (token: string) =>
    apiFetch<SheetsSnapshotResponse>('/api/sheets/snapshot', {}, token),

  syncGoogleSheetEnterprises: (token: string) =>
    apiFetch<{
      syncResult: { synced: number; totalStore: number; fromCache: boolean };
      snapshot: SheetsSnapshotResponse;
    }>('/api/sheets/sync-enterprises', { method: 'POST' }, token),

  getAdminUsers: (token: string) =>
    apiFetch<{ users: UserAccount[] }>('/api/admin/users', {}, token),

  updateUserScope: (
    token: string,
    id: string,
    payload: { active?: boolean; assignedDistrictCode?: string }
  ) =>
    apiFetch<{ user: UserAccount }>(
      `/api/admin/users/${encodeURIComponent(id)}/scope`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  getAuditLogs: (token: string) =>
    apiFetch<{ logs: AuditLogEntry[] }>('/api/admin/audit-logs', {}, token),

  runStagingDryRun: (token: string) =>
    apiFetch<{ report: StagingDryRunReport }>('/api/admin/staging-dry-run', { method: 'POST' }, token),

  activateOfficerAccount: (payload: {
    username: string;
    currentPassword: string;
    newPassword: string;
    displayName: string;
    email: string;
    phone?: string;
  }) =>
    apiFetch<{ activated: boolean; user: Partial<UserAccount> }>(
      '/api/auth/officer/activate',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  reissueOfficerCredential: (token: string, id: string, role?: UserAccount['role']) =>
    apiFetch<{ user: UserAccount }>(
      `/api/admin/users/${encodeURIComponent(id)}/reissue-credential`,
      { method: 'POST', body: JSON.stringify(role ? { role } : {}) },
      token
    ),
};
