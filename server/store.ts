import crypto from 'crypto';
import {
  flushPersistedStoreSync,
  loadPersistedStore,
  registerSnapshotProvider,
  schedulePersistStore,
} from './persistence.ts';
import type {
  AuditLogEntry,
  District,
  Enterprise,
  KnowledgeDocument,
  OtopProduct,
  OtopProductCategory,
  RequestStatus,
  ServiceRequest,
  ServiceType,
  StagingDryRunReport,
  UserAccount,
  UserRole,
} from '../src/types/otop.ts';

export const KALASIN_DISTRICTS: District[] = [
  { code: '4601', nameTh: 'เมืองกาฬสินธุ์', zone: 'กลาง', codeConfirmed: false },
  { code: '4602', nameTh: 'นามน', zone: 'ตะวันออก', codeConfirmed: false },
  { code: '4603', nameTh: 'กมลาไสย', zone: 'ใต้', codeConfirmed: false },
  { code: '4604', nameTh: 'ร่องคำ', zone: 'ใต้', codeConfirmed: false },
  { code: '4605', nameTh: 'กุฉินารายณ์', zone: 'ตะวันออก', codeConfirmed: false },
  { code: '4606', nameTh: 'เขาวง', zone: 'ตะวันออก', codeConfirmed: false },
  { code: '4607', nameTh: 'ยางตลาด', zone: 'กลาง', codeConfirmed: false },
  { code: '4608', nameTh: 'ห้วยเม็ก', zone: 'ใต้', codeConfirmed: false },
  { code: '4609', nameTh: 'สหัสขันธ์', zone: 'เหนือ', codeConfirmed: false },
  { code: '4610', nameTh: 'คำม่วง', zone: 'เหนือ', codeConfirmed: false },
  { code: '4611', nameTh: 'ท่าคันโท', zone: 'เหนือ', codeConfirmed: false },
  { code: '4612', nameTh: 'หนองกุงศรี', zone: 'เหนือ', codeConfirmed: false },
  { code: '4613', nameTh: 'สมเด็จ', zone: 'เหนือ', codeConfirmed: false },
  { code: '4614', nameTh: 'ห้วยผึ้ง', zone: 'ตะวันออก', codeConfirmed: false },
  { code: '4615', nameTh: 'สามชัย', zone: 'เหนือ', codeConfirmed: false },
  { code: '4616', nameTh: 'นาคู', zone: 'ตะวันออก', codeConfirmed: false },
  { code: '4617', nameTh: 'ดอนจาน', zone: 'กลาง', codeConfirmed: false },
  { code: '4618', nameTh: 'ฆ้องชัย', zone: 'ใต้', codeConfirmed: false },
];

export const SERVICE_CATALOG: Record<
  ServiceType,
  {
    titleTh: string;
    shortTitleTh: string;
    summaryTh: string;
    disclaimerTh?: string;
  }
> = {
  knowledge_product: {
    titleTh: 'องค์ความรู้และพัฒนาผลิตภัณฑ์',
    shortTitleTh: 'พัฒนาผลิตภัณฑ์',
    summaryTh:
      'ให้คำปรึกษาด้านการพัฒนาผลิตภัณฑ์ ออกแบบบรรจุภัณฑ์ การเล่าเรื่องสินค้า และต่อยอดภูมิปัญญาท้องถิ่น',
  },
  standards_certification: {
    titleTh: 'มาตรฐานและการรับรอง',
    shortTitleTh: 'มาตรฐาน/รับรอง',
    summaryTh:
      'ตรวจความพร้อมและแนะนำการจัดเตรียมเอกสาร เช่น อย., มผช., ฮาลาล และ GAP',
    disclaimerTh:
      'หมายเหตุ: เป็นการให้คำปรึกษาและตรวจความพร้อมเบื้องต้นเท่านั้น ไม่ถือเป็นการรับรองผลแทนหน่วยงานที่มีอำนาจตามกฎหมาย',
  },
  benefits_funding: {
    titleTh: 'สิทธิประโยชน์และแหล่งทุน',
    shortTitleTh: 'สิทธิประโยชน์/ทุน',
    summaryTh:
      'ช่วยค้นหาข้อมูลโครงการสนับสนุน เงื่อนไขเบื้องต้น และเตรียมความพร้อมด้านเอกสาร',
    disclaimerTh:
      'หมายเหตุ: เป็นการสนับสนุนข้อมูลและเตรียมความพร้อม ไม่รับประกันว่าจะได้รับอนุมัติทุนหรือสิทธิประโยชน์',
  },
  marketing_pr: {
    titleTh: 'การตลาดและประชาสัมพันธ์',
    shortTitleTh: 'การตลาด/PR',
    summaryTh:
      'ให้คำแนะนำกลยุทธ์การจำหน่ายออนไลน์และออฟไลน์ การประชาสัมพันธ์ และช่องทาง e-Commerce',
  },
};

export const ROLE_LABELS: Record<UserRole, string> = {
  public: 'ประชาชนทั่วไป',
  entrepreneur: 'ผู้ประกอบการ OTOP',
  district_officer: 'เจ้าหน้าที่อำเภอ',
  provincial_officer: 'เจ้าหน้าที่จังหวัด',
  central_officer: 'เจ้าหน้าที่ส่วนกลาง',
  content_editor: 'ผู้ดูแลเนื้อหา',
  system_admin: 'ผู้ดูแลระบบ (Admin)',
  super_admin: 'ผู้ดูแลระบบสูงสุด (Super Admin)',
};

export const STATUS_TRANSITIONS: Record<RequestStatus, RequestStatus[]> = {
  ฉบับร่าง: ['ส่งคำขอแล้ว'],
  ส่งคำขอแล้ว: ['รอตรวจสอบ', 'ไม่รับคำขอ'],
  รอตรวจสอบ: ['มอบหมายแล้ว', 'รอข้อมูลเพิ่มเติม', 'ไม่รับคำขอ'],
  มอบหมายแล้ว: ['กำลังดำเนินการ', 'รอข้อมูลเพิ่มเติม', 'ไม่รับคำขอ'],
  กำลังดำเนินการ: ['รอข้อมูลเพิ่มเติม', 'เสร็จสิ้น', 'ไม่รับคำขอ'],
  รอข้อมูลเพิ่มเติม: ['รอตรวจสอบ', 'กำลังดำเนินการ', 'ไม่รับคำขอ'],
  เสร็จสิ้น: ['ปิดคำขอ'],
  ปิดคำขอ: [],
  ไม่รับคำขอ: [],
};

// Sample development accounts only (zero real PII, zero legacy passwords)
export const usersStore: UserAccount[] = [
  {
    id: 'usr-ent-01',
    displayName: 'ตัวอย่างผู้ประกอบการ ก (กลุ่มทอผ้าแพรวาจำลอง)',
    applicantType: 'entrepreneur',
    otopRegistrationCode: 'SAMPLE-4610-001',
    role: 'entrepreneur',
    roleLabelTh: ROLE_LABELS.entrepreneur,
    assignedDistrictCode: '4610',
    linkedEnterpriseIds: ['ent-sample-01'],
    mfaRequired: false,
    active: true,
    isSampleAccount: true,
  },
  {
    id: 'usr-ent-02',
    displayName: 'ตัวอย่างผู้ประกอบการ ข (วิสาหกิจแปรรูปข้าวจำลอง)',
    applicantType: 'entrepreneur',
    otopRegistrationCode: 'SAMPLE-4601-002',
    role: 'entrepreneur',
    roleLabelTh: ROLE_LABELS.entrepreneur,
    assignedDistrictCode: '4601',
    linkedEnterpriseIds: ['ent-sample-02'],
    mfaRequired: false,
    active: true,
    isSampleAccount: true,
  },
  {
    id: 'usr-dist-4610',
    username: 'officer.4610',
    displayName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชน อ.คำม่วง',
    role: 'district_officer',
    roleLabelTh: ROLE_LABELS.district_officer,
    assignedDistrictCode: '4610',
    allowedDistrictCodes: ['4610'],
    mfaRequired: true,
    active: true,
    isSampleAccount: true,
  },
  {
    id: 'usr-dist-4601',
    username: 'officer.4601',
    displayName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชน อ.เมืองกาฬสินธุ์',
    role: 'district_officer',
    roleLabelTh: ROLE_LABELS.district_officer,
    assignedDistrictCode: '4601',
    allowedDistrictCodes: ['4601'],
    mfaRequired: true,
    active: true,
    isSampleAccount: true,
  },
  {
    id: 'usr-prov-01',
    username: 'officer.province',
    displayName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชนจังหวัดกาฬสินธุ์',
    role: 'provincial_officer',
    roleLabelTh: ROLE_LABELS.provincial_officer,
    allowedDistrictCodes: KALASIN_DISTRICTS.map((d) => d.code),
    mfaRequired: true,
    active: true,
    isSampleAccount: true,
  },
  {
    id: 'usr-cent-01',
    username: 'officer.central',
    displayName: 'ตัวอย่างเจ้าหน้าที่ส่วนกลาง (เฉพาะโครงการโซนเหนือ)',
    role: 'central_officer',
    roleLabelTh: ROLE_LABELS.central_officer,
    allowedDistrictCodes: ['4609', '4610', '4611', '4612', '4613', '4615'],
    allowedServiceTypes: ['knowledge_product', 'standards_certification'],
    mfaRequired: true,
    active: true,
    isSampleAccount: true,
  },
  {
    id: 'usr-edit-01',
    username: 'editor.kb',
    displayName: 'ตัวอย่างผู้ดูแลเนื้อหาและคลังความรู้',
    role: 'content_editor',
    roleLabelTh: ROLE_LABELS.content_editor,
    mfaRequired: true,
    active: true,
    isSampleAccount: true,
  },
  {
    id: 'usr-admin-01',
    username: 'admin.sys',
    displayName: 'ตัวอย่างผู้ดูแลระบบ (Admin จังหวัด)',
    role: 'system_admin',
    roleLabelTh: ROLE_LABELS.system_admin,
    allowedDistrictCodes: KALASIN_DISTRICTS.map((d) => d.code),
    mfaRequired: true,
    active: true,
    isSampleAccount: true,
  },
  {
    id: 'usr-super-01',
    username: 'super.admin',
    displayName: 'ตัวอย่างผู้ดูแลระบบสูงสุด (Super Admin)',
    role: 'super_admin',
    roleLabelTh: ROLE_LABELS.super_admin,
    allowedDistrictCodes: KALASIN_DISTRICTS.map((d) => d.code),
    mfaRequired: true,
    active: true,
    isSampleAccount: true,
  },
  // Pilot / testing officer accounts (KSN01-KSN18 for 18 districts, KSN99 for provincial main admin)
  ...KALASIN_DISTRICTS.map((d, idx) => {
    const code = `KSN${String(idx + 1).padStart(2, '0')}`;
    return {
      id: `usr-pilot-${code.toLowerCase()}`,
      username: code.toLowerCase(),
      displayName: `เจ้าหน้าที่พัฒนาชุมชน อ.${d.nameTh} (${code})`,
      role: 'district_officer' as const,
      roleLabelTh: ROLE_LABELS.district_officer,
      assignedDistrictCode: d.code,
      allowedDistrictCodes: [d.code],
      mfaRequired: false,
      active: true,
      isSampleAccount: true,
    };
  }),
  {
    id: 'usr-pilot-ksn99',
    username: 'ksn99',
    displayName: 'ผู้ดูแลระบบจังหวัดกาฬสินธุ์ (KSN99)',
    role: 'system_admin',
    roleLabelTh: ROLE_LABELS.system_admin,
    allowedDistrictCodes: KALASIN_DISTRICTS.map((d) => d.code),
    mfaRequired: true,
    active: true,
    isSampleAccount: true,
  },
];

export const PILOT_OFFICER_CODES: Record<string, string> = {
  ksn99: 'KSN99',
  ...Object.fromEntries(
    KALASIN_DISTRICTS.map((_, idx) => {
      const code = `KSN${String(idx + 1).padStart(2, '0')}`;
      return [code.toLowerCase(), code];
    })
  ),
};

export function hashOfficerPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyOfficerPasswordHash(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function verifyPilotOfficerPassword(username: string, password: string): boolean {
  const cleanUser = username.trim().toLowerCase();
  const user = usersStore.find((u) => u.username?.toLowerCase() === cleanUser);
  if (user?.passwordHash) {
    return verifyOfficerPasswordHash(password, user.passwordHash);
  }
  const expected = PILOT_OFFICER_CODES[cleanUser];
  if (!expected) return false;
  return password.trim().toUpperCase() === expected;
}

export const enterprisesStore: Enterprise[] = [
  {
    id: 'ent-sample-01',
    registrationCode: 'SAMPLE-4610-001',
    nameTh: 'กลุ่มทอผ้าไหมแพรวาตัวอย่าง (อ.คำม่วง)',
    category: 'ผ้า เครื่องแต่งกาย',
    otopStarLevel: 'รอยืนยันระดับดาวจากทะเบียนจังหวัด',
    districtCode: '4610',
    districtNameTh: 'คำม่วง',
    subdistrictSample: 'ตำบลตัวอย่าง (รอยืนยันข้อมูลจริง)',
    ownerUserId: 'usr-ent-01',
    verified: true,
    contactChannelSample: 'ช่องทางติดต่อตัวอย่าง — รอยืนยันก่อนเปิดใช้งานจริง',
    salesChannelSample: 'หน้าร้านชุมชนตัวอย่าง · ช่องทางออนไลน์รอยืนยัน',
    ohkShopLinked: false,
    ohkShopStatus: 'pending_authorization',
    isSampleData: true,
  },
  {
    id: 'ent-sample-02',
    registrationCode: 'SAMPLE-4601-002',
    nameTh: 'กลุ่มแปรรูปอาหารพื้นถิ่นตัวอย่าง (อ.เมืองกาฬสินธุ์)',
    category: 'อาหารและเครื่องดื่ม',
    otopStarLevel: 'รอยืนยันระดับดาวจากทะเบียนจังหวัด',
    districtCode: '4601',
    districtNameTh: 'เมืองกาฬสินธุ์',
    subdistrictSample: 'ตำบลตัวอย่าง (รอยืนยันข้อมูลจริง)',
    ownerUserId: 'usr-ent-02',
    verified: true,
    contactChannelSample: 'ช่องทางติดต่อตัวอย่าง — รอยืนยันก่อนเปิดใช้งานจริง',
    salesChannelSample: 'ตลาดชุมชนตัวอย่าง · ช่องทางออนไลน์รอยืนยัน',
    ohkShopLinked: false,
    ohkShopStatus: 'pending_authorization',
    isSampleData: true,
  },
  {
    id: 'ent-sample-03',
    registrationCode: 'SAMPLE-4613-003',
    nameTh: 'กลุ่มจักสานไม้ไผ่ตัวอย่าง (อ.สมเด็จ)',
    category: 'ของใช้ ของตกแต่ง ของที่ระลึก',
    otopStarLevel: 'รอยืนยันระดับดาวจากทะเบียนจังหวัด',
    districtCode: '4613',
    districtNameTh: 'สมเด็จ',
    subdistrictSample: 'ตำบลตัวอย่าง (รอยืนยันข้อมูลจริง)',
    ownerUserId: 'usr-ent-01',
    verified: true,
    contactChannelSample: 'ช่องทางติดต่อตัวอย่าง — รอยืนยันก่อนเปิดใช้งานจริง',
    salesChannelSample: 'ศูนย์หัตถกรรมชุมชนตัวอย่าง',
    ohkShopLinked: false,
    ohkShopStatus: 'pending_authorization',
    isSampleData: true,
  },
];

export const OTOP_PRODUCT_CATEGORIES: OtopProductCategory[] = [
  'อาหาร',
  'เครื่องดื่ม',
  'ผ้าและเครื่องแต่งกาย',
  'ของใช้ ของตกแต่ง ของที่ระลึก',
  'สมุนไพรที่ไม่ใช่อาหาร',
];

export const otopProductsStore: OtopProduct[] = [
  {
    id: 'prod-sample-01',
    otopCode: 'SAMPLE-4610-001',
    productNameTh: 'ผ้าคลุมไหล่ไหมแพรวา ลายโบราณ',
    category: 'ผ้าและเครื่องแต่งกาย',
    enterpriseNameTh: 'กลุ่มทอผ้าไหมแพรวา อ.คำม่วง',
    districtCode: '4610',
    districtNameTh: 'คำม่วง',
    starCount: 5,
    starLevel: 'OTOP 5 ดาว (ข้อมูลตัวอย่าง)',
    description:
      'ผ้าไหมแพรวาทอมือด้วยกี่พื้นบ้าน ภูมิปัญญาชาวผู้ไทบ้านโพน ลวดลายประณีต บรรจุกล่องของขวัญพร้อมข้อมูลแหล่งผลิต',
    priceRangeSample: '3,500 – 6,500 บาท',
    publicSalesChannel: 'ศูนย์จำหน่ายผลิตภัณฑ์ชุมชน อ.คำม่วง · ohk-shop.com',
    imageUrl: '/src/assets/images/hero_kalasin_otop_1796525771114.jpg',
    externalShopUrl: 'https://ohk-shop.com/',
    status: 'approved',
    isSampleData: true,
  },
  {
    id: 'prod-sample-02',
    otopCode: 'SAMPLE-4601-002',
    productNameTh: 'ข้าวฮางงอกออร์แกนิกและธัญพืชแปรรูป',
    category: 'อาหาร',
    enterpriseNameTh: 'กลุ่มแปรรูปอาหารพื้นถิ่น อ.เมืองกาฬสินธุ์',
    districtCode: '4601',
    districtNameTh: 'เมืองกาฬสินธุ์',
    starCount: 4,
    starLevel: 'OTOP 4 ดาว (ข้อมูลตัวอย่าง)',
    description:
      'ข้าวกล้องงอกสายพันธุ์พื้นถิ่นผ่านกระบวนการนึ่งและอบแห้งสะอาด พร้อมฉลากโภชนาการและบรรจุภัณฑ์สุญญากาศ',
    priceRangeSample: '120 – 250 บาท',
    publicSalesChannel: 'ตลาดสินค้าเกษตรและชุมชน อ.เมืองกาฬสินธุ์ · ohk-shop.com',
    imageUrl: '/src/assets/images/otop_kalasin_food_1796662152056.jpg',
    externalShopUrl: 'https://ohk-shop.com/',
    status: 'approved',
    isSampleData: true,
  },
  {
    id: 'prod-sample-03',
    otopCode: 'SAMPLE-4613-003',
    productNameTh: 'ตะกร้าและกระเป๋าจักสานไม้ไผ่ลายขัด',
    category: 'ของใช้ ของตกแต่ง ของที่ระลึก',
    enterpriseNameTh: 'กลุ่มจักสานไม้ไผ่ อ.สมเด็จ',
    districtCode: '4613',
    districtNameTh: 'สมเด็จ',
    starCount: 4,
    starLevel: 'OTOP 4 ดาว (ข้อมูลตัวอย่าง)',
    description:
      'งานจักสานไม้ไผ่รมควันกันมอด เคลือบผิวธรรมชาติ น้ำหนักเบา แข็งแรง เหมาะสำหรับเป็นของฝากและของตกแต่งบ้าน',
    priceRangeSample: '280 – 890 บาท',
    publicSalesChannel: 'ศูนย์หัตถกรรมชุมชน อ.สมเด็จ · ohk-shop.com',
    imageUrl: '/src/assets/images/kalasin_community_market_1796525771892.jpg',
    externalShopUrl: 'https://ohk-shop.com/',
    status: 'approved',
    isSampleData: true,
  },
  {
    id: 'prod-sample-04',
    otopCode: 'SAMPLE-4605-004',
    productNameTh: 'ชาใบหม่อนผสมเก๊กฮวยและสมุนไพรพื้นบ้าน',
    category: 'เครื่องดื่ม',
    enterpriseNameTh: 'วิสาหกิจชุมชนชาสมุนไพร อ.กุฉินารายณ์',
    districtCode: '4605',
    districtNameTh: 'กุฉินารายณ์',
    starCount: 4,
    starLevel: 'OTOP 4 ดาว (ข้อมูลตัวอย่าง)',
    description:
      'ใบหม่อนอินทรีย์อบแห้งกลิ่นหอมละมุน บรรจุซองชงพร้อมดื่ม ปราศจากสารกันเสีย เหมาะสำหรับผู้รักสุขภาพ',
    priceRangeSample: '95 – 180 บาท',
    publicSalesChannel: 'จุดจำหน่ายของฝาก อ.กุฉินารายณ์ · ohk-shop.com',
    imageUrl: '/src/assets/images/otop_kalasin_beverage_1796662153021.jpg',
    externalShopUrl: 'https://ohk-shop.com/',
    status: 'approved',
    isSampleData: true,
  },
  {
    id: 'prod-sample-05',
    otopCode: 'SAMPLE-4607-005',
    productNameTh: 'ลูกประคบสมุนไพรแห้งและน้ำมันไพลสกัด',
    category: 'สมุนไพรที่ไม่ใช่อาหาร',
    enterpriseNameTh: 'กลุ่มแปรรูปสมุนไพรพื้นบ้าน อ.ยางตลาด',
    districtCode: '4607',
    districtNameTh: 'ยางตลาด',
    starCount: 4,
    starLevel: 'OTOP 4 ดาว (ข้อมูลตัวอย่าง)',
    description:
      'รวมสมุนไพรไพล ขมิ้นชัน ตะไคร้ และใบมะกรูด ผลิตตามแนวทางสุขลักษณะเบื้องต้น สำหรับนวดผ่อนคลายกล้ามเนื้อ',
    priceRangeSample: '150 – 320 บาท',
    publicSalesChannel: 'ศูนย์สุขภาพชุมชน อ.ยางตลาด · ohk-shop.com',
    imageUrl: '/src/assets/images/service_craft_packaging_1796525771489.jpg',
    externalShopUrl: 'https://ohk-shop.com/',
    status: 'approved',
    isSampleData: true,
  },
  {
    id: 'prod-sample-06',
    otopCode: 'SAMPLE-4609-006',
    productNameTh: 'ปลาร้าส้มและปลาส้มแปรรูปบรรจุสุญญากาศ',
    category: 'อาหาร',
    enterpriseNameTh: 'กลุ่มแปรรูปปลาลุ่มน้ำปาว อ.สหัสขันธ์',
    districtCode: '4609',
    districtNameTh: 'สหัสขันธ์',
    starCount: 5,
    starLevel: 'OTOP 5 ดาว (ข้อมูลตัวอย่าง)',
    description:
      'วัตถุดิบปลาน้ำจืดจากเขื่อนลำปาว หมักด้วยสูตรพื้นบ้านสะอาด ปลอดภัย ซีลสุญญากาศลดกลิ่นสำหรับการขนส่ง',
    priceRangeSample: '100 – 240 บาท',
    publicSalesChannel: 'ศูนย์อาหารพื้นถิ่น อ.สหัสขันธ์ · ohk-shop.com',
    imageUrl: '/src/assets/images/otop_kalasin_food_1796662152056.jpg',
    externalShopUrl: 'https://ohk-shop.com/',
    status: 'approved',
    isSampleData: true,
  },
  {
    id: 'prod-sample-07',
    otopCode: 'SAMPLE-4606-007',
    productNameTh: 'ผ้าฝ้ายเข็นมือย้อมครามธรรมชาติ',
    category: 'ผ้าและเครื่องแต่งกาย',
    enterpriseNameTh: 'กลุ่มทอผ้าฝ้ายย้อมคราม อ.เขาวง',
    districtCode: '4606',
    districtNameTh: 'เขาวง',
    starCount: 4,
    starLevel: 'OTOP 4 ดาว (ข้อมูลตัวอย่าง)',
    description:
      'ผ้าฝ้ายเข็นมือเนื้อนุ่มระบายอากาศดี ย้อมสีครามและเปลือกไม้ธรรมชาติ พร้อมตัดเย็บเป็นเสื้อพื้นเมืองร่วมสมัย',
    priceRangeSample: '650 – 1,800 บาท',
    publicSalesChannel: 'หมู่บ้านหัตถกรรม อ.เขาวง · ohk-shop.com',
    imageUrl: '/src/assets/images/hero_kalasin_otop_1796525771114.jpg',
    externalShopUrl: 'https://ohk-shop.com/',
    status: 'approved',
    isSampleData: true,
  },
  {
    id: 'prod-sample-08',
    otopCode: 'SAMPLE-4602-008',
    productNameTh: 'น้ำมะม่วงหาวมะนาวโห่สกัดเย็นพร้อมดื่ม',
    category: 'เครื่องดื่ม',
    enterpriseNameTh: 'กลุ่มแปรรูปผลไม้ชุมชน อ.นามน',
    districtCode: '4602',
    districtNameTh: 'นามน',
    starCount: 3,
    starLevel: 'OTOP 3 ดาว (ข้อมูลตัวอย่าง)',
    description:
      'เครื่องดื่มผลไม้พื้นบ้านรสเปรี้ยวอมหวาน อุดมด้วยสารต้านอนุมูลอิสระ บรรจุขวดแก้วพาสเจอร์ไรส์',
    priceRangeSample: '45 – 180 บาท',
    publicSalesChannel: 'ร้านสินค้าชุมชน อ.นามน · ohk-shop.com',
    imageUrl: '/src/assets/images/otop_kalasin_beverage_1796662153021.jpg',
    externalShopUrl: 'https://ohk-shop.com/',
    status: 'approved',
    isSampleData: true,
  },
  {
    id: 'prod-sample-09',
    otopCode: 'SAMPLE-4603-009',
    productNameTh: 'หมอนขิดลายกาฬสินธุ์และชุดเบาะรองนั่ง',
    category: 'ของใช้ ของตกแต่ง ของที่ระลึก',
    enterpriseNameTh: 'กลุ่มหัตถกรรมผ้าขิด อ.กมลาไสย',
    districtCode: '4603',
    districtNameTh: 'กมลาไสย',
    starCount: 4,
    starLevel: 'OTOP 4 ดาว (ข้อมูลตัวอย่าง)',
    description:
      'หมอนขิดยัดนุ่นธรรมชาติแท้ ทอลายดั้งเดิมประยุกต์เข้ากับโทนสีอบอุ่น ใช้ได้ทั้งตกแต่งบ้านและเป็นของที่ระลึก',
    priceRangeSample: '220 – 750 บาท',
    publicSalesChannel: 'ศูนย์รวมของฝาก อ.กมลาไสย · ohk-shop.com',
    imageUrl: '/src/assets/images/kalasin_community_market_1796525771892.jpg',
    externalShopUrl: 'https://ohk-shop.com/',
    status: 'approved',
    isSampleData: true,
  },
  {
    id: 'prod-sample-10',
    otopCode: 'SAMPLE-4608-010',
    productNameTh: 'สบู่สมุนไพรขมิ้นชันและน้ำผึ้งป่า',
    category: 'สมุนไพรที่ไม่ใช่อาหาร',
    enterpriseNameTh: 'กลุ่มผลิตภัณฑ์สมุนไพรธรรมชาติ อ.ห้วยเม็ก',
    districtCode: '4608',
    districtNameTh: 'ห้วยเม็ก',
    starCount: 3,
    starLevel: 'OTOP 3 ดาว (ข้อมูลตัวอย่าง)',
    description:
      'สบู่ก้อนทำมือจากกลีเซอรีนพืชผสานผงขมิ้นชันและน้ำผึ้งท้องถิ่น ให้ฟองนุ่มละมุน เหมาะสำหรับผิวแพ้ง่าย',
    priceRangeSample: '60 – 150 บาท',
    publicSalesChannel: 'กลุ่มวิสาหกิจชุมชน อ.ห้วยเม็ก · ohk-shop.com',
    imageUrl: '/src/assets/images/service_craft_packaging_1796525771489.jpg',
    externalShopUrl: 'https://ohk-shop.com/',
    status: 'approved',
    isSampleData: true,
  },
];

export const requestsStore: ServiceRequest[] = [
  {
    id: 'req-001',
    trackingCode: 'KSN-2569-0001',
    serviceType: 'knowledge_product',
    serviceTitleTh: SERVICE_CATALOG.knowledge_product.titleTh,
    title: '[ข้อมูลตัวอย่าง] ขอคำปรึกษาออกแบบบรรจุภัณฑ์ผ้าคลุมไหล่แพรวา',
    description:
      'ต้องการพัฒนาบรรจุภัณฑ์กล่องของขวัญสำหรับผ้าทอมือ พร้อมแนวทางการเล่าเรื่องภูมิปัญญาผู้ไท เพื่อยกระดับภาพลักษณ์สินค้า',
    districtCode: '4610',
    districtNameTh: 'คำม่วง',
    enterpriseId: 'ent-sample-01',
    enterpriseNameTh: 'กลุ่มทอผ้าไหมแพรวาตัวอย่าง (อ.คำม่วง)',
    ownerUserId: 'usr-ent-01',
    assignedOfficerId: 'usr-dist-4610',
    assignedOfficerName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชน อ.คำม่วง',
    status: 'กำลังดำเนินการ',
    slaLabel: 'รอยืนยันเกณฑ์ SLA จากจังหวัด',
    formPayload: {
      productName: 'ผ้าคลุมไหล่ไหมแพรวาทอมือ (ตัวอย่าง)',
      targetGoal: 'ปรับปรุงบรรจุภัณฑ์ของขวัญและสื่อเล่าเรื่องสินค้า',
      currentStage: 'มีสินค้าต้นแบบแล้ว ต้องการแบบกล่องและป้ายเรื่องราว',
    },
    attachments: [
      {
        id: 'att-001',
        fileName: 'sample_packaging_draft.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 412000,
        uploadedAt: '2026-12-01T09:30:00+07:00',
        uploadedBy: 'usr-ent-01',
        scanStatus: 'validated_metadata',
      },
    ],
    history: [
      {
        id: 'hist-001',
        fromStatus: null,
        toStatus: 'ส่งคำขอแล้ว',
        actorId: 'usr-ent-01',
        actorName: 'ตัวอย่างผู้ประกอบการ ก (กลุ่มทอผ้าแพรวาจำลอง)',
        actorRole: 'entrepreneur',
        reason: 'ยื่นคำขอรับคำปรึกษาพัฒนาบรรจุภัณฑ์ใหม่',
        timestamp: '2026-12-01T09:32:00+07:00',
      },
      {
        id: 'hist-002',
        fromStatus: 'ส่งคำขอแล้ว',
        toStatus: 'รอตรวจสอบ',
        actorId: 'usr-prov-01',
        actorName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชนจังหวัดกาฬสินธุ์',
        actorRole: 'provincial_officer',
        reason: 'รับเรื่องเข้าสู่คิวคัดกรองเบื้องต้น',
        timestamp: '2026-12-01T14:15:00+07:00',
      },
      {
        id: 'hist-003',
        fromStatus: 'รอตรวจสอบ',
        toStatus: 'มอบหมายแล้ว',
        actorId: 'usr-prov-01',
        actorName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชนจังหวัดกาฬสินธุ์',
        actorRole: 'provincial_officer',
        reason: 'มอบหมายเจ้าหน้าที่อำเภอคำม่วงตรวจสอบพื้นที่และประสานนัดหมาย',
        timestamp: '2026-12-02T10:00:00+07:00',
      },
      {
        id: 'hist-004',
        fromStatus: 'มอบหมายแล้ว',
        toStatus: 'กำลังดำเนินการ',
        actorId: 'usr-dist-4610',
        actorName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชน อ.คำม่วง',
        actorRole: 'district_officer',
        reason: 'ลงพื้นที่เก็บข้อมูลความต้องการและขนาดบรรจุภัณฑ์ตัวอย่าง',
        timestamp: '2026-12-03T11:20:00+07:00',
      },
    ],
    comments: [
      {
        id: 'cmt-001',
        authorId: 'usr-dist-4610',
        authorName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชน อ.คำม่วง',
        authorRole: 'district_officer',
        message: 'นัดหมายผู้ประกอบการตรวจตัวอย่างผ้าและขนาดกล่องเรียบร้อย อยู่ระหว่างสรุปข้อเสนอแนะ',
        internalOnly: false,
        createdAt: '2026-12-03T11:25:00+07:00',
      },
    ],
    createdAt: '2026-12-01T09:32:00+07:00',
    updatedAt: '2026-12-03T11:25:00+07:00',
    isSampleData: true,
  },
  {
    id: 'req-002',
    trackingCode: 'KSN-2569-0002',
    serviceType: 'standards_certification',
    serviceTitleTh: SERVICE_CATALOG.standards_certification.titleTh,
    title: '[ข้อมูลตัวอย่าง] ตรวจความพร้อมเอกสารเตรียมยื่นมาตรฐาน มผช. และ อย.',
    description:
      'ขอคำแนะนำรายการเอกสารที่ต้องเตรียมสำหรับผลิตภัณฑ์สมุนไพรแปรรูปก่อนยื่นขอรับรองจากหน่วยงานที่มีอำนาจ',
    districtCode: '4601',
    districtNameTh: 'เมืองกาฬสินธุ์',
    enterpriseId: 'ent-sample-02',
    enterpriseNameTh: 'กลุ่มแปรรูปอาหารพื้นถิ่นตัวอย่าง (อ.เมืองกาฬสินธุ์)',
    ownerUserId: 'usr-ent-02',
    status: 'รอข้อมูลเพิ่มเติม',
    slaLabel: 'รอยืนยันเกณฑ์ SLA จากจังหวัด',
    formPayload: {
      targetStandard: 'มผช. / อย. (ตรวจความพร้อมเบื้องต้น)',
      productCategory: 'อาหารแปรรูปบรรจุซอง (ตัวอย่าง)',
      facilityReadiness: 'มีสถานที่ผลิตระดับครัวเรือน ต้องการตรวจสอบผังห้องผลิต',
    },
    attachments: [],
    history: [
      {
        id: 'hist-005',
        fromStatus: null,
        toStatus: 'ส่งคำขอแล้ว',
        actorId: 'usr-ent-02',
        actorName: 'ตัวอย่างผู้ประกอบการ ข (วิสาหกิจแปรรูปข้าวจำลอง)',
        actorRole: 'entrepreneur',
        reason: 'ยื่นคำขอตรวจความพร้อมมาตรฐานสินค้าแปรรูป',
        timestamp: '2026-12-02T08:45:00+07:00',
      },
      {
        id: 'hist-006',
        fromStatus: 'ส่งคำขอแล้ว',
        toStatus: 'รอตรวจสอบ',
        actorId: 'usr-dist-4601',
        actorName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชน อ.เมืองกาฬสินธุ์',
        actorRole: 'district_officer',
        reason: 'ตรวจสอบคำขอเบื้องต้น',
        timestamp: '2026-12-02T13:10:00+07:00',
      },
      {
        id: 'hist-007',
        fromStatus: 'รอตรวจสอบ',
        toStatus: 'รอข้อมูลเพิ่มเติม',
        actorId: 'usr-dist-4601',
        actorName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชน อ.เมืองกาฬสินธุ์',
        actorRole: 'district_officer',
        reason: 'ขอภาพถ่ายฉลากสินค้าปัจจุบันและผังบริเวณพื้นที่ผลิตเพิ่มเติม',
        timestamp: '2026-12-03T15:40:00+07:00',
      },
    ],
    comments: [
      {
        id: 'cmt-002',
        authorId: 'usr-dist-4601',
        authorName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชน อ.เมืองกาฬสินธุ์',
        authorRole: 'district_officer',
        message: 'กรุณาแนบภาพถ่ายฉลากและผังสถานที่ผลิตตัวอย่างเพื่อประกอบการให้คำแนะนำ',
        internalOnly: false,
        createdAt: '2026-12-03T15:42:00+07:00',
      },
    ],
    createdAt: '2026-12-02T08:45:00+07:00',
    updatedAt: '2026-12-03T15:42:00+07:00',
    isSampleData: true,
  },
  {
    id: 'req-003',
    trackingCode: 'KSN-2569-0003',
    serviceType: 'marketing_pr',
    serviceTitleTh: SERVICE_CATALOG.marketing_pr.titleTh,
    title: '[ข้อมูลตัวอย่าง] ขอคำปรึกษาเตรียมข้อมูลสินค้าสำหรับช่องทางออนไลน์',
    description:
      'ขอคำแนะนำการถ่ายภาพสินค้า การเขียนรายละเอียด และขั้นตอนเตรียมเชื่อมโยงช่องทาง e-Commerce (แยกจากระบบร้านค้า OHK Shop)',
    districtCode: '4610',
    districtNameTh: 'คำม่วง',
    enterpriseId: 'ent-sample-01',
    enterpriseNameTh: 'กลุ่มทอผ้าไหมแพรวาตัวอย่าง (อ.คำม่วง)',
    ownerUserId: 'usr-ent-01',
    assignedOfficerId: 'usr-prov-01',
    assignedOfficerName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชนจังหวัดกาฬสินธุ์',
    status: 'เสร็จสิ้น',
    slaLabel: 'รอยืนยันเกณฑ์ SLA จากจังหวัด',
    formPayload: {
      channelInterest: 'สื่อประชาสัมพันธ์ออนไลน์และการเตรียมข้อมูลร้านค้าดิจิทัล',
      readinessNote: 'มีรูปภาพสินค้าเบื้องต้นแล้ว',
    },
    attachments: [],
    history: [
      {
        id: 'hist-008',
        fromStatus: null,
        toStatus: 'ส่งคำขอแล้ว',
        actorId: 'usr-ent-01',
        actorName: 'ตัวอย่างผู้ประกอบการ ก (กลุ่มทอผ้าแพรวาจำลอง)',
        actorRole: 'entrepreneur',
        reason: 'ยื่นคำขอคำปรึกษาด้านการตลาด',
        timestamp: '2026-11-25T10:00:00+07:00',
      },
      {
        id: 'hist-009',
        fromStatus: 'ส่งคำขอแล้ว',
        toStatus: 'มอบหมายแล้ว',
        actorId: 'usr-prov-01',
        actorName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชนจังหวัดกาฬสินธุ์',
        actorRole: 'provincial_officer',
        reason: 'มอบหมายทีมส่งเสริมการตลาดจังหวัด',
        timestamp: '2026-11-26T09:00:00+07:00',
      },
      {
        id: 'hist-010',
        fromStatus: 'มอบหมายแล้ว',
        toStatus: 'เสร็จสิ้น',
        actorId: 'usr-prov-01',
        actorName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชนจังหวัดกาฬสินธุ์',
        actorRole: 'provincial_officer',
        reason: 'ให้คำปรึกษาแนวทางจัดทำแคตตาล็อกดิจิทัลและส่งมอบสรุปผลเรียบร้อย',
        timestamp: '2026-11-28T16:30:00+07:00',
      },
    ],
    comments: [],
    createdAt: '2026-11-25T10:00:00+07:00',
    updatedAt: '2026-11-28T16:30:00+07:00',
    isSampleData: true,
  },
];

export const knowledgeStore: KnowledgeDocument[] = [
  {
    id: 'doc-kb-01',
    title: 'แนวทางเบื้องต้นการออกแบบบรรจุภัณฑ์และการเล่าเรื่องสินค้า OTOP กาฬสินธุ์',
    serviceType: 'knowledge_product',
    districtScope: 'all',
    sourceName: 'เอกสารแนวทางพัฒนาผลิตภัณฑ์ตัวอย่าง (รอยืนยันฉบับทางการ)',
    effectiveDate: '2569-10-01',
    accessLevel: 'public',
    status: 'approved',
    summary:
      'สรุปหลักการออกแบบบรรจุภัณฑ์เพื่อปกป้องสินค้า ระบุข้อมูลผู้ผลิตที่ชัดเจน และนำเสนออัตลักษณ์ภูมิปัญญาท้องถิ่นโดยไม่บิดเบือนข้อเท็จจริง',
    content:
      '1. โครงสร้างบรรจุภัณฑ์ต้องสอดคล้องกับการขนส่งและเก็บรักษาสินค้า 2. ระบุข้อมูลพื้นฐานตามกฎหมายของสินค้าแต่ละประเภท เช่น ชื่อผลิตภัณฑ์ น้ำหนักสุทธิ ผู้ผลิต และวิธีดูแลรักษา 3. การเล่าเรื่องภูมิปัญญาท้องถิ่นควรอ้างอิงแหล่งผลิตจริงและเทคนิคการผลิตดั้งเดิม (หมายเหตุ: เกณฑ์ค่าใช้จ่ายหรือเงินอุดหนุนเฉพาะโครงการ ให้ตรวจสอบจากประกาศทางการที่เป็นปัจจุบันและรอยืนยันจากเจ้าหน้าที่)',
    authorId: 'usr-edit-01',
    authorName: 'ตัวอย่างผู้ดูแลเนื้อหาและคลังความรู้',
    approvedById: 'usr-prov-01',
    approvedByName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชนจังหวัดกาฬสินธุ์',
    approvedAt: '2026-10-05T10:00:00+07:00',
    updatedAt: '2026-10-05T10:00:00+07:00',
    isSampleData: true,
  },
  {
    id: 'doc-kb-02',
    title: 'รายการตรวจสอบความพร้อมเบื้องต้นก่อนยื่นขอรับรองมาตรฐาน มผช. และ อย.',
    serviceType: 'standards_certification',
    districtScope: 'all',
    sourceName: 'คู่มือตรวจความพร้อมเอกสารตัวอย่าง (รอยืนยันฉบับทางการ)',
    effectiveDate: '2569-11-01',
    accessLevel: 'public',
    status: 'approved',
    summary:
      'รายการเตรียมความพร้อมด้านเอกสาร สถานที่ผลิต และฉลากสินค้า สำหรับผู้ประกอบการที่ต้องการขอคำแนะนำก่อนยื่นต่อหน่วยงานอนุญาต',
    content:
      'บริการของ OTOP One Stop Service ครอบคลุมการตรวจความพร้อมเอกสารและแนะนำขั้นตอนเบื้องต้นเท่านั้น ไม่ได้ทำหน้าที่ออกใบรับรองหรืออนุมัติแทนสำนักงานคณะกรรมการอาหารและยา (อย.), สำนักงานมาตรฐานผลิตภัณฑ์อุตสาหกรรม (มผช.), คณะกรรมการอิสลาม (ฮาลาล) หรือกรมวิชาการเกษตร (GAP) ผู้ประกอบการควรเตรียมผังสถานที่ผลิต ตัวอย่างฉลาก และทะเบียนกลุ่ม/วิสาหกิจ ส่วนค่าธรรมเนียมและระยะเวลาพิจารณาจริงต้องตรวจสอบจากหน่วยงานผู้อนุญาตโดยตรง (รอยืนยันตารางอ้างอิงล่าสุด)',
    authorId: 'usr-edit-01',
    authorName: 'ตัวอย่างผู้ดูแลเนื้อหาและคลังความรู้',
    approvedById: 'usr-prov-01',
    approvedByName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชนจังหวัดกาฬสินธุ์',
    approvedAt: '2026-11-02T09:00:00+07:00',
    updatedAt: '2026-11-02T09:00:00+07:00',
    isSampleData: true,
  },
  {
    id: 'doc-kb-03',
    title: 'แนวทางเตรียมข้อมูลประกอบการพิจารณาแหล่งทุนและสิทธิประโยชน์ผู้ประกอบการ',
    serviceType: 'benefits_funding',
    districtScope: 'all',
    sourceName: 'เอกสารประกอบการแนะแนวแหล่งทุนตัวอย่าง (รอยืนยันฉบับทางการ)',
    effectiveDate: '2569-11-15',
    accessLevel: 'entrepreneur',
    status: 'approved',
    summary:
      'รายการข้อมูลพื้นฐานที่ผู้ประกอบการควรจัดเตรียม เช่น แผนการใช้เงิน ประวัติกลุ่ม และบัญชีรายรับ-รายจ่ายเบื้องต้น',
    content:
      'การขอคำปรึกษาด้านสิทธิประโยชน์และแหล่งทุนในระบบนี้มีวัตถุประสงค์เพื่อช่วยค้นหาข้อมูลโครงการและเตรียมเอกสารให้ครบถ้วน มิใช่การอนุมัติหรือรับประกันการได้รับทุน ผู้ประกอบการควรจัดเตรียมสำเนาทะเบียนกลุ่มหรือทะเบียนพาณิชย์ บัญชีรายรับ-รายจ่ายย้อนหลัง และแผนพัฒนาสินค้า ส่วนวงเงิน อัตราดอกเบี้ย และกำหนดรับสมัครของแต่ละกองทุนต้องอ้างอิงประกาศฉบับทางการที่เปิดรับในรอบนั้น (รอยืนยันรายการกองทุนประจำปีงบประมาณ)',
    authorId: 'usr-edit-01',
    authorName: 'ตัวอย่างผู้ดูแลเนื้อหาและคลังความรู้',
    approvedById: 'usr-prov-01',
    approvedByName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชนจังหวัดกาฬสินธุ์',
    approvedAt: '2026-11-16T14:00:00+07:00',
    updatedAt: '2026-11-16T14:00:00+07:00',
    isSampleData: true,
  },
  {
    id: 'doc-kb-04',
    title: 'คู่มือการปฏิบัติงานเจ้าหน้าที่อำเภอ: การคัดกรองและขอข้อมูลเพิ่มเติมอย่างเป็นธรรม',
    serviceType: 'knowledge_product',
    districtScope: '4610',
    sourceName: 'แนวทางปฏิบัติงานภายในจังหวัดตัวอย่าง (รอยืนยันระเบียบทางการ)',
    effectiveDate: '2569-12-01',
    accessLevel: 'officer',
    status: 'approved',
    summary:
      'แนวทางการบันทึกเหตุผลประกอบการเปลี่ยนสถานะ การขอข้อมูลเพิ่มเติม และการคุ้มครองข้อมูลส่วนบุคคลของผู้ประกอบการ',
    content:
      'เจ้าหน้าที่อำเภอสามารถเข้าถึงเฉพาะคำขอในอำเภอที่ได้รับมอบหมายเท่านั้น ทุกครั้งที่เปลี่ยนสถานะเป็น รอข้อมูลเพิ่มเติม หรือ ไม่รับคำขอ ต้องระบุเหตุผลที่ชัดเจนและตรวจสอบได้ ห้ามส่งต่อข้อมูลติดต่อส่วนบุคคลของผู้ประกอบการข้ามอำเภอโดยไม่ได้รับอนุญาต และเกณฑ์ SLA มาตรฐานอยู่ระหว่างรอยืนยันจากผู้รับผิดชอบระดับจังหวัด',
    authorId: 'usr-edit-01',
    authorName: 'ตัวอย่างผู้ดูแลเนื้อหาและคลังความรู้',
    approvedById: 'usr-prov-01',
    approvedByName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชนจังหวัดกาฬสินธุ์',
    approvedAt: '2026-12-01T15:00:00+07:00',
    updatedAt: '2026-12-01T15:00:00+07:00',
    isSampleData: true,
  },
  {
    id: 'doc-kb-05',
    title: '[ฉบับร่างรอตรวจสอบ] แนวทางการเตรียมความพร้อมการตลาดดิจิทัลและช่องทาง e-Commerce',
    serviceType: 'marketing_pr',
    districtScope: 'all',
    sourceName: 'ฉบับร่างโดยผู้ดูแลเนื้อหา (ยังไม่ผ่านการอนุมัติ)',
    effectiveDate: '2569-12-05',
    accessLevel: 'public',
    status: 'pending_approval',
    summary:
      'ฉบับร่างแนวทางการเตรียมภาพถ่ายสินค้า คำอธิบายสินค้า และการแยกบริการให้คำปรึกษาออกจากระบบจำหน่ายสินค้า',
    content:
      'เนื้อหานี้ยังอยู่ในสถานะฉบับร่างรอการอนุมัติจากเจ้าหน้าที่จังหวัด ยังไม่ควรใช้อ้างอิงในระบบ RAG สาธารณะ',
    authorId: 'usr-edit-01',
    authorName: 'ตัวอย่างผู้ดูแลเนื้อหาและคลังความรู้',
    updatedAt: '2026-12-05T10:00:00+07:00',
    isSampleData: true,
  },
];

export const auditLogsStore: AuditLogEntry[] = [
  {
    id: 'aud-001',
    timestamp: '2026-12-05T09:00:00+07:00',
    actorId: 'usr-prov-01',
    actorName: 'ตัวอย่างเจ้าหน้าที่พัฒนาชุมชนจังหวัดกาฬสินธุ์',
    actorRole: 'provincial_officer',
    action: 'APPROVE_KNOWLEDGE_DOC',
    targetType: 'knowledge',
    targetId: 'doc-kb-04',
    outcome: 'SUCCESS',
    detail: 'อนุมัติเผยแพร่เอกสารคลังความรู้เฉพาะเจ้าหน้าที่อำเภอคำม่วง',
  },
  {
    id: 'aud-002',
    timestamp: '2026-12-04T16:10:00+07:00',
    actorId: 'usr-admin-01',
    actorName: 'ตัวอย่างผู้ดูแลระบบสารสนเทศ',
    actorRole: 'system_admin',
    action: 'STAGING_IMPORT_DRY_RUN',
    targetType: 'staging_import',
    targetId: 'snapshot-2569-12-03',
    outcome: 'SUCCESS',
    detail: 'รัน dry-run ตรวจสอบโครงสร้างข้อมูลผู้ประกอบการ 1,442 ราย (18 อำเภอ) บน staging โดยไม่รวมรายการซ้ำอัตโนมัติ',
  },
];

export function appendAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
  const created: AuditLogEntry = {
    ...entry,
    id: `aud-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
  };
  auditLogsStore.unshift(created);
  if (auditLogsStore.length > 300) {
    auditLogsStore.pop();
  }
  schedulePersistStore();
  return created;
}

export function persistStore(): void {
  schedulePersistStore();
}

export function generateStagingDryRunReport(): StagingDryRunReport {
  return {
    snapshotDate: '3 ธันวาคม 2569 (Simulated Staging Dry-Run)',
    totalRowsScanned: 1442,
    validRows: 1396,
    flaggedDuplicateCandidates: 29,
    flaggedInvalidDistrict: 11,
    flaggedAbnormalDate: 6,
    autoMergedCount: 0,
    warnings: [
      'นโยบายนำเข้า: ห้ามรวมรายการจากชื่อหรือเบอร์โทรศัพท์ที่ซ้ำกันโดยอัตโนมัติ ต้องให้เจ้าหน้าที่ตรวจยืนยันรายกรณี',
      'ข้อมูลเจ้าหน้าที่ในไฟล์ต้นทางที่มีบัญชีเดิมจะไม่ถูกนำเข้ารหัสผ่านเดิมเด็ดขาด ต้องยืนยันตัวบุคคล/พื้นที่และออก credential ใหม่',
      'ผลลัพธ์นี้เป็นการจำลองเกณฑ์ตรวจสอบบน staging เพื่อเตรียมความพร้อมก่อนนำเข้าไฟล์จริง',
    ],
    sampleAnomalies: [
      {
        rowNumber: 142,
        enterpriseCode: 'STG-SAMPLE-0142',
        districtRaw: 'อ.เมือง (สะกดไม่ตรงมาตรฐาน)',
        issue: 'ชื่ออำเภอไม่ตรงตารางอ้างอิง 18 อำเภอ',
        resolution: 'กักไว้ในตาราง staging รอเจ้าหน้าที่จังหวัดยืนยันรหัสอำเภอ 4601',
      },
      {
        rowNumber: 589,
        enterpriseCode: 'STG-SAMPLE-0589',
        districtRaw: 'คำม่วง',
        issue: 'พบชื่อกลุ่มใกล้เคียงกับรายการแถวที่ 590',
        resolution: 'ไม่รวมอัตโนมัติ (autoMergedCount = 0) ส่งคิวตรวจทานซ้ำซ้อนโดยเจ้าหน้าที่',
      },
      {
        rowNumber: 1104,
        enterpriseCode: 'STG-SAMPLE-1104',
        districtRaw: 'สมเด็จ',
        issue: 'รูปแบบวันที่จดทะเบียนเป็นปี ค.ศ./พ.ศ. ผสม (ค่าผิดปกติ)',
        resolution: 'แจ้งเตือนเพื่อแก้ไขรูปแบบวันที่ก่อนย้ายเข้าตารางจริง',
      },
    ],
  };
}

registerSnapshotProvider(() => ({
  version: 1,
  savedAt: new Date().toISOString(),
  users: usersStore,
  enterprises: enterprisesStore,
  requests: requestsStore,
  knowledge: knowledgeStore,
  auditLogs: auditLogsStore,
}));

const restored = loadPersistedStore({
  usersStore,
  enterprisesStore,
  requestsStore,
  knowledgeStore,
  auditLogsStore,
});

if (restored) {
  console.log('[store] Restored persisted data from disk.');
}

process.on('SIGINT', () => {
  flushPersistedStoreSync();
  process.exit(0);
});
process.on('SIGTERM', () => {
  flushPersistedStoreSync();
  process.exit(0);
});
