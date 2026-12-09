import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import type {
  Enterprise,
  KnowledgeDocument,
  ServiceRequest,
  UserAccount,
  UserRole,
} from '../src/types/otop.ts';
import {
  KALASIN_DISTRICTS,
  ROLE_LABELS,
  appendAuditLog,
  enterprisesStore,
  usersStore,
} from './store.ts';

export interface AuthSession {
  token: string;
  userId: string;
  createdAt: number;
  expiresAt: number;
  mfaVerified: boolean;
  revoked: boolean;
}

interface PendingMfaChallenge {
  challengeId: string;
  userId: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
}

const SESSION_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MFA_TTL_MS = 5 * 60 * 1000; // 5 minutes
const HUMAN_TTL_MS = 10 * 60 * 1000; // 10 minutes
const LOCKOUT_TTL_MS = 5 * 60 * 1000; // 5 minutes lockout after 5 wrong passwords
const sessions = new Map<string, AuthSession>();
const pendingChallenges = new Map<string, PendingMfaChallenge>();
const humanChallenges = new Map<string, { answer: number; expiresAt: number }>();
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const failedLoginBuckets = new Map<string, { count: number; lockedUntil: number }>();

export type PortalKey = 'province' | 'editorial' | 'admin';

export const PORTAL_ALLOWED_ROLES: Record<PortalKey, UserRole[]> = {
  province: ['provincial_officer', 'central_officer'],
  editorial: ['content_editor'],
  admin: ['system_admin', 'super_admin'],
};

export function isLoginLocked(username: string): { locked: boolean; retryAfterSec: number } {
  const key = username.trim().toLowerCase();
  if (!key) return { locked: false, retryAfterSec: 0 };
  const entry = failedLoginBuckets.get(key);
  if (!entry) return { locked: false, retryAfterSec: 0 };
  if (entry.lockedUntil > Date.now()) {
    return {
      locked: true,
      retryAfterSec: Math.ceil((entry.lockedUntil - Date.now()) / 1000),
    };
  }
  if (entry.lockedUntil > 0 && Date.now() >= entry.lockedUntil) {
    failedLoginBuckets.delete(key);
  }
  return { locked: false, retryAfterSec: 0 };
}

export function recordFailedLoginAttempt(username: string): boolean {
  const key = username.trim().toLowerCase();
  if (!key) return false;
  const current = failedLoginBuckets.get(key) || { count: 0, lockedUntil: 0 };
  current.count += 1;
  if (current.count >= 5) {
    current.lockedUntil = Date.now() + LOCKOUT_TTL_MS;
    failedLoginBuckets.set(key, current);
    return true;
  }
  failedLoginBuckets.set(key, current);
  return false;
}

export function clearFailedLoginAttempts(username: string): void {
  const key = username.trim().toLowerCase();
  if (key) failedLoginBuckets.delete(key);
}

// Server-side scrypt credential store for officer accounts (never hardcoded)
let claimedOfficerHash: { salt: string; hashHex: string } | null = null;

export function createHumanChallenge(): {
  challengeId: string;
  questionTh: string;
} {
  const a = crypto.randomInt(2, 9);
  const b = crypto.randomInt(1, 9);
  const challengeId = crypto.randomBytes(12).toString('hex');
  humanChallenges.set(challengeId, {
    answer: a + b,
    expiresAt: Date.now() + HUMAN_TTL_MS,
  });
  return {
    challengeId,
    questionTh: `${a} + ${b} = ?`,
  };
}

export function verifyHumanChallenge(challengeId: string, answerRaw: string | number): boolean {
  const item = humanChallenges.get(challengeId);
  if (!item || Date.now() > item.expiresAt) {
    if (item) humanChallenges.delete(challengeId);
    return false;
  }
  const num = Number(String(answerRaw).trim());
  const ok = Number.isInteger(num) && num === item.answer;
  if (ok) {
    humanChallenges.delete(challengeId);
  }
  return ok;
}

function hashCode(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export function isOfficerCredentialConfigured(): boolean {
  const envPass = process.env.OFFICER_PASSCODE?.trim();
  return Boolean(envPass) || claimedOfficerHash !== null;
}

export function claimFirstRunOfficerPassword(
  password: string
): { ok: true } | { ok: false; error: string } {
  if (isOfficerCredentialConfigured()) {
    return { ok: false, error: 'รหัสผ่านเจ้าหน้าที่ถูกตั้งค่าไว้แล้ว ไม่สามารถตั้งซ้ำได้' };
  }
  const clean = password.trim();
  if (clean.length < 6 || clean.length > 64) {
    return { ok: false, error: 'รหัสผ่านต้องมีความยาว 6 ถึง 64 ตัวอักษร' };
  }
  const salt = crypto.randomBytes(16).toString('hex');
  claimedOfficerHash = {
    salt,
    hashHex: hashPasswordScrypt(clean, salt),
  };
  return { ok: true };
}

export function verifyOfficerPassword(password: string): boolean {
  const envPass = process.env.OFFICER_PASSCODE?.trim();
  if (envPass) {
    const a = Buffer.from(password);
    const b = Buffer.from(envPass);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  if (!claimedOfficerHash) return false;
  const candidateHex = hashPasswordScrypt(password, claimedOfficerHash.salt);
  return crypto.timingSafeEqual(
    Buffer.from(candidateHex, 'hex'),
    Buffer.from(claimedOfficerHash.hashHex, 'hex')
  );
}

export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 7) return '***';
  return `${digits.slice(0, 3)}-xxx-${digits.slice(-4)}`;
}

export function rateLimitMiddleware(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      return res.status(429).json({
        error: 'มีคำขอเข้ามามากเกินกำหนด กรุณารอสักครู่แล้วลองใหม่อีกครั้ง',
      });
    }
    bucket.count += 1;
    return next();
  };
}

export function createMfaChallenge(user: UserAccount): {
  challengeId: string;
  sandboxCode?: string;
  expiresInSeconds: number;
} {
  const challengeId = crypto.randomBytes(16).toString('hex');
  const rawCode = String(crypto.randomInt(100000, 999999));
  pendingChallenges.set(challengeId, {
    challengeId,
    userId: user.id,
    codeHash: hashCode(rawCode),
    expiresAt: Date.now() + MFA_TTL_MS,
    attempts: 0,
  });

  return {
    challengeId,
    // Exposed ONLY in non-production preview so evaluators can test OTP/MFA without SMS gateway
    sandboxCode: process.env.NODE_ENV === 'production' ? undefined : rawCode,
    expiresInSeconds: Math.floor(MFA_TTL_MS / 1000),
  };
}

export function registerOrResolveApplicant(input: {
  applicantType: 'entrepreneur' | 'citizen';
  otopCode?: string;
  fullName: string;
  phone: string;
  districtCode: string;
}): { ok: true; user: UserAccount; enterpriseStatusNote: string } | { ok: false; error: string } {
  const fullName = input.fullName.trim();
  const phoneDigits = input.phone.replace(/\D/g, '');
  const district = KALASIN_DISTRICTS.find((d) => d.code === input.districtCode);

  if (fullName.length < 2 || fullName.length > 100) {
    return { ok: false, error: 'กรุณาระบุชื่อ-สกุล (ความยาว 2 ถึง 100 ตัวอักษร)' };
  }
  if (phoneDigits.length < 9 || phoneDigits.length > 10) {
    return { ok: false, error: 'กรุณาระบุเบอร์โทรศัพท์ 9-10 หลักให้ถูกต้อง' };
  }
  if (!district) {
    return { ok: false, error: 'กรุณาเลือกอำเภอภายใน 18 อำเภอของจังหวัดกาฬสินธุ์' };
  }

  const maskedPhone = maskPhoneNumber(phoneDigits);

  if (input.applicantType === 'entrepreneur') {
    const cleanOtopCode = String(input.otopCode || '').trim().toUpperCase();
    if (cleanOtopCode.length < 4 || cleanOtopCode.length > 40) {
      return { ok: false, error: 'กรุณากรอกเลขผู้ประกอบการ OTOP อย่างน้อย 4 ตัวอักษร' };
    }

    // Match strictly by exact OTOP registration code (never auto-merge by duplicate name or phone)
    const existingEnt = enterprisesStore.find(
      (e) => e.registrationCode.toUpperCase() === cleanOtopCode
    );

    if (existingEnt) {
      let ownerUser = usersStore.find((u) => u.id === existingEnt.ownerUserId && u.active);
      if (!ownerUser) {
        ownerUser = {
          id: `usr-ent-${crypto.randomBytes(3).toString('hex')}`,
          displayName: `${fullName} (${existingEnt.nameTh})`,
          applicantType: 'entrepreneur',
          otopRegistrationCode: existingEnt.registrationCode,
          phoneMasked: maskedPhone,
          role: 'entrepreneur',
          roleLabelTh: ROLE_LABELS.entrepreneur,
          assignedDistrictCode: existingEnt.districtCode,
          linkedEnterpriseIds: [existingEnt.id],
          mfaRequired: false,
          active: true,
          isSampleAccount: true,
        };
        usersStore.push(ownerUser);
        existingEnt.ownerUserId = ownerUser.id;
      } else {
        ownerUser.phoneMasked = maskedPhone;
      }
      return {
        ok: true,
        user: ownerUser,
        enterpriseStatusNote: existingEnt.verified
          ? `พบทะเบียนกิจการในระบบ: ${existingEnt.nameTh}`
          : `พบเลขผู้ประกอบการในคิวรอยืนยัน: ${existingEnt.nameTh}`,
      };
    }

    // Open access: register a new pending-verification enterprise & user without auto-merging
    const newUserId = `usr-ent-${crypto.randomBytes(3).toString('hex')}`;
    const newEntId = `ent-reg-${crypto.randomBytes(3).toString('hex')}`;
    const newEnterprise: Enterprise = {
      id: newEntId,
      registrationCode: cleanOtopCode,
      nameTh: `กิจการ OTOP รหัส ${cleanOtopCode} (ผู้ยื่น: ${fullName})`,
      category: 'รอตรวจสอบหมวดหมู่จากทะเบียนจังหวัด',
      otopStarLevel: 'รอยืนยันทะเบียนกิจการจากเจ้าหน้าที่',
      districtCode: district.code,
      districtNameTh: district.nameTh,
      subdistrictSample: 'รอยืนยันตำบล',
      ownerUserId: newUserId,
      verified: false,
      contactChannelSample: `โทรศัพท์ ${maskedPhone} (ผู้ยื่นคำขอ)`,
      salesChannelSample: 'รอยืนยันช่องทางจำหน่าย',
      ohkShopLinked: false,
      ohkShopStatus: 'pending_authorization',
      isSampleData: true,
    };
    enterprisesStore.push(newEnterprise);

    const newUser: UserAccount = {
      id: newUserId,
      displayName: fullName,
      applicantType: 'entrepreneur',
      otopRegistrationCode: cleanOtopCode,
      phoneMasked: maskedPhone,
      role: 'entrepreneur',
      roleLabelTh: ROLE_LABELS.entrepreneur,
      assignedDistrictCode: district.code,
      linkedEnterpriseIds: [newEntId],
      mfaRequired: false,
      active: true,
      isSampleAccount: true,
    };
    usersStore.push(newUser);

    appendAuditLog({
      actorId: newUserId,
      actorName: fullName,
      actorRole: 'entrepreneur',
      action: 'APPLICANT_NEW_OTOP_STAGED',
      targetType: 'auth',
      targetId: cleanOtopCode,
      outcome: 'SUCCESS',
      detail: `ผู้ประกอบการลงทะเบียนเข้าใช้งานด้วยเลข ${cleanOtopCode} อ.${district.nameTh} (รอยืนยันทะเบียน ไม่รวมข้อมูลซ้ำอัตโนมัติ)`,
    });

    return {
      ok: true,
      user: newUser,
      enterpriseStatusNote: `บันทึกเลขผู้ประกอบการ ${cleanOtopCode} ในสถานะ "รอยืนยันทะเบียนกิจการจากเจ้าหน้าที่" เรียบร้อย`,
    };
  }

  // Open access for ประชาชนทั่วไป (Citizen applicant)
  const citizenId = `usr-cit-${crypto.randomBytes(3).toString('hex')}`;
  const citizenUser: UserAccount = {
    id: citizenId,
    displayName: fullName,
    applicantType: 'citizen',
    phoneMasked: maskedPhone,
    role: 'public',
    roleLabelTh: 'ประชาชนทั่วไป (ผู้ขอใช้บริการ)',
    assignedDistrictCode: district.code,
    mfaRequired: false,
    active: true,
    isSampleAccount: true,
  };
  usersStore.push(citizenUser);

  appendAuditLog({
    actorId: citizenId,
    actorName: fullName,
    actorRole: 'public',
    action: 'CITIZEN_APPLICANT_CHALLENGE',
    targetType: 'auth',
    targetId: district.code,
    outcome: 'SUCCESS',
    detail: `ประชาชนทั่วไปเริ่มยืนยันตัวตนเพื่อขอรับบริการ อ.${district.nameTh}`,
  });

  return {
    ok: true,
    user: citizenUser,
    enterpriseStatusNote: `เปิดสิทธิ์ผู้ขอใช้บริการสำหรับประชาชนทั่วไป (อ.${district.nameTh})`,
  };
}

export function issueDirectApplicantSession(input: {
  applicantType: 'entrepreneur' | 'citizen';
  otopCode?: string;
  fullName: string;
  phone?: string;
  districtCode: string;
  pdpaConsent: boolean;
  humanChallengeId: string;
  humanAnswer: string;
}):
  | {
      ok: true;
      token: string;
      user: UserAccount;
      districtNameTh: string;
      enterpriseNameTh?: string;
      expiresAt: number;
    }
  | { ok: false; error: string } {
  if (!input.pdpaConsent) {
    return {
      ok: false,
      error: 'กรุณาติ๊กยืนยันการให้ข้อมูลและการเก็บข้อมูล (PDPA) ก่อนเข้าใช้บริการ',
    };
  }
  if (!verifyHumanChallenge(input.humanChallengeId, input.humanAnswer)) {
    return {
      ok: false,
      error: 'การยืนยันว่าไม่ใช่หุ่นยนต์ไม่ถูกต้องหรือหมดอายุ กรุณาตอบคำถามใหม่อีกครั้ง',
    };
  }

  const fullName = input.fullName.trim();
  const phoneDigits = String(input.phone || '').replace(/\D/g, '');
  if (fullName.length < 2 || fullName.length > 100) {
    return { ok: false, error: 'กรุณากรอกชื่อ-สกุล (ความยาว 2 ถึง 100 ตัวอักษร)' };
  }

  if (input.applicantType === 'citizen') {
    if (phoneDigits.length < 9 || phoneDigits.length > 10) {
      return { ok: false, error: 'กรุณากรอกเบอร์โทรศัพท์ 9-10 หลักให้ถูกต้อง' };
    }
  } else if (phoneDigits.length > 0 && (phoneDigits.length < 9 || phoneDigits.length > 10)) {
    return { ok: false, error: 'กรุณากรอกเบอร์โทรศัพท์ 9-10 หลักให้ถูกต้อง' };
  }

  const maskedPhone = phoneDigits.length >= 9 ? maskPhoneNumber(phoneDigits) : 'ไม่ระบุ';
  let district = KALASIN_DISTRICTS.find((d) => d.code === input.districtCode);
  let enterpriseNameTh: string | undefined;
  let cleanOtopCode: string | undefined;
  let linkedEnterpriseIds: string[] | undefined;

  if (input.applicantType === 'entrepreneur') {
    cleanOtopCode = String(input.otopCode || '').trim().toUpperCase();
    if (cleanOtopCode.length < 4 || cleanOtopCode.length > 40) {
      return { ok: false, error: 'กรุณากรอกเลขผู้ประกอบการ OTOP อย่างน้อย 4 ตัวอักษร' };
    }
    const matched = enterprisesStore.find(
      (e) => e.registrationCode.toUpperCase() === cleanOtopCode
    );
    if (!matched) {
      return {
        ok: false,
        error:
          'ไม่พบเลขผู้ประกอบการ OTOP นี้ในระบบ กรุณาตรวจสอบเลขทะเบียนหรือเลือกใช้บริการแบบ "ผู้ใช้ทั่วไป"',
      };
    }
    enterpriseNameTh = matched.nameTh;
    linkedEnterpriseIds = [matched.id];
    const matchedDistrict = KALASIN_DISTRICTS.find((d) => d.code === matched.districtCode);
    if (matchedDistrict) {
      district = matchedDistrict;
    }
  }

  if (!district) {
    return { ok: false, error: 'กรุณาเลือกอำเภอภายใน 18 อำเภอของจังหวัดกาฬสินธุ์' };
  }

  // Always issue an isolated session-scoped user ID for direct entry so historical requests of other accounts are never exposed
  const sessionUserId = `usr-chat-${crypto.randomBytes(4).toString('hex')}`;
  const sessionUser: UserAccount = {
    id: sessionUserId,
    displayName: fullName,
    applicantType: input.applicantType,
    otopRegistrationCode: cleanOtopCode,
    phoneMasked: maskedPhone,
    role: input.applicantType === 'entrepreneur' ? 'entrepreneur' : 'public',
    roleLabelTh:
      input.applicantType === 'entrepreneur'
        ? ROLE_LABELS.entrepreneur
        : 'ประชาชนทั่วไป (ผู้ขอใช้บริการ)',
    assignedDistrictCode: district.code,
    linkedEnterpriseIds,
    mfaRequired: false,
    active: true,
    isSampleAccount: true,
  };
  usersStore.push(sessionUser);

  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  sessions.set(token, {
    token,
    userId: sessionUserId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
    mfaVerified: false,
    revoked: false,
  });

  appendAuditLog({
    actorId: sessionUserId,
    actorName: fullName,
    actorRole: sessionUser.role,
    action: 'DIRECT_CHAT_SESSION_STARTED',
    targetType: 'auth',
    targetId: cleanOtopCode || district.code,
    outcome: 'SUCCESS',
    detail: `เริ่มเข้าใช้แชทบริการ (${sessionUser.roleLabelTh}) อ.${district.nameTh} ผ่านการตรวจ PDPA และไม่ใช่หุ่นยนต์`,
  });

  return {
    ok: true,
    token,
    user: sessionUser,
    districtNameTh: district.nameTh,
    enterpriseNameTh,
    expiresAt: now + SESSION_TTL_MS,
  };
}

export function issueDirectSession(
  user: UserAccount,
  mfaVerified = false
): { token: string; user: UserAccount } {
  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  sessions.set(token, {
    token,
    userId: user.id,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
    mfaVerified,
    revoked: false,
  });
  return { token, user };
}

export function verifyMfaAndIssueSession(
  challengeId: string,
  otpCode: string
): { ok: true; token: string; user: UserAccount; expiresAt: number } | { ok: false; error: string } {
  const challenge = pendingChallenges.get(challengeId);
  if (!challenge) {
    return { ok: false, error: 'ไม่พบรหัสคำขอยืนยันตัวตนหรือหมดอายุแล้ว' };
  }
  if (Date.now() > challenge.expiresAt) {
    pendingChallenges.delete(challengeId);
    return { ok: false, error: 'รหัสยืนยันหมดอายุแล้ว กรุณาขอรหัสใหม่' };
  }
  if (challenge.attempts >= 5) {
    pendingChallenges.delete(challengeId);
    appendAuditLog({
      actorId: challenge.userId,
      actorName: challenge.userId,
      actorRole: 'anonymous',
      action: 'MFA_LOCKED',
      targetType: 'auth',
      targetId: challengeId,
      outcome: 'DENIED',
      detail: 'กรอกรหัสยืนยันผิดเกิน 5 ครั้ง ระบบระงับคำขอชั่วคราว',
    });
    return { ok: false, error: 'กรอกรหัสผิดเกินจำนวนครั้งที่กำหนด กรุณาเริ่มเข้าสู่ระบบใหม่' };
  }

  challenge.attempts += 1;
  const candidateHash = hashCode(String(otpCode || '').trim());
  if (!crypto.timingSafeEqual(Buffer.from(candidateHash), Buffer.from(challenge.codeHash))) {
    return { ok: false, error: 'รหัสยืนยันไม่ถูกต้อง' };
  }

  const user = usersStore.find((u) => u.id === challenge.userId && u.active);
  pendingChallenges.delete(challengeId);
  if (!user) {
    return { ok: false, error: 'ไม่พบบัญชีผู้ใช้ที่ใช้งานได้' };
  }

  const token = crypto.randomBytes(32).toString('hex');
  const now = Date.now();
  const session: AuthSession = {
    token,
    userId: user.id,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
    mfaVerified: true,
    revoked: false,
  };
  sessions.set(token, session);

  appendAuditLog({
    actorId: user.id,
    actorName: user.displayName,
    actorRole: user.role,
    action: 'LOGIN_SESSION_ISSUED',
    targetType: 'auth',
    targetId: user.id,
    outcome: 'SUCCESS',
    detail: `เข้าสู่ระบบสำเร็จ (${user.roleLabelTh})`,
  });

  return { ok: true, token, user, expiresAt: session.expiresAt };
}

export function resolveSessionUser(req: Request): UserAccount | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  const session = sessions.get(token);
  if (!session || session.revoked || Date.now() > session.expiresAt) {
    if (session) sessions.delete(token);
    return null;
  }
  const user = usersStore.find((u) => u.id === session.userId && u.active);
  return user || null;
}

export function revokeSessionToken(req: Request): boolean {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice(7).trim();
  const session = sessions.get(token);
  if (!session) return false;
  session.revoked = true;
  sessions.delete(token);
  const user = usersStore.find((u) => u.id === session.userId);
  appendAuditLog({
    actorId: session.userId,
    actorName: user?.displayName || session.userId,
    actorRole: user?.role || 'anonymous',
    action: 'LOGOUT_SESSION_REVOKED',
    targetType: 'auth',
    targetId: session.userId,
    outcome: 'SUCCESS',
    detail: 'เพิกถอน Session Token ออกจากระบบเรียบร้อย',
  });
  return true;
}

export function isApplicantUser(user: UserAccount | null): boolean {
  if (!user) return false;
  return user.role === 'entrepreneur' || (user.role === 'public' && user.applicantType === 'citizen');
}

export function canReadBusinessData(user: UserAccount | null): boolean {
  if (!user) return false;
  if (isApplicantUser(user)) return true;
  // Deny by default; system_admin & content_editor cannot inspect business/request data
  const allowedRoles: UserRole[] = [
    'district_officer',
    'provincial_officer',
    'central_officer',
  ];
  return allowedRoles.includes(user.role);
}

export function canAccessRequest(user: UserAccount | null, item: ServiceRequest): boolean {
  if (!user || !canReadBusinessData(user)) return false;
  if (isApplicantUser(user)) {
    return item.ownerUserId === user.id;
  }
  switch (user.role) {
    case 'district_officer':
      return Boolean(user.assignedDistrictCode && item.districtCode === user.assignedDistrictCode);
    case 'central_officer': {
      const districtOk = Boolean(user.allowedDistrictCodes?.includes(item.districtCode));
      const serviceOk =
        !user.allowedServiceTypes || user.allowedServiceTypes.includes(item.serviceType);
      return districtOk && serviceOk;
    }
    case 'provincial_officer':
      return true;
    default:
      return false;
  }
}

export function canProcessRequest(user: UserAccount | null, item: ServiceRequest): boolean {
  if (!user) return false;
  if (user.role === 'provincial_officer') return true;
  if (user.role === 'district_officer') {
    return Boolean(user.assignedDistrictCode && item.districtCode === user.assignedDistrictCode);
  }
  if (user.role === 'central_officer') {
    const districtOk = Boolean(user.allowedDistrictCodes?.includes(item.districtCode));
    const serviceOk =
      !user.allowedServiceTypes || user.allowedServiceTypes.includes(item.serviceType);
    return districtOk && serviceOk;
  }
  return false;
}

export function canAccessKnowledgeDoc(
  user: UserAccount | null,
  doc: KnowledgeDocument,
  includeDrafts = false
): boolean {
  const role: UserRole = user?.role || 'public';

  if (doc.status !== 'approved') {
    if (!includeDrafts) return false;
    return role === 'content_editor' || role === 'provincial_officer';
  }

  // Access level gate
  if (doc.accessLevel === 'officer') {
    if (!['district_officer', 'provincial_officer', 'central_officer', 'content_editor'].includes(role)) {
      return false;
    }
  } else if (doc.accessLevel === 'entrepreneur') {
    if (
      ![
        'entrepreneur',
        'district_officer',
        'provincial_officer',
        'central_officer',
        'content_editor',
      ].includes(role)
    ) {
      return false;
    }
  }

  // Area scope gate
  if (doc.districtScope !== 'all') {
    if (role === 'district_officer') {
      return user?.assignedDistrictCode === doc.districtScope;
    }
    if (role === 'central_officer') {
      return Boolean(user?.allowedDistrictCodes?.includes(doc.districtScope));
    }
    if (role === 'entrepreneur') {
      return user?.assignedDistrictCode === doc.districtScope;
    }
    if (role === 'public' || role === 'system_admin' || role === 'super_admin') {
      return false;
    }
  }

  return true;
}

export function sanitizeAttachmentMeta(input: {
  fileName?: string;
  mimeType?: string;
  sizeBytes?: number;
}): { ok: true; fileName: string; mimeType: 'application/pdf' | 'image/jpeg' | 'image/png'; sizeBytes: number } | { ok: false; error: string } {
  const rawName = String(input.fileName || '').trim();
  const baseName = rawName.replace(/^.*[\\/]/, '').replace(/[^a-zA-Z0-9ก-๙._-]/g, '_');
  if (!baseName || baseName.length > 120) {
    return { ok: false, error: 'ชื่อไฟล์แนบไม่ถูกต้องหรือยาวเกินไป' };
  }
  const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'] as const;
  if (!allowedTypes.includes(input.mimeType as (typeof allowedTypes)[number])) {
    return { ok: false, error: 'อนุญาตเฉพาะไฟล์ PDF, JPG หรือ PNG เท่านั้น' };
  }
  const size = Number(input.sizeBytes || 0);
  if (!Number.isFinite(size) || size <= 0 || size > 5 * 1024 * 1024) {
    return { ok: false, error: 'ขนาดไฟล์ต้องอยู่ระหว่าง 1 ไบต์ ถึง 5 MB' };
  }
  return {
    ok: true,
    fileName: baseName,
    mimeType: input.mimeType as 'application/pdf' | 'image/jpeg' | 'image/png',
    sizeBytes: Math.round(size),
  };
}
