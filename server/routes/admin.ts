import { Router } from 'express';
import { resolveSessionUser } from '../rbac.ts';
import {
  KALASIN_DISTRICTS,
  appendAuditLog,
  auditLogsStore,
  generateStagingDryRunReport,
  usersStore,
} from '../store.ts';

export function createAdminRouter(): Router {
  const router = Router();

  router.get('/users', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user || !['super_admin', 'system_admin', 'provincial_officer'].includes(user.role)) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์เข้าถึงรายชื่อบัญชีผู้ใช้' });
    }
    return res.json({ users: usersStore });
  });

  router.patch('/users/:id/scope', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user || !['super_admin', 'system_admin'].includes(user.role)) {
      return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่ปรับปรุงสิทธิ์บัญชีได้' });
    }
    const target = usersStore.find((u) => u.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'ไม่พบบัญชีผู้ใช้' });

    if (typeof req.body?.active === 'boolean') {
      target.active = req.body.active;
    }
    if (req.body?.assignedDistrictCode) {
      const district = KALASIN_DISTRICTS.find((d) => d.code === req.body.assignedDistrictCode);
      if (!district) return res.status(400).json({ error: 'รหัสอำเภอไม่ถูกต้อง' });
      target.assignedDistrictCode = district.code;
      target.allowedDistrictCodes = [district.code];
    }

    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'UPDATE_USER_SCOPE',
      targetType: 'user_role',
      targetId: target.id,
      outcome: 'SUCCESS',
      detail: `ปรับปรุงสิทธิ์/สถานะบัญชี ${target.displayName} (active=${target.active}, district=${target.assignedDistrictCode || '-'})`,
    });

    return res.json({ user: target });
  });

  router.post('/users/:id/reissue-credential', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user || !['super_admin', 'system_admin'].includes(user.role)) {
      return res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบเท่านั้นที่ออก Credential ใหม่ได้' });
    }
    const target = usersStore.find((u) => u.id === req.params.id);
    if (!target) return res.status(404).json({ error: 'ไม่พบบัญชีผู้ใช้' });

    target.passwordHash = undefined;
    target.accountStatus = 'pending_verification';
    target.mustChangePassword = true;
    target.verifiedAt = undefined;

    if (req.body?.role) {
      target.role = req.body.role;
    }

    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'REISSUE_OFFICER_CREDENTIAL',
      targetType: 'user_role',
      targetId: target.id,
      outcome: 'SUCCESS',
      detail: `ออก Credential ใหม่ให้บัญชี ${target.username || target.displayName} (สถานะ: pending_verification)`,
    });

    return res.json({ user: target });
  });

  router.get('/audit-logs', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user || !['super_admin', 'system_admin', 'provincial_officer'].includes(user.role)) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์เข้าถึงบันทึก Audit Log' });
    }
    return res.json({ logs: auditLogsStore });
  });

  router.post('/staging-dry-run', (req, res) => {
    const user = resolveSessionUser(req);
    if (!user || !['super_admin', 'system_admin', 'provincial_officer'].includes(user.role)) {
      return res.status(403).json({ error: 'ไม่มีสิทธิ์รันการตรวจสอบ Staging Import' });
    }
    const report = generateStagingDryRunReport();
    appendAuditLog({
      actorId: user.id,
      actorName: user.displayName,
      actorRole: user.role,
      action: 'STAGING_IMPORT_DRY_RUN',
      targetType: 'staging_import',
      targetId: 'snapshot-2569-12-03',
      outcome: 'SUCCESS',
      detail: `รัน dry-run ${report.totalRowsScanned} รายการ (พบต้องตรวจทาน ${report.flaggedDuplicateCandidates + report.flaggedInvalidDistrict + report.flaggedAbnormalDate} รายการ, autoMerged=0)`,
    });
    return res.json({ report });
  });

  return router;
}
