import 'dotenv/config';
import express from 'express';
import path from 'path';
import crypto from 'crypto';
import { createServer as createViteServer } from 'vite';
import { createAdminRouter } from './server/routes/admin.ts';
import {
  KALASIN_DISTRICTS,
  OTOP_PRODUCT_CATEGORIES,
  ROLE_LABELS,
  SERVICE_CATALOG,
  STATUS_TRANSITIONS,
  appendAuditLog,
  hashOfficerPassword,
  verifyPilotOfficerPassword,
  auditLogsStore,
  enterprisesStore,
  generateStagingDryRunReport,
  knowledgeStore,
  otopProductsStore,
  requestsStore,
  usersStore,
} from './server/store.ts';
import {
  PORTAL_ALLOWED_ROLES,
  canAccessKnowledgeDoc,
  canAccessRequest,
  canProcessRequest,
  canReadBusinessData,
  claimFirstRunOfficerPassword,
  clearFailedLoginAttempts,
  createHumanChallenge,
  createMfaChallenge,
  isApplicantUser,
  isLoginLocked,
  isOfficerCredentialConfigured,
  issueDirectApplicantSession,
  maskPhoneNumber,
  rateLimitMiddleware,
  recordFailedLoginAttempt,
  registerOrResolveApplicant,
  resolveSessionUser,
  revokeSessionToken,
  sanitizeAttachmentMeta,
  verifyMfaAndIssueSession,
  verifyOfficerPassword,
  type PortalKey,
} from './server/rbac.ts';
import { chatWithApprovedKnowledge, queryApprovedKnowledgeRag, streamApprovedKnowledgeRag } from './server/rag.ts';
import {
  appendServiceLogToSheetMirror,
  ensureEnterprisesSynced,
  getGoogleSheetBlueprintSnapshot,
  lookupEnterpriseLiveOrCached,
  serviceLogsStore,
  syncEnterprisesFromGoogleSheet,
} from './server/sheetsAdapter.ts';
import type {
  DistrictDashboardRow,
  KnowledgeAccessLevel,
  RequestStatus,
  ServiceLogEntry,
  ServiceRequest,
  ServiceType,
  UserRole,
} from './src/types/otop.ts';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', true);
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers (preserving iframe embedding compatibility for AI Studio preview)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (
      req.path.startsWith('/staff/') ||
      req.path.startsWith('/admin/') ||
      req.path.startsWith('/api/auth/portal/')
    ) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
    }
    next();
  });

  // Public metadata & reference catalog (no PII)
  app.get('/api/meta', (_req, res) => {
    res.json({
      province: 'กาฬสินธุ์',
      districts: KALASIN_DISTRICTS,
      services: SERVICE_CATALOG,
      roles: ROLE_LABELS,
      officialContactNotice: {
        officeName: 'สำนักงานพัฒนาชุมชนจังหวัดกาฬสินธุ์ (OTOP One Stop Service)',
        addressStatus:
          'ศาลากลางจังหวัดกาฬสินธุ์ (หลังใหม่) ชั้น 3 ถนนเลี่ยงเมืองหัวคู ต.กาฬสินธุ์ อ.เมืองกาฬสินธุ์ จ.กาฬสินธุ์ 46000',
        phoneStatus: '0-4381-1274 ต่อ 115 (โทรสาร 0-4381-1274)',
        emailStatus: 'cddkalasin@gmail.com',
        officeHoursStatus: 'วันจันทร์–ศุกร์ 08.30–16.30 น. (เกณฑ์ SLA รอยืนยัน)',
      },
      ohkShopBoundaryNotice: {
        separated: true,
        status: 'รอยืนยันการเชื่อมต่อ API ของ OHK Shop',
        description:
          'บริการให้คำปรึกษา OTOP One Stop Service แยกออกจากระบบร้านค้า OHK Shop อย่างชัดเจน การเชื่อมสถานะสินค้า คำสั่งซื้อ หรือการชำระเงินจะแสดงผลเมื่อมีการเชื่อมต่อที่ได้รับอนุญาตและตรวจสอบได้เท่านั้น',
      },
      environmentBanner:
        'ระบบต้นแบบเพื่อการพัฒนา (ข้อมูลตัวอย่างทั้งหมด — ห้ามใช้ข้อมูลส่วนบุคคลจริง)',
    });
  });

  // District officer directory ONLY (privileged roles are strictly omitted to prevent enumeration)
  app.get('/api/auth/officer-directory', (_req, res) => {
    if (process.env.NODE_ENV === 'production') {
      return res.status(403).json({ error: 'ปิดใช้งานรายชื่อบัญชีทดสอบในโหมด Production' });
    }
    res.json({
      officers: usersStore
        .filter((u) => u.role === 'district_officer')
        .map((u) => ({
          id: u.id,
          username: u.username,
          displayName: u.displayName,
          role: u.role,
          roleLabelTh: u.roleLabelTh,
          assignedDistrictCode: u.assignedDistrictCode,
          allowedDistrictCodes: u.allowedDistrictCodes,
        })),
    });
  });

  app.get('/api/auth/officer-bootstrap-status', (_req, res) => {
    res.json({ initialized: isOfficerCredentialConfigured() });
  });

  app.post('/api/auth/officer-bootstrap', rateLimitMiddleware(10, 60_000), (req, res) => {
    const password = String(req.body?.password || '');
    const result = claimFirstRunOfficerPassword(password);
    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }
    appendAuditLog({
      actorId: 'bootstrap',
      actorName: 'ระบบตั้งค่ารหัสผ่านเจ้าหน้าที่ครั้งแรก',
      actorRole: 'system_admin',
      action: 'OFFICER_CREDENTIAL_CLAIMED',
      targetType: 'auth',
      targetId: 'scrypt-credential',
      outcome: 'SUCCESS',
      detail: 'ตั้งค่ารหัสผ่านเจ้าหน้าที่สำหรับโหมดพัฒนาด้วย scrypt เรียบร้อย',
    });
    return res.json({ ok: true });
  });

  // Server-generated arithmetic human challenge ("ไม่ใช่หุ่นยนต์")
  app.post('/api/auth/officer/activate', rateLimitMiddleware(15, 60_000), (req, res) => {
    const username = String(req.body?.username || '').trim().toLowerCase();
    const currentPassword = String(req.body?.currentPassword || '').trim();
    const newPassword = String(req.body?.newPassword || '').trim();
    const displayName = String(req.body?.displayName || '').trim();
    const email = String(req.body?.email || '').trim();
    const phone = String(req.body?.phone || '').trim();

    if (!username || !currentPassword || newPassword.length < 6 || !displayName || !email) {
      return res.status(400).json({
        error: 'กรุณากรอกรหัสผู้ใช้, รหัสผ่านเดิม/Passcode, รหัสผ่านใหม่อย่างน้อย 6 ตัวอักษร, ชื่อ-สกุล และอีเมลให้ครบถ้วน',
      });
    }

    const user = usersStore.find((u) => u.username?.toLowerCase() === username);
    if (!user) {
      return res.status(404).json({ error: 'ไม่พบบัญชีเจ้าหน้าที่ในระบบ' });
    }

    const validPasscode =
      process.env.OFFICER_PASSCODE && currentPassword === process.env.OFFICER_PASSCODE;
    if (!validPasscode && !verifyPilotOfficerPassword(username, currentPassword)) {
      return res.status(401).json({ error: 'รหัสผ่านเดิมหรือ Officer Passcode ไม่ถูกต้อง' });
    }

    user.displayName = displayName;
    user.email = email;
    if (phone) user.phone = phone;
    user.passwordHash = hashOfficerPassword(newPassword);
    user.mustChangePassword = false;
    user.accountStatus = 'active';
    user.active = true;
    user.verifiedAt = new Date().toISOString();

    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'OFFICER_ACCOUNT_ACTIVATED',
      targetType: 'user_role',
      targetId: user.id,
      outcome: 'SUCCESS',
      detail: `เจ้าหน้าที่ ${username.toUpperCase()} ยืนยันตัวตนและตั้งรหัสผ่านใหม่เรียบร้อย (${email})`,
    });

    return res.json({
      activated: true,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
        accountStatus: user.accountStatus,
        verifiedAt: user.verifiedAt,
      },
    });
  });

  app.get('/api/security/human-challenge', rateLimitMiddleware(60, 60_000), (_req, res) => {
    return res.json(createHumanChallenge());
  });

  // Exact OTOP Code -> Enterprise Name & District Lookup (never exposes personal PII or full list)
  app.post('/api/lookup/otop', rateLimitMiddleware(40, 60_000), async (req, res) => {
    const cleanCode = String(req.body?.otopCode || '').trim().toUpperCase();
    if (cleanCode.length < 4 || cleanCode.length > 40) {
      return res.status(400).json({ error: 'กรุณากรอกเลขผู้ประกอบการ OTOP อย่างน้อย 4 ตัวอักษร' });
    }
    const matched = await lookupEnterpriseLiveOrCached(cleanCode);
    if (!matched) {
      return res.json({
        found: false,
        otopCode: cleanCode,
        districtCode: null,
        districtNameTh: null,
        enterpriseNameTh: null,
        verified: false,
      });
    }
    return res.json({
      found: true,
      otopCode: matched.registrationCode,
      districtCode: matched.districtCode,
      districtNameTh: matched.districtNameTh,
      enterpriseNameTh: matched.nameTh,
      verified: matched.verified,
    });
  });

  // Public OTOP Products Catalog Search (approved items only, linked externally to https://ohk-shop.com/)
  app.get('/api/products/search', rateLimitMiddleware(60, 60_000), (req, res) => {
    const q = String(req.query.q || '').trim().slice(0, 80).toLowerCase();
    const districtCode = String(req.query.districtCode || '').trim();
    const category = String(req.query.category || '').trim();

    const filtered = otopProductsStore.filter((p) => {
      if (p.status !== 'approved') return false;
      if (districtCode && p.districtCode !== districtCode) return false;
      if (category && p.category !== category) return false;
      if (q) {
        const haystack =
          `${p.productNameTh} ${p.enterpriseNameTh} ${p.category} ${p.districtNameTh} ${p.description} ${p.otopCode}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return res.json({
      total: filtered.length,
      products: filtered.slice(0, 20),
      categories: OTOP_PRODUCT_CATEGORIES,
      externalShopBaseUrl: 'https://ohk-shop.com/',
    });
  });

  // Direct Applicant Entry (PDPA Consent + Human Challenge -> Direct 4-Service Chat Session)
  app.post('/api/auth/applicant/direct', rateLimitMiddleware(25, 60_000), async (req, res) => {
    const applicantType = req.body?.applicantType === 'citizen' ? 'citizen' : 'entrepreneur';
    if (applicantType === 'entrepreneur' && req.body?.otopCode) {
      await lookupEnterpriseLiveOrCached(String(req.body.otopCode));
    }
    const result = issueDirectApplicantSession({
      applicantType,
      otopCode: req.body?.otopCode,
      fullName: String(req.body?.fullName || ''),
      phone: req.body?.phone ? String(req.body.phone) : undefined,
      districtCode: String(req.body?.districtCode || ''),
      pdpaConsent: Boolean(req.body?.pdpaConsent),
      humanChallengeId: String(req.body?.humanChallengeId || ''),
      humanAnswer: String(req.body?.humanAnswer || ''),
    });
    if (!result.ok) {
      return res.status(400).json({ error: result.error });
    }
    return res.json({
      token: result.token,
      user: result.user,
      districtNameTh: result.districtNameTh,
      enterpriseNameTh: result.enterpriseNameTh,
      expiresAt: result.expiresAt,
    });
  });

  // Officer-scoped enterprise picker for assisting existing entrepreneurs
  app.get('/api/officer/enterprises', async (req, res) => {
    const user = resolveSessionUser(req);
    if (
      !user ||
      !['district_officer', 'provincial_officer', 'central_officer'].includes(user.role)
    ) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์เข้าถึงรายชื่อผู้ประกอบการสำหรับเจ้าหน้าที่' });
    }
    await ensureEnterprisesSynced();
    const list = enterprisesStore
      .filter((e) => {
        if (user.role === 'district_officer') {
          return Boolean(user.assignedDistrictCode && e.districtCode === user.assignedDistrictCode);
        }
        if (user.role === 'central_officer') {
          return Boolean(user.allowedDistrictCodes?.includes(e.districtCode));
        }
        return true;
      })
      .map((e) => ({
        id: e.id,
        registrationCode: e.registrationCode,
        nameTh: e.nameTh,
        districtCode: e.districtCode,
        districtNameTh: e.districtNameTh,
        category: e.category,
        verified: e.verified,
      }));
    return res.json({ enterprises: list });
  });

  // Open Applicant Sign-In Challenge (ผู้ประกอบการ OTOP หรือ ประชาชนทั่วไป)
  app.post('/api/auth/applicant/challenge', rateLimitMiddleware(25, 60_000), async (req, res) => {
    const pdpaConsent = Boolean(req.body?.pdpaConsent);
    if (!pdpaConsent) {
      return res.status(400).json({
        error: 'กรุณารับทราบและยินยอมการเก็บรวบรวมข้อมูลตามวัตถุประสงค์การให้บริการก่อนดำเนินการต่อ',
      });
    }

    const applicantType =
      req.body?.applicantType === 'citizen' ? 'citizen' : 'entrepreneur';
    if (applicantType === 'entrepreneur' && req.body?.otopCode) {
      await lookupEnterpriseLiveOrCached(String(req.body.otopCode));
    }
    const resolved = registerOrResolveApplicant({
      applicantType,
      otopCode: req.body?.otopCode,
      fullName: String(req.body?.fullName || ''),
      phone: String(req.body?.phone || ''),
      districtCode: String(req.body?.districtCode || ''),
    });

    if (!resolved.ok) {
      return res.status(400).json({ error: resolved.error });
    }

    const challenge = createMfaChallenge(resolved.user);
    return res.json({
      challengeId: challenge.challengeId,
      accountId: resolved.user.id,
      displayName: resolved.user.displayName,
      roleLabelTh: resolved.user.roleLabelTh,
      enterpriseStatusNote: resolved.enterpriseStatusNote,
      mfaRequired: false,
      expiresInSeconds: challenge.expiresInSeconds,
      sandboxCode: challenge.sandboxCode,
    });
  });

  // District Officer Login Challenge ONLY (Public modal rejects privileged roles)
  app.post('/api/auth/officer/challenge', rateLimitMiddleware(20, 60_000), (req, res) => {
    const districtCode = String(req.body?.districtCode || '').trim();
    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const isPilotMatch = verifyPilotOfficerPassword(username, password);
    if (!isPilotMatch && !isOfficerCredentialConfigured()) {
      return res.status(400).json({
        error: 'กรุณาตั้งรหัสผ่านเจ้าหน้าที่สำหรับโหมดพัฒนาครั้งแรกก่อนเข้าสู่ระบบ',
      });
    }

    const lockStatus = isLoginLocked(username);
    if (lockStatus.locked) {
      return res.status(429).json({
        error: `บัญชีนี้ถูกระงับการเข้าสู่ระบบชั่วคราวเนื่องจากกรอกรหัสผิดเกินกำหนด กรุณารอ ${lockStatus.retryAfterSec} วินาที`,
      });
    }

    const user = usersStore.find(
      (u) => u.username?.toLowerCase() === username && u.active
    );

    if (!user || (!isPilotMatch && !verifyOfficerPassword(password))) {
      const justLocked = recordFailedLoginAttempt(username);
      appendAuditLog({
        actorId: username || 'unknown',
        actorName: username || 'ไม่ระบุชื่อผู้ใช้',
        actorRole: 'anonymous',
        action: justLocked ? 'OFFICER_LOGIN_LOCKED' : 'OFFICER_LOGIN_FAILED',
        targetType: 'auth',
        targetId: username || 'unknown',
        outcome: 'DENIED',
        detail: justLocked
          ? 'ระงับบัญชีชั่วคราว 5 นาทีหลังกรอกรหัสผ่านเจ้าหน้าที่ผิด 5 ครั้ง'
          : 'ชื่อผู้ใช้งานหรือรหัสผ่านเจ้าหน้าที่ไม่ถูกต้อง',
      });
      return res.status(401).json({ error: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง' });
    }

    // Strict isolation: public modal allows ONLY district_officer
    if (user.role !== 'district_officer') {
      appendAuditLog({
        actorId: user.id,
        actorName: user.displayName,
        actorRole: user.role,
        action: 'PRIVILEGED_PORTAL_REQUIRED',
        targetType: 'auth',
        targetId: 'public_district_login',
        outcome: 'DENIED',
        detail: `ปฏิเสธการเข้าสู่ระบบผ่านหน้าสาธารณะ: บัญชี ${user.username} (${user.role}) ต้องเข้าสู่ระบบผ่านลิงก์เฉพาะสายงานเท่านั้น`,
      });
      return res.status(403).json({
        error: 'ช่องทางนี้สำหรับเจ้าหน้าที่ประจำอำเภอเท่านั้น กรุณาเข้าสู่ระบบผ่านลิงก์เฉพาะสายงานของท่าน',
      });
    }

    if (!districtCode || user.assignedDistrictCode !== districtCode) {
      appendAuditLog({
        actorId: user.id,
        actorName: user.displayName,
        actorRole: user.role,
        action: 'OFFICER_DISTRICT_SCOPE_DENIED',
        targetType: 'auth',
        targetId: districtCode || 'none',
        outcome: 'DENIED',
        detail: `ปฏิเสธการเข้าสู่ระบบ: บัญชี ${user.username} มีสิทธิ์เฉพาะอำเภอ ${user.assignedDistrictCode} ไม่ตรงกับอำเภอที่เลือก (${districtCode})`,
      });
      return res.status(403).json({
        error: `บัญชีของท่านไม่มีสิทธิ์เข้าใช้งานในอำเภอที่เลือก (ได้รับมอบหมายเฉพาะรหัสอำเภอ ${user.assignedDistrictCode})`,
      });
    }

    clearFailedLoginAttempts(username);
    if (!user.mfaRequired) {
      const mfa = createMfaChallenge(user);
      const verified = verifyMfaAndIssueSession(mfa.challengeId, mfa.sandboxCode || '');
      if (verified.ok && verified.token && verified.user) {
        appendAuditLog({
          actorId: user.id,
          actorName: user.displayName,
          actorRole: user.role,
          action: 'OFFICER_DIRECT_LOGIN',
          targetType: 'auth',
          targetId: user.id,
          outcome: 'SUCCESS',
          detail: `เจ้าหน้าที่ ${user.username} เข้าสู่ระบบโดยตรง (ข้าม MFA ชั่วคราว)`,
        });
        return res.json({
          directLogin: true,
          token: verified.token,
          user: verified.user,
          mfaRequired: false,
        });
      }
    }

    const challenge = createMfaChallenge(user);
    return res.json({
      challengeId: challenge.challengeId,
      accountId: user.id,
      displayName: user.displayName,
      roleLabelTh: user.roleLabelTh,
      mfaRequired: true,
      expiresInSeconds: challenge.expiresInSeconds,
      sandboxCode: challenge.sandboxCode,
    });
  });

  // Separated Dedicated Staff Portal Login (Approach 2: province / editorial / admin)
  app.post('/api/auth/portal/:portalKey/challenge', rateLimitMiddleware(15, 60_000), (req, res) => {
    const portalKey = String(req.params.portalKey || '').trim() as PortalKey;
    if (!PORTAL_ALLOWED_ROLES[portalKey]) {
      return res.status(404).json({ error: 'ไม่พบพอร์ทัลเข้าสู่ระบบที่ระบุ' });
    }

    const username = String(req.body?.username || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const isPilotMatch = verifyPilotOfficerPassword(username, password);
    if (!isPilotMatch && !isOfficerCredentialConfigured()) {
      return res.status(400).json({
        error: 'กรุณาตั้งรหัสผ่านเจ้าหน้าที่สำหรับโหมดพัฒนาครั้งแรกก่อนเข้าสู่ระบบ',
      });
    }

    const lockStatus = isLoginLocked(username);
    if (lockStatus.locked) {
      return res.status(429).json({
        error: `บัญชีนี้ถูกระงับชั่วคราวเนื่องจากกรอกรหัสผิดเกินกำหนด กรุณารอ ${lockStatus.retryAfterSec} วินาที`,
      });
    }

    const user = usersStore.find(
      (u) => u.username?.toLowerCase() === username && u.active
    );

    if (!user || (!isPilotMatch && !verifyOfficerPassword(password))) {
      const justLocked = recordFailedLoginAttempt(username);
      appendAuditLog({
        actorId: username || 'unknown',
        actorName: username || 'ไม่ระบุชื่อผู้ใช้',
        actorRole: 'anonymous',
        action: justLocked ? 'PORTAL_LOGIN_LOCKED' : 'PORTAL_LOGIN_FAILED',
        targetType: 'auth',
        targetId: portalKey,
        outcome: 'DENIED',
        detail: justLocked
          ? `ระงับบัญชี ${username} ชั่วคราว 5 นาทีที่พอร์ทัล ${portalKey}`
          : `เข้าสู่ระบบไม่สำเร็จที่พอร์ทัล ${portalKey}`,
      });
      return res.status(401).json({ error: 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง' });
    }

    const allowedRoles = PORTAL_ALLOWED_ROLES[portalKey];
    if (!allowedRoles.includes(user.role)) {
      appendAuditLog({
        actorId: user.id,
        actorName: user.displayName,
        actorRole: user.role,
        action: 'PORTAL_ROLE_SCOPE_DENIED',
        targetType: 'auth',
        targetId: portalKey,
        outcome: 'DENIED',
        detail: `ปฏิเสธสิทธิ์: บัญชี ${user.username} (${user.role}) ไม่มีสิทธิ์เข้าใช้งานผ่านพอร์ทัล ${portalKey}`,
      });
      return res.status(403).json({
        error: 'บัญชีของท่านไม่มีสิทธิ์เข้าใช้งานผ่านลิงก์เฉพาะสายงานนี้',
      });
    }

    clearFailedLoginAttempts(username);
    if (!user.mfaRequired) {
      const mfa = createMfaChallenge(user);
      const verified = verifyMfaAndIssueSession(mfa.challengeId, mfa.sandboxCode || '');
      if (verified.ok && verified.token && verified.user) {
        appendAuditLog({
          actorId: user.id,
          actorName: user.displayName,
          actorRole: user.role,
          action: 'OFFICER_DIRECT_LOGIN',
          targetType: 'auth',
          targetId: user.id,
          outcome: 'SUCCESS',
          detail: `เจ้าหน้าที่ ${user.username} เข้าสู่ระบบโดยตรง (ข้าม MFA ชั่วคราว)`,
        });
        return res.json({
          directLogin: true,
          token: verified.token,
          user: verified.user,
          mfaRequired: false,
        });
      }
    }

    const challenge = createMfaChallenge(user);
    return res.json({
      challengeId: challenge.challengeId,
      accountId: user.id,
      displayName: user.displayName,
      roleLabelTh: user.roleLabelTh,
      mfaRequired: true,
      expiresInSeconds: challenge.expiresInSeconds,
      sandboxCode: challenge.sandboxCode,
    });
  });

  app.post('/api/auth/verify', rateLimitMiddleware(25, 60_000), (req, res) => {
    const challengeId = String(req.body?.challengeId || '').trim();
    const otpCode = String(req.body?.otpCode || '').trim();
    const result = verifyMfaAndIssueSession(challengeId, otpCode);
    if (!result.ok) {
      return res.status(401).json({ error: result.error });
    }
    return res.json({
      token: result.token,
      expiresAt: result.expiresAt,
      user: result.user,
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user) {
      return res.json({ user: null, role: 'public' as UserRole });
    }
    return res.json({ user, role: user.role });
  });

  app.post('/api/auth/logout', (req, res) => {
    const revoked = revokeSessionToken(req);
    return res.json({ ok: true, revoked });
  });

  // Public tracking summary (strictly masked: zero PII, zero internal notes)
  app.get('/api/public/track', rateLimitMiddleware(40, 60_000), (req, res) => {
    const code = String(req.query.code || '').trim().toUpperCase();
    if (!code) {
      return res.status(400).json({ error: 'กรุณาระบุเลขที่คำขอ (เช่น KSN-2569-0001)' });
    }
    const found = requestsStore.find((r) => r.trackingCode.toUpperCase() === code);
    if (!found) {
      return res.status(404).json({ error: 'ไม่พบคำขอตามรหัสอ้างอิงที่ระบุ' });
    }
    return res.json({
      trackingCode: found.trackingCode,
      serviceType: found.serviceType,
      serviceTitleTh: found.serviceTitleTh,
      districtNameTh: found.districtNameTh,
      status: found.status,
      slaLabel: found.slaLabel,
      updatedAt: found.updatedAt,
      isSampleData: found.isSampleData,
      maskedTimeline: found.history.map((h) => ({
        id: h.id,
        toStatus: h.toStatus,
        timestamp: h.timestamp,
      })),
      privacyNotice:
        'การค้นหาแบบสาธารณะแสดงเฉพาะสถานะและไทม์ไลน์โดยย่อ หากต้องการดูรายละเอียดคำขอ เอกสารแนบ หรือตอบข้อซักถาม กรุณาเข้าสู่ระบบด้วยบัญชีผู้ประกอบการเจ้าของคำขอ',
    });
  });

  // Applicant linked enterprises (supports both verified & pending-verification entrepreneurs + citizen applicants)
  app.get('/api/enterprises/mine', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user || !isApplicantUser(user)) {
      return res.status(403).json({
        error: 'เฉพาะผู้ขอใช้บริการที่ยืนยันตัวตนแล้วเท่านั้นจึงจะเข้าถึงข้อมูลนี้ได้',
      });
    }
    const list = enterprisesStore.filter((e) => e.ownerUserId === user.id);
    return res.json({ enterprises: list });
  });

  // Service Requests (Server-side RBAC + Area Scoping)
  app.get('/api/requests', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนเข้าถึงรายการคำขอ' });
    }
    if (!canReadBusinessData(user)) {
      appendAuditLog({
        actorId: user.id,
        actorName: user.displayName,
        actorRole: user.role,
        action: 'DENIED_BUSINESS_DATA_READ',
        targetType: 'security',
        targetId: '/api/requests',
        outcome: 'DENIED',
        detail: `บทบาท ${user.roleLabelTh} ไม่มีสิทธิ์เข้าถึงข้อมูลคำขอและข้อมูลธุรกิจโดยอัตโนมัติ`,
      });
      return res.status(403).json({
        error: `บทบาท "${user.roleLabelTh}" ไม่มีสิทธิ์อ่านข้อมูลคำขอธุรกิจของผู้ประกอบการตามหลักสิทธิ์เท่าที่จำเป็น`,
      });
    }

    const districtFilter = String(req.query.districtCode || '').trim();
    const statusFilter = String(req.query.status || '').trim();
    const serviceFilter = String(req.query.serviceType || '').trim();

    const scoped = requestsStore
      .filter((item) => canAccessRequest(user, item))
      .filter((item) => (!districtFilter || districtFilter === 'all' ? true : item.districtCode === districtFilter))
      .filter((item) => (!statusFilter || statusFilter === 'all' ? true : item.status === statusFilter))
      .filter((item) => (!serviceFilter || serviceFilter === 'all' ? true : item.serviceType === serviceFilter));

    return res.json({ requests: scoped });
  });

  app.post('/api/requests', rateLimitMiddleware(20, 60_000), (req, res) => {
    const user = resolveSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: 'กรุณายืนยันตัวตนผู้ขอใช้บริการก่อนยื่นคำขอ' });
    }
    if (!isApplicantUser(user)) {
      return res.status(403).json({
        error: 'เฉพาะผู้ขอใช้บริการ (ผู้ประกอบการ OTOP หรือประชาชนทั่วไป) เท่านั้นที่สามารถยื่นคำขอรับบริการได้',
      });
    }

    const serviceType = req.body?.serviceType as ServiceType;
    if (!serviceType || !SERVICE_CATALOG[serviceType]) {
      return res.status(400).json({ error: 'ประเภทบริการไม่ถูกต้อง' });
    }

    let resolvedEnterpriseId = 'citizen-applicant';
    let resolvedEnterpriseName = `ประชาชนทั่วไป (${user.displayName})`;
    let defaultDistrictCode = user.assignedDistrictCode || '4601';

    if (user.role === 'entrepreneur') {
      const enterpriseId = String(req.body?.enterpriseId || '').trim();
      const enterprise = enterprisesStore.find(
        (e) => e.id === enterpriseId && e.ownerUserId === user.id
      );
      if (!enterprise) {
        return res.status(403).json({ error: 'ไม่พบกิจการที่ผูกกับบัญชีผู้ประกอบการของท่าน' });
      }
      resolvedEnterpriseId = enterprise.id;
      resolvedEnterpriseName = enterprise.verified
        ? enterprise.nameTh
        : `${enterprise.nameTh} [รอยืนยันทะเบียน]`;
      defaultDistrictCode = enterprise.districtCode;
    }

    const districtCode = String(req.body?.districtCode || defaultDistrictCode).trim();
    const district = KALASIN_DISTRICTS.find((d) => d.code === districtCode);
    if (!district) {
      return res.status(400).json({ error: 'รหัสอำเภอไม่อยู่ใน 18 อำเภอของจังหวัดกาฬสินธุ์' });
    }

    const title = String(req.body?.title || '').trim();
    const description = String(req.body?.description || '').trim();
    if (title.length < 5 || title.length > 160) {
      return res.status(400).json({ error: 'หัวข้อคำขอต้องมีความยาวระหว่าง 5 ถึง 160 ตัวอักษร' });
    }
    if (description.length < 10 || description.length > 2000) {
      return res.status(400).json({ error: 'รายละเอียดคำขอต้องมีความยาวระหว่าง 10 ถึง 2,000 ตัวอักษร' });
    }

    const asDraft = Boolean(req.body?.asDraft);
    const initialStatus: RequestStatus = asDraft ? 'ฉบับร่าง' : 'ส่งคำขอแล้ว';

    const rawAttachments = Array.isArray(req.body?.attachments) ? req.body.attachments.slice(0, 5) : [];
    const validatedAttachments = [];
    for (const att of rawAttachments) {
      const check = sanitizeAttachmentMeta(att);
      if (!check.ok) {
        return res.status(400).json({ error: check.error });
      }
      validatedAttachments.push({
        id: `att-${crypto.randomBytes(4).toString('hex')}`,
        fileName: check.fileName,
        mimeType: check.mimeType,
        sizeBytes: check.sizeBytes,
        uploadedAt: new Date().toISOString(),
        uploadedBy: user.id,
        scanStatus: 'validated_metadata' as const,
      });
    }

    const formPayloadInput =
      req.body?.formPayload && typeof req.body.formPayload === 'object' ? req.body.formPayload : {};
    const sanitizedPayload: Record<string, string> = {};
    for (const [k, v] of Object.entries(formPayloadInput).slice(0, 12)) {
      sanitizedPayload[String(k).slice(0, 50)] = String(v ?? '').slice(0, 500);
    }

    const seqNum = String(requestsStore.length + 1).padStart(4, '0');
    const nowIso = new Date().toISOString();
    const newReq: ServiceRequest = {
      id: `req-${crypto.randomBytes(4).toString('hex')}`,
      trackingCode: `KSN-2569-${seqNum}`,
      serviceType,
      serviceTitleTh: SERVICE_CATALOG[serviceType].titleTh,
      title,
      description,
      districtCode: district.code,
      districtNameTh: district.nameTh,
      enterpriseId: resolvedEnterpriseId,
      enterpriseNameTh: resolvedEnterpriseName,
      ownerUserId: user.id,
      status: initialStatus,
      slaLabel: 'รอยืนยันเกณฑ์ SLA จากจังหวัด',
      formPayload: sanitizedPayload,
      attachments: validatedAttachments,
      history: [
        {
          id: `hist-${crypto.randomBytes(4).toString('hex')}`,
          fromStatus: null,
          toStatus: initialStatus,
          actorId: user.id,
          actorName: user.displayName,
          actorRole: user.role,
          reason: asDraft ? 'บันทึกฉบับร่างคำขอรับบริการ' : 'ยื่นคำขอรับบริการเข้าสู่ระบบ',
          timestamp: nowIso,
        },
      ],
      comments: [],
      createdAt: nowIso,
      updatedAt: nowIso,
      isSampleData: true,
    };

    requestsStore.unshift(newReq);
    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: asDraft ? 'CREATE_REQUEST_DRAFT' : 'SUBMIT_REQUEST',
      targetType: 'request',
      targetId: newReq.trackingCode,
      outcome: 'SUCCESS',
      detail: `${newReq.serviceTitleTh} · อ.${newReq.districtNameTh}`,
    });

    return res.status(201).json({ request: newReq });
  });

  app.post('/api/requests/:id/transition', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
    }
    const target = requestsStore.find((r) => r.id === req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'ไม่พบคำขอที่ระบุ' });
    }

    const toStatus = req.body?.toStatus as RequestStatus;
    const reason = String(req.body?.reason || '').trim();
    const assignOfficerId = String(req.body?.assignOfficerId || '').trim();

    const allowedNext = STATUS_TRANSITIONS[target.status] || [];
    if (!allowedNext.includes(toStatus)) {
      return res.status(400).json({
        error: `ไม่สามารถเปลี่ยนสถานะจาก "${target.status}" เป็น "${toStatus}" ได้ตามขั้นตอนที่กำหนด`,
      });
    }

    // Applicant (entrepreneur or citizen) may only submit own draft or respond to รอข้อมูลเพิ่มเติม -> รอตรวจสอบ
    if (isApplicantUser(user)) {
      if (target.ownerUserId !== user.id) {
        return res.status(403).json({ error: 'ไม่มีสิทธิ์แก้ไขคำขอของผู้ขอใช้บริการรายอื่น' });
      }
      const applicantAllowed =
        (target.status === 'ฉบับร่าง' && toStatus === 'ส่งคำขอแล้ว') ||
        (target.status === 'รอข้อมูลเพิ่มเติม' && toStatus === 'รอตรวจสอบ');
      if (!applicantAllowed) {
        return res.status(403).json({ error: 'ผู้ขอใช้บริการไม่มีสิทธิ์เปลี่ยนสถานะนี้' });
      }
    } else if (!canProcessRequest(user, target)) {
      appendAuditLog({
        actorId: user.id,
        actorName: user.displayName,
        actorRole: user.role,
        action: 'DENIED_REQUEST_TRANSITION',
        targetType: 'request',
        targetId: target.trackingCode,
        outcome: 'DENIED',
        detail: `พยายามเปลี่ยนสถานะคำขอข้ามเขตพื้นที่หรือไม่มีสิทธิ์ (${user.roleLabelTh})`,
      });
      return res.status(403).json({
        error: 'ไม่มีสิทธิ์ดำเนินการคำขอในพื้นที่หรือประเภทบริการนี้',
      });
    }

    if (
      ['รอข้อมูลเพิ่มเติม', 'ไม่รับคำขอ', 'ปิดคำขอ', 'มอบหมายแล้ว'].includes(toStatus) &&
      reason.length < 4
    ) {
      return res.status(400).json({ error: 'กรุณาระบุเหตุผลประกอบการเปลี่ยนสถานะอย่างน้อย 4 ตัวอักษร' });
    }

    if (toStatus === 'มอบหมายแล้ว') {
      const officer = usersStore.find(
        (u) =>
          u.id === (assignOfficerId || user.id) &&
          ['district_officer', 'provincial_officer', 'central_officer'].includes(u.role)
      );
      if (!officer) {
        return res.status(400).json({ error: 'ไม่พบเจ้าหน้าที่ผู้รับมอบหมายที่ถูกต้อง' });
      }
      if (
        officer.role === 'district_officer' &&
        officer.assignedDistrictCode !== target.districtCode
      ) {
        return res.status(400).json({
          error: 'ไม่สามารถมอบหมายเจ้าหน้าที่อำเภอที่ไม่ตรงกับอำเภอของคำขอได้',
        });
      }
      target.assignedOfficerId = officer.id;
      target.assignedOfficerName = officer.displayName;
    }

    const fromStatus = target.status;
    target.status = toStatus;
    target.updatedAt = new Date().toISOString();
    target.history.push({
      id: `hist-${crypto.randomBytes(4).toString('hex')}`,
      fromStatus,
      toStatus,
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      reason: reason || `เปลี่ยนสถานะเป็น ${toStatus}`,
      timestamp: target.updatedAt,
    });

    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'REQUEST_STATUS_TRANSITION',
      targetType: 'request',
      targetId: target.trackingCode,
      outcome: 'SUCCESS',
      detail: `${fromStatus} -> ${toStatus}${reason ? ` (${reason})` : ''}`,
    });

    return res.json({ request: target });
  });

  app.post('/api/requests/:id/comments', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user) return res.status(401).json({ error: 'กรุณาเข้าสู่ระบบ' });
    const target = requestsStore.find((r) => r.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'ไม่พบคำขอ' });
    if (!canAccessRequest(user, target)) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์แสดงความคิดเห็นในคำขอนี้' });
    }
    const message = String(req.body?.message || '').trim();
    if (message.length < 2 || message.length > 1000) {
      return res.status(400).json({ error: 'ข้อความต้องมีความยาว 2 ถึง 1,000 ตัวอักษร' });
    }
    const internalOnly =
      !isApplicantUser(user) && Boolean(req.body?.internalOnly);

    const createdAt = new Date().toISOString();
    target.comments.push({
      id: `cmt-${crypto.randomBytes(4).toString('hex')}`,
      authorId: user.id,
      authorName: user.displayName,
      authorRole: user.role,
      message,
      internalOnly,
      createdAt,
    });
    target.updatedAt = createdAt;

    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'REQUEST_COMMENT_ADDED',
      targetType: 'request',
      targetId: target.trackingCode,
      outcome: 'SUCCESS',
      detail: internalOnly ? 'บันทึกหมายเหตุภายในเจ้าหน้าที่' : 'ส่งข้อความตอบกลับคำขอ',
    });

    return res.json({ request: target });
  });

  app.post('/api/requests/:id/evaluate', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user || !isApplicantUser(user)) {
      return res.status(403).json({ error: 'เฉพาะผู้ขอใช้บริการเจ้าของคำขอเท่านั้นที่ประเมินได้' });
    }
    const target = requestsStore.find((r) => r.id === req.params.id);
    if (!target || target.ownerUserId !== user.id) {
      return res.status(403).json({ error: 'ไม่พบคำขอหรือไม่มีสิทธิ์ประเมินคำขอนี้' });
    }
    if (!['เสร็จสิ้น', 'ปิดคำขอ'].includes(target.status)) {
      return res.status(400).json({ error: 'ประเมินได้เมื่อคำขออยู่ในสถานะเสร็จสิ้นหรือปิดคำขอเท่านั้น' });
    }
    const rating = Number(req.body?.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'คะแนนความพึงพอใจต้องอยู่ระหว่าง 1 ถึง 5' });
    }
    target.evaluation = {
      rating,
      comment: String(req.body?.comment || '').trim().slice(0, 500),
      submittedAt: new Date().toISOString(),
    };
    target.updatedAt = target.evaluation.submittedAt;
    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'REQUEST_EVALUATION_SUBMITTED',
      targetType: 'request',
      targetId: target.trackingCode,
      outcome: 'SUCCESS',
      detail: `ประเมินความพึงพอใจ ${rating}/5`,
    });
    return res.json({ request: target });
  });

  // Knowledge Base (Role & Area Scoped + Draft/Approve Separation)
  app.get('/api/knowledge', (req, res) => {
    const user = resolveSessionUser(req);
    const includeDrafts = req.query.includeDrafts === 'true';
    const serviceFilter = String(req.query.serviceType || 'all');
    const q = String(req.query.q || '').trim().toLowerCase();

    const docs = knowledgeStore.filter((doc) => {
      if (!canAccessKnowledgeDoc(user, doc, includeDrafts)) return false;
      if (serviceFilter !== 'all' && doc.serviceType !== serviceFilter) return false;
      if (
        q &&
        !doc.title.toLowerCase().includes(q) &&
        !doc.summary.toLowerCase().includes(q) &&
        !doc.content.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return res.json({ documents: docs });
  });

  app.post('/api/knowledge', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user || !['content_editor', 'provincial_officer'].includes(user.role)) {
      return res.status(403).json({ error: 'เฉพาะผู้ดูแลเนื้อหาหรือเจ้าหน้าที่จังหวัดเท่านั้นที่สร้างเนื้อหาได้' });
    }
    const title = String(req.body?.title || '').trim();
    const summary = String(req.body?.summary || '').trim();
    const content = String(req.body?.content || '').trim();
    const sourceName = String(req.body?.sourceName || '').trim();
    const effectiveDate = String(req.body?.effectiveDate || '2569-12-05').trim();
    const serviceType = req.body?.serviceType as ServiceType;
    const accessLevel = (req.body?.accessLevel || 'public') as KnowledgeAccessLevel;
    const districtScope = String(req.body?.districtScope || 'all').trim();

    if (!title || !summary || !content || !sourceName || !SERVICE_CATALOG[serviceType]) {
      return res.status(400).json({ error: 'กรุณากรอกข้อมูลเอกสารความรู้และแหล่งอ้างอิงให้ครบถ้วน' });
    }

    const nowIso = new Date().toISOString();
    const created = {
      id: `doc-${crypto.randomBytes(3).toString('hex')}`,
      title,
      serviceType,
      districtScope,
      sourceName,
      effectiveDate,
      accessLevel,
      // Always created as pending_approval or draft — never auto-approved!
      status: req.body?.submitForApproval ? ('pending_approval' as const) : ('draft' as const),
      summary,
      content,
      authorId: user.id,
      authorName: user.displayName,
      updatedAt: nowIso,
      isSampleData: true,
    };
    knowledgeStore.unshift(created);
    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'CREATE_KNOWLEDGE_DRAFT',
      targetType: 'knowledge',
      targetId: created.id,
      outcome: 'SUCCESS',
      detail: `สร้างเอกสารฉบับร่าง (${created.status}): ${created.title}`,
    });

    return res.status(201).json({ document: created });
  });

  app.patch('/api/knowledge/:id', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user || !['content_editor', 'provincial_officer'].includes(user.role)) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์แก้ไขเอกสารความรู้' });
    }
    const doc = knowledgeStore.find((d) => d.id === req.params.id);
    if (!doc) return res.status(404).json({ error: 'ไม่พบเอกสาร' });

    if (req.body?.status === 'approved' && user.role === 'content_editor') {
      appendAuditLog({
        actorId: user.id,
        actorName: user.displayName,
        actorRole: user.role,
        action: 'DENIED_SELF_APPROVAL',
        targetType: 'knowledge',
        targetId: doc.id,
        outcome: 'DENIED',
        detail: 'ผู้ดูแลเนื้อหาพยายามอนุมัติเผยแพร่เนื้อหาด้วยตนเอง (ถูกปฏิเสธตามนโยบายแยกหน้าที่)',
      });
      return res.status(403).json({
        error: 'ผู้ดูแลเนื้อหาไม่มีสิทธิ์อนุมัติเผยแพร่ด้วยตนเอง ต้องส่งให้เจ้าหน้าที่จังหวัดตรวจสอบและอนุมัติ',
      });
    }

    if (req.body?.title) doc.title = String(req.body.title).trim();
    if (req.body?.summary) doc.summary = String(req.body.summary).trim();
    if (req.body?.content) doc.content = String(req.body.content).trim();
    if (req.body?.submitForApproval) doc.status = 'pending_approval';
    doc.updatedAt = new Date().toISOString();

    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'UPDATE_KNOWLEDGE_DRAFT',
      targetType: 'knowledge',
      targetId: doc.id,
      outcome: 'SUCCESS',
      detail: `ปรับปรุงเอกสาร (${doc.status})`,
    });

    return res.json({ document: doc });
  });

  app.post('/api/knowledge/:id/approve', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user || user.role !== 'provincial_officer') {
      if (user) {
        appendAuditLog({
          actorId: user.id,
          actorName: user.displayName,
          actorRole: user.role,
          action: 'DENIED_KNOWLEDGE_APPROVAL',
          targetType: 'knowledge',
          targetId: req.params.id,
          outcome: 'DENIED',
          detail: `บทบาท ${user.roleLabelTh} ไม่มีสิทธิ์อนุมัติเผยแพร่ความรู้`,
        });
      }
      return res.status(403).json({
        error: 'เฉพาะเจ้าหน้าที่จังหวัดผู้อนุมัติเท่านั้นที่สามารถเผยแพร่เอกสารเข้าสู่คลัง RAG ได้',
      });
    }

    const doc = knowledgeStore.find((d) => d.id === req.params.id);
    if (!doc) return res.status(404).json({ error: 'ไม่พบเอกสาร' });

    doc.status = 'approved';
    doc.approvedById = user.id;
    doc.approvedByName = user.displayName;
    doc.approvedAt = new Date().toISOString();
    doc.updatedAt = doc.approvedAt;

    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'APPROVE_KNOWLEDGE_DOC',
      targetType: 'knowledge',
      targetId: doc.id,
      outcome: 'SUCCESS',
      detail: `อนุมัติเผยแพร่เอกสาร: ${doc.title}`,
    });

    return res.json({ document: doc });
  });

  // Grounded RAG endpoint powered by Gemini 4 Hydrogen (server-side only)
  app.post('/api/rag/query', rateLimitMiddleware(15, 60_000), async (req, res) => {
    const user = resolveSessionUser(req);
    const question = String(req.body?.question || '').trim();
    const serviceType = (req.body?.serviceType || 'all') as ServiceType | 'all';

    if (question.length < 3) {
      return res.status(400).json({ error: 'กรุณาพิมพ์คำถามอย่างน้อย 3 ตัวอักษร' });
    }

    try {
      const result = await queryApprovedKnowledgeRag({ question, serviceType, user });
      return res.json(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'MISSING_GEMINI_API_KEY') {
        return res.status(503).json({
          error:
            'ยังไม่ได้ตั้งค่า GEMINI_API_KEY สำหรับผู้ช่วยตอบคำถาม AI ใน Settings > Secrets ท่านยังสามารถค้นหาและอ่านเอกสารที่ผ่านการอนุมัติได้ตามปกติในรายการเอกสารด้านล่าง',
        });
      }
      console.error('[RAG Error]', msg);
      return res.status(500).json({
        error: 'ไม่สามารถประมวลผลคำถามผ่านบริการ AI ได้ในขณะนี้ กรุณาตรวจสอบคีย์หรือใช้งานการค้นหาเอกสารโดยตรง',
      });
    }
  });

  // 4-Service Grounded Chatbot Endpoint (Real-time SSE Streaming)
  app.post('/api/chat/stream', rateLimitMiddleware(20, 60_000), async (req, res) => {
    const user = resolveSessionUser(req);
    if (!user) {
      return res.status(401).json({
        error: 'กรุณายืนยันตัวตนผู้ขอใช้บริการหรือเข้าสู่ระบบเจ้าหน้าที่ก่อนเริ่มสนทนาในแชทบอต',
      });
    }
    const message = String(req.body?.message || '').trim();
    const serviceCategory = (req.body?.serviceCategory || 'all') as ServiceType | 'all';
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const history = rawHistory
      .filter(
        (h: unknown): h is { sender: 'user' | 'bot'; text: string } =>
          Boolean(h) &&
          typeof h === 'object' &&
          ((h as { sender?: string }).sender === 'user' ||
            (h as { sender?: string }).sender === 'bot') &&
          typeof (h as { text?: string }).text === 'string'
      )
      .slice(-8);

    if (message.length < 2 || message.length > 1000) {
      return res.status(400).json({ error: 'กรุณาพิมพ์ข้อความคำถาม 2 ถึง 1,000 ตัวอักษร' });
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    try {
      const meta = await streamApprovedKnowledgeRag({
        question: message,
        serviceType: serviceCategory,
        user,
        history,
        onChunk: (text) => {
          res.write(`data: ${JSON.stringify({ type: 'chunk', text })}\n\n`);
        },
      });
      res.write(`data: ${JSON.stringify({ type: 'done', ...meta })}\n\n`);
    } catch (err) {
      console.error('[Chat Stream Error]', err);
      res.write(
        `data: ${JSON.stringify({ type: 'error', error: 'ไม่สามารถประมวลผลคำตอบจากบริการ AI ได้ในขณะนี้' })}\n\n`
      );
    } finally {
      res.end();
    }
  });

  // 4-Service Grounded Chatbot Endpoint
  app.post('/api/chat/message', rateLimitMiddleware(20, 60_000), async (req, res) => {
    const user = resolveSessionUser(req);
    if (!user) {
      return res.status(401).json({
        error: 'กรุณายืนยันตัวตนผู้ขอใช้บริการหรือเข้าสู่ระบบเจ้าหน้าที่ก่อนเริ่มสนทนาในแชทบอต',
      });
    }
    const message = String(req.body?.message || '').trim();
    const serviceCategory = (req.body?.serviceCategory || 'all') as ServiceType | 'all';
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const history = rawHistory
      .filter(
        (h: unknown): h is { sender: 'user' | 'bot'; text: string } =>
          Boolean(h) &&
          typeof h === 'object' &&
          ((h as { sender?: string }).sender === 'user' ||
            (h as { sender?: string }).sender === 'bot') &&
          typeof (h as { text?: string }).text === 'string'
      )
      .slice(-8);

    if (message.length < 2 || message.length > 1000) {
      return res.status(400).json({ error: 'กรุณาพิมพ์ข้อความคำถาม 2 ถึง 1,000 ตัวอักษร' });
    }

    try {
      const result = await chatWithApprovedKnowledge({
        message,
        serviceCategory,
        history,
        user,
      });
      return res.json(result);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'MISSING_GEMINI_API_KEY') {
        return res.status(503).json({
          error:
            'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Settings > Secrets สำหรับแชทบอต AI ท่านยังสามารถเลือกอ่านคู่มืออ้างอิงที่ผ่านการอนุมัติ และกด "จบการสนทนาและบันทึกการใช้บริการ" เพื่อเก็บสถิติเข้าแดชบอร์ดได้ตามปกติ',
        });
      }
      console.error('[Chat Error]', msg);
      return res.status(500).json({
        error: 'ไม่สามารถประมวลผลคำตอบจากบริการ AI ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
      });
    }
  });

  // Complete Service Chat & Write to Service_Logs (Google Sheet Mirror)
  app.post('/api/chat/complete', rateLimitMiddleware(20, 60_000), async (req, res) => {
    const user = resolveSessionUser(req);
    if (!user) {
      return res.status(401).json({ error: 'กรุณายืนยันตัวตนก่อนบันทึกการใช้บริการ' });
    }

    const serviceCategory = String(req.body?.serviceCategory || '') as ServiceType;
    if (!SERVICE_CATALOG[serviceCategory]) {
      return res.status(400).json({ error: 'กรุณาเลือกประเภทบริการให้ถูกต้องทั้ง 4 ด้าน' });
    }

    const requestedDistrict = String(
      req.body?.districtCode || user.assignedDistrictCode || ''
    ).trim();
    const effectiveDistrictCode =
      user.role === 'district_officer' && user.assignedDistrictCode
        ? user.assignedDistrictCode
        : requestedDistrict;

    const district = KALASIN_DISTRICTS.find((d) => d.code === effectiveDistrictCode);
    if (!district) {
      return res.status(400).json({ error: 'กรุณาระบุอำเภอภายใน 18 อำเภอของจังหวัดกาฬสินธุ์' });
    }

    const chatSummary = String(req.body?.chatSummary || '').trim();
    if (chatSummary.length < 4 || chatSummary.length > 600) {
      return res.status(400).json({ error: 'กรุณาระบุสรุปเรื่องที่ขอรับคำปรึกษา (4–600 ตัวอักษร)' });
    }

    const isOfficer = ['district_officer', 'provincial_officer', 'central_officer'].includes(
      user.role
    );
    const assistedTargetType =
      isOfficer && req.body?.assistedTargetType === 'citizen'
        ? 'citizen'
        : isOfficer
          ? 'entrepreneur'
          : undefined;

    const rawContactName = String(req.body?.contactName || user.displayName || 'ผู้รับบริการ').trim();
    const visibleName = rawContactName.slice(0, Math.min(12, rawContactName.length));
    const contactNameMasked = `${visibleName}***`;

    const rawPhone = String(req.body?.phone || '').trim();
    const phoneMasked = rawPhone ? maskPhoneNumber(rawPhone) : user.phoneMasked || 'ไม่ระบุ';

    const cleanOtopCode = req.body?.otopCode
      ? String(req.body.otopCode).trim().toUpperCase()
      : user.otopRegistrationCode;

    const entry: ServiceLogEntry = {
      id: `LOG-2569-${String(serviceLogsStore.length + 1).padStart(3, '0')}`,
      createdAt: new Date().toISOString(),
      applicantType: isOfficer
        ? 'officer_assisted'
        : user.applicantType === 'citizen'
          ? 'citizen'
          : 'entrepreneur',
      assistedTargetType,
      otopCode: cleanOtopCode,
      contactNameMasked,
      phoneMasked,
      districtCode: district.code,
      districtNameTh: district.nameTh,
      serviceCategory,
      serviceTitleTh: SERVICE_CATALOG[serviceCategory].titleTh,
      chatSummary,
      messageCount: Math.max(1, Math.min(100, Number(req.body?.messageCount || 1))),
      handledByOfficerId: isOfficer ? user.id : undefined,
      handledByOfficerName: isOfficer ? user.displayName : undefined,
      pdpaConsentAt: new Date().toISOString(),
      sheetSyncStatus: 'synced_local_mirror',
    };

    const saved = await appendServiceLogToSheetMirror(entry);

    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'SERVICE_CHAT_LOGGED',
      targetType: 'rag',
      targetId: saved.id,
      outcome: 'SUCCESS',
      detail: `บันทึกการใช้บริการ ${saved.serviceTitleTh} อ.${saved.districtNameTh} ลง Service_Logs (${saved.sheetSyncStatus})`,
    });

    return res.status(201).json({ log: saved });
  });

  // Super Admin / Admin / Officer District-Separated Dashboard Summary
  app.get('/api/dashboard/summary', (req, res) => {
    const user = resolveSessionUser(req);
    if (
      !user ||
      !['super_admin', 'system_admin', 'provincial_officer', 'district_officer'].includes(
        user.role
      )
    ) {
      return res.status(403).json({
        error: 'ไม่มีสิทธิ์เข้าถึงแดชบอร์ดสรุปผลการใช้บริการ (เฉพาะเจ้าหน้าที่และผู้ดูแลระบบ)',
      });
    }

    const isDistrictScoped = user.role === 'district_officer';
    const scopedDistrictCode = isDistrictScoped ? user.assignedDistrictCode || null : null;

    const visibleDistricts = isDistrictScoped
      ? KALASIN_DISTRICTS.filter((d) => d.code === scopedDistrictCode)
      : KALASIN_DISTRICTS;

    const scopedLogs = isDistrictScoped
      ? serviceLogsStore.filter((l) => l.districtCode === scopedDistrictCode)
      : serviceLogsStore;

    const districts: DistrictDashboardRow[] = visibleDistricts.map((d) => {
      const logs = scopedLogs.filter((l) => l.districtCode === d.code);
      const byService: Record<ServiceType, number> = {
        knowledge_product: 0,
        standards_certification: 0,
        benefits_funding: 0,
        marketing_pr: 0,
      };
      let entrepreneurCount = 0;
      let citizenCount = 0;
      let officerAssistedCount = 0;

      for (const l of logs) {
        byService[l.serviceCategory] += 1;
        if (l.applicantType === 'entrepreneur') entrepreneurCount += 1;
        else if (l.applicantType === 'citizen') citizenCount += 1;
        else if (l.applicantType === 'officer_assisted') officerAssistedCount += 1;
      }

      return {
        districtCode: d.code,
        districtNameTh: d.nameTh,
        totalSessions: logs.length,
        entrepreneurCount,
        citizenCount,
        officerAssistedCount,
        byService,
      };
    });

    const totals = districts.reduce(
      (acc, row) => {
        acc.totalSessions += row.totalSessions;
        acc.entrepreneurCount += row.entrepreneurCount;
        acc.citizenCount += row.citizenCount;
        acc.officerAssistedCount += row.officerAssistedCount;
        acc.byService.knowledge_product += row.byService.knowledge_product;
        acc.byService.standards_certification += row.byService.standards_certification;
        acc.byService.benefits_funding += row.byService.benefits_funding;
        acc.byService.marketing_pr += row.byService.marketing_pr;
        return acc;
      },
      {
        totalSessions: 0,
        entrepreneurCount: 0,
        citizenCount: 0,
        officerAssistedCount: 0,
        byService: {
          knowledge_product: 0,
          standards_certification: 0,
          benefits_funding: 0,
          marketing_pr: 0,
        } as Record<ServiceType, number>,
      }
    );

    return res.json({
      scopeMode: isDistrictScoped ? 'district_only' : 'province_all_18',
      scopedDistrictCode,
      totals,
      districts,
      recentLogs: scopedLogs.slice(0, 50),
    });
  });

  // Google Sheet 5-Tab Blueprint & Sync Snapshot (Super Admin / Admin / Provincial Officer)
  app.get('/api/sheets/snapshot', async (req, res) => {
    const user = resolveSessionUser(req);
    if (
      !user ||
      !['super_admin', 'system_admin', 'provincial_officer'].includes(user.role)
    ) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์ดูสถานะการเชื่อมต่อ Google Sheet' });
    }
    await ensureEnterprisesSynced();
    return res.json(getGoogleSheetBlueprintSnapshot());
  });

  app.post('/api/sheets/sync-enterprises', rateLimitMiddleware(10, 60_000), async (req, res) => {
    const user = resolveSessionUser(req);
    if (
      !user ||
      !['super_admin', 'system_admin', 'provincial_officer'].includes(user.role)
    ) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์สั่งซิงค์ข้อมูลจาก Google Sheet' });
    }
    const syncResult = await syncEnterprisesFromGoogleSheet(true);
    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'GOOGLE_SHEET_ENTERPRISES_SYNC',
      targetType: 'staging_import',
      targetId: 'Enterprises_Master',
      outcome: 'SUCCESS',
      detail: `ซิงค์ทะเบียนผู้ประกอบการจาก Google Sheet (${syncResult.synced} รายการ, รวมในระบบ ${syncResult.totalStore} รายการ)`,
    });
    return res.json({
      syncResult,
      snapshot: getGoogleSheetBlueprintSnapshot(),
    });
  });

  // Admin & Audit Routes (No automatic access to entrepreneur business requests!)
  app.use('/api/admin', createAdminRouter());

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Preload Enterprises_Master cache from Google Apps Script in background
  syncEnterprisesFromGoogleSheet(true)
    .then((res) => {
      if (res.synced > 0) {
        console.log(`Synced ${res.synced} enterprises from Google Sheet (total store: ${res.totalStore})`);
      }
    })
    .catch((err) => {
      console.warn('Initial Google Sheet sync skipped/failed:', err);
    });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OTOP One Stop Service Kalasin running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
