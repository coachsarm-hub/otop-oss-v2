export type UserRole =
  | 'public'
  | 'entrepreneur'
  | 'district_officer'
  | 'provincial_officer'
  | 'central_officer'
  | 'content_editor'
  | 'system_admin'
  | 'super_admin';

export type ServiceType =
  | 'knowledge_product'
  | 'standards_certification'
  | 'benefits_funding'
  | 'marketing_pr';

export type RequestStatus =
  | 'ฉบับร่าง'
  | 'ส่งคำขอแล้ว'
  | 'รอตรวจสอบ'
  | 'มอบหมายแล้ว'
  | 'กำลังดำเนินการ'
  | 'รอข้อมูลเพิ่มเติม'
  | 'เสร็จสิ้น'
  | 'ปิดคำขอ'
  | 'ไม่รับคำขอ';

export type KnowledgeStatus = 'draft' | 'pending_approval' | 'approved' | 'archived';

export type KnowledgeAccessLevel = 'public' | 'entrepreneur' | 'officer';

export interface District {
  code: string;
  nameTh: string;
  zone: 'กลาง' | 'เหนือ' | 'ใต้' | 'ตะวันออก';
  codeConfirmed: boolean; // false = รอยืนยันรหัสอำเภอมาตรฐานจากจังหวัด
}

export interface UserAccount {
  id: string;
  username?: string;
  displayName: string;
  applicantType?: 'entrepreneur' | 'citizen';
  otopRegistrationCode?: string;
  phoneMasked?: string;
  role: UserRole;
  roleLabelTh: string;
  assignedDistrictCode?: string;
  allowedDistrictCodes?: string[];
  allowedServiceTypes?: ServiceType[];
  linkedEnterpriseIds?: string[];
  mfaRequired: boolean;
  active: boolean;
  isSampleAccount: boolean;
  accountStatus?: 'pending_verification' | 'active' | 'suspended';
  email?: string;
  phone?: string;
  passwordHash?: string;
  mustChangePassword?: boolean;
  verifiedAt?: string;
}

export interface Enterprise {
  id: string;
  registrationCode: string;
  nameTh: string;
  category: string;
  otopStarLevel: string; // e.g., 'รอยืนยันระดับดาว' or sample
  districtCode: string;
  districtNameTh: string;
  subdistrictSample: string;
  ownerUserId: string;
  verified: boolean;
  contactChannelSample: string;
  salesChannelSample: string;
  ohkShopLinked: boolean;
  ohkShopStatus: 'not_linked' | 'pending_authorization';
  isSampleData: boolean;
}

export type OtopProductCategory =
  | 'อาหาร'
  | 'เครื่องดื่ม'
  | 'ผ้าและเครื่องแต่งกาย'
  | 'ของใช้ ของตกแต่ง ของที่ระลึก'
  | 'สมุนไพรที่ไม่ใช่อาหาร';

export interface OtopProduct {
  id: string;
  otopCode: string;
  productNameTh: string;
  category: OtopProductCategory;
  enterpriseNameTh: string;
  districtCode: string;
  districtNameTh: string;
  starCount: number;
  starLevel: string;
  description: string;
  priceRangeSample: string;
  publicSalesChannel: string;
  imageUrl: string;
  externalShopUrl: string;
  status: 'approved' | 'pending';
  isSampleData: boolean;
}

export interface RequestAttachment {
  id: string;
  fileName: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/png';
  sizeBytes: number;
  uploadedAt: string;
  uploadedBy: string;
  scanStatus: 'validated_metadata';
}

export interface RequestStatusHistoryItem {
  id: string;
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  reason: string;
  timestamp: string;
}

export interface RequestComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  message: string;
  internalOnly: boolean;
  createdAt: string;
}

export interface SatisfactionEvaluation {
  rating: number; // 1-5
  comment: string;
  submittedAt: string;
}

export interface ServiceRequest {
  id: string;
  trackingCode: string;
  serviceType: ServiceType;
  serviceTitleTh: string;
  title: string;
  description: string;
  districtCode: string;
  districtNameTh: string;
  enterpriseId: string;
  enterpriseNameTh: string;
  ownerUserId: string;
  assignedOfficerId?: string;
  assignedOfficerName?: string;
  status: RequestStatus;
  slaLabel: string; // Always "รอยืนยันเกณฑ์ SLA จากจังหวัด" until confirmed
  formPayload: Record<string, string>;
  attachments: RequestAttachment[];
  history: RequestStatusHistoryItem[];
  comments: RequestComment[];
  evaluation?: SatisfactionEvaluation;
  createdAt: string;
  updatedAt: string;
  isSampleData: boolean;
}

export interface KnowledgeDocument {
  id: string;
  title: string;
  serviceType: ServiceType;
  districtScope: string; // 'all' or specific districtCode
  sourceName: string;
  effectiveDate: string;
  accessLevel: KnowledgeAccessLevel;
  status: KnowledgeStatus;
  summary: string;
  content: string;
  authorId: string;
  authorName: string;
  approvedById?: string;
  approvedByName?: string;
  approvedAt?: string;
  updatedAt: string;
  isSampleData: boolean;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'anonymous';
  action: string;
  targetType: 'auth' | 'request' | 'knowledge' | 'user_role' | 'staging_import' | 'rag' | 'security';
  targetId: string;
  outcome: 'SUCCESS' | 'DENIED' | 'ERROR';
  detail: string;
}

export interface StagingDryRunReport {
  snapshotDate: string;
  totalRowsScanned: number;
  validRows: number;
  flaggedDuplicateCandidates: number;
  flaggedInvalidDistrict: number;
  flaggedAbnormalDate: number;
  autoMergedCount: number; // Must always be 0 per policy
  warnings: string[];
  sampleAnomalies: Array<{
    rowNumber: number;
    enterpriseCode: string;
    districtRaw: string;
    issue: string;
    resolution: string;
  }>;
}

export interface ChatCitation {
  docId: string;
  title: string;
  sourceName: string;
  effectiveDate: string;
}

export interface ServiceChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  serviceCategory?: ServiceType;
  citations?: ChatCitation[];
  grounded?: boolean;
  timestamp: string;
}

export interface ServiceLogEntry {
  id: string;
  createdAt: string;
  applicantType: 'entrepreneur' | 'citizen' | 'officer_assisted';
  assistedTargetType?: 'entrepreneur' | 'citizen';
  otopCode?: string;
  contactNameMasked: string;
  phoneMasked: string;
  districtCode: string;
  districtNameTh: string;
  serviceCategory: ServiceType;
  serviceTitleTh: string;
  chatSummary: string;
  messageCount: number;
  handledByOfficerId?: string;
  handledByOfficerName?: string;
  pdpaConsentAt: string;
  sheetSyncStatus: 'synced_local_mirror' | 'synced_google_sheet' | 'pending_sheet_webhook';
}

export interface DistrictDashboardRow {
  districtCode: string;
  districtNameTh: string;
  totalSessions: number;
  entrepreneurCount: number;
  citizenCount: number;
  officerAssistedCount: number;
  byService: Record<ServiceType, number>;
}

