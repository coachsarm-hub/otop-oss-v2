import { useState } from 'react';
import { CheckSquare, Database, Layers, Monitor, Shield, Smartphone } from 'lucide-react';

export function BlueprintDocsView() {
  const [section, setSection] = useState<'sitemap' | 'wireframe' | 'schema' | 'security'>(
    'sitemap'
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-medium text-[#882020]">
          เอกสารส่งมอบตามพิมพ์เขียวสถาปัตยกรรม (Deliverables 1, 2, 7, 10)
        </p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B2A4A]">
          พิมพ์เขียวระบบ OTOP One Stop Service จังหวัดกาฬสินธุ์
        </h1>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-1.5 bg-[#F2EADF] p-1 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSection('sitemap')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
            section === 'sitemap' ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm' : 'text-[#3D4A61]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          1. Sitemap & สิทธิ์ตาม Role
        </button>
        <button
          type="button"
          onClick={() => setSection('wireframe')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
            section === 'wireframe' ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm' : 'text-[#3D4A61]'
          }`}
        >
          <Monitor className="w-3.5 h-3.5" />
          2. Wireframe มือถือ & คอมพิวเตอร์
        </button>
        <button
          type="button"
          onClick={() => setSection('schema')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
            section === 'schema' ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm' : 'text-[#3D4A61]'
          }`}
        >
          <Database className="w-3.5 h-3.5" />
          7. โครงสร้างฐานข้อมูล & API
        </button>
        <button
          type="button"
          onClick={() => setSection('security')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
            section === 'security' ? 'bg-[#FFFDF9] text-[#1B2A4A] shadow-sm' : 'text-[#3D4A61]'
          }`}
        >
          <Shield className="w-3.5 h-3.5" />
          10. ติดตั้ง ทดสอบ & รอยืนยันก่อนใช้งานจริง
        </button>
      </div>

      {/* 1. Sitemap & Role Matrix */}
      {section === 'sitemap' && (
        <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-[#1B2A4A]">
            Sitemap และรายการหน้าจอแยกตามบทบาท (7 Roles)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#DFD3C3] text-xs text-[#646D7A]">
                  <th className="py-2.5 pr-4">บทบาท (Role)</th>
                  <th className="py-2.5 pr-4">หน้าจอที่เข้าถึงได้</th>
                  <th className="py-2.5">ขอบเขตข้อมูลและข้อจำกัดฝั่งเซิร์ฟเวอร์</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFD3C3]/70 text-xs sm:text-sm">
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#1B2A4A]">ประชาชนทั่วไป</td>
                  <td className="py-3 pr-4">หน้าหลัก, ค้นหาสถานะแบบซ่อน PII, คลังความรู้สาธารณะ</td>
                  <td className="py-3 text-[#3D4A61]">อ่านเฉพาะเอกสารอนุมัติระดับ public และสถานะคำขอโดยย่อ</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#1B2A4A]">ผู้ประกอบการ OTOP</td>
                  <td className="py-3 pr-4">จัดการกิจการของตน, ยื่นคำขอ 4 ประเภท, ติดตามคำขอ/ประเมินผล, RAG</td>
                  <td className="py-3 text-[#3D4A61]">ดูและยื่นคำขอเฉพาะกิจการที่ยืนยันและผูกกับบัญชีตนเองเท่านั้น</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#1B2A4A]">เจ้าหน้าที่อำเภอ</td>
                  <td className="py-3 pr-4">คิวคำขออำเภอ, ตรวจ/ดำเนินการ/ขอข้อมูลเพิ่ม, RAG ระดับอำเภอ</td>
                  <td className="py-3 text-[#3D4A61]">เข้าถึงเฉพาะคำขอในรหัสอำเภอที่ได้รับมอบหมาย (1 ใน 18 อำเภอ)</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#1B2A4A]">เจ้าหน้าที่จังหวัด</td>
                  <td className="py-3 pr-4">ภาพรวม 18 อำเภอ, คัดกรอง/มอบหมายงาน, อนุมัติเนื้อหา RAG, Audit Log</td>
                  <td className="py-3 text-[#3D4A61]">เข้าถึงภาพรวมจังหวัดและอนุมัติเผยแพร่เอกสารความรู้</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#1B2A4A]">เจ้าหน้าที่ส่วนกลาง</td>
                  <td className="py-3 pr-4">คิวคำขอเฉพาะโครงการ/อำเภอที่ได้รับอนุญาต</td>
                  <td className="py-3 text-[#3D4A61]">กรองทั้ง allowedDistrictCodes และ allowedServiceTypes</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#1B2A4A]">ผู้ดูแลเนื้อหา</td>
                  <td className="py-3 pr-4">สร้าง/แก้ไขเอกสารความรู้ฉบับร่าง, ส่งคิวรออนุมัติ</td>
                  <td className="py-3 text-[#882020]">ไม่มีสิทธิ์อนุมัติเผยแพร่ด้วยตนเอง และไม่อ่านคำขอธุรกิจ</td>
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-semibold text-[#1B2A4A]">ผู้ดูแลระบบ</td>
                  <td className="py-3 pr-4">จัดการบัญชี/บทบาท, Staging Dry-Run 1,442 ราย, Audit Log</td>
                  <td className="py-3 text-[#882020]">ปฏิเสธการอ่านข้อมูลคำขอและธุรกิจของผู้ประกอบการโดยอัตโนมัติ</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. Mobile & Desktop Wireframe Blueprint */}
      {section === 'wireframe' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 font-display font-bold text-[#1B2A4A]">
              <Smartphone className="w-4 h-4 text-[#B84A24]" />
              <span>Wireframe มือถือ (375px)</span>
            </div>
            <div className="border-2 border-dashed border-[#DFD3C3] rounded-xl p-3 space-y-2.5 text-xs font-mono text-[#3D4A61] bg-[#FAF6EE]">
              <div className="p-2 border border-[#DFD3C3] bg-[#FFFDF9] flex justify-between">
                <span>[OTOP กาฬสินธุ์]</span>
                <span>[เข้าสู่ระบบ | ☰]</span>
              </div>
              <div className="p-3 border border-[#DFD3C3] bg-[#FFFDF9] space-y-1.5">
                <div className="text-[#882020]">จังหวัดกาฬสินธุ์ · 18 อำเภอ</div>
                <div className="font-bold">[หัวข้อ Hero ภาษาไทย]</div>
                <div className="flex gap-1.5 pt-1">
                  <span className="px-2 py-1 bg-[#B84A24] text-white">[เริ่มรับบริการ]</span>
                  <span className="px-2 py-1 border border-[#1B2A4A]">[ดูสินค้า OTOP]</span>
                </div>
              </div>
              <div className="p-2 border border-[#DFD3C3] bg-[#FFFDF9]">[ภาพผ้าไหมแพรวา 16:10]</div>
              <div className="p-2 border border-[#DFD3C3] bg-[#FFFDF9]">[01..04 การ์ดบริการเรียงแนวตั้ง]</div>
              <div className="p-2 border border-[#DFD3C3] bg-[#FFFDF9]">[กล่องติดตามเลขคำขอ KSN-...]</div>
              <div className="p-2 border border-[#DFD3C3] bg-[#FFFDF9]">[คลังความรู้ + ติดต่อ (รอยืนยัน)]</div>
            </div>
          </div>

          <div className="lg:col-span-8 bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 font-display font-bold text-[#1B2A4A]">
              <Monitor className="w-4 h-4 text-[#B84A24]" />
              <span>Wireframe คอมพิวเตอร์ (1440px)</span>
            </div>
            <div className="border-2 border-dashed border-[#DFD3C3] rounded-xl p-4 space-y-3 text-xs font-mono text-[#3D4A61] bg-[#FAF6EE]">
              <div className="p-2.5 border border-[#DFD3C3] bg-[#FFFDF9] flex justify-between">
                <span>[OTOP กาฬสินธุ์]</span>
                <span>[หน้าหลัก] [ยื่นคำขอ] [ติดตามสถานะ] [คลังความรู้] [เจ้าหน้าที่]</span>
                <span>[เข้าสู่ระบบ]</span>
              </div>
              <div className="grid grid-cols-12 gap-3">
                <div className="col-span-7 p-4 border border-[#DFD3C3] bg-[#FFFDF9] space-y-2">
                  <div>จังหวัดกาฬสินธุ์ · 18 อำเภอ</div>
                  <div className="font-bold text-sm">[Headline + Value Prop]</div>
                  <div>[CTA หลัก: เริ่มรับบริการ] [CTA รอง: ดูสินค้า OTOP (แยก OHK Shop)]</div>
                </div>
                <div className="col-span-5 p-4 border border-[#DFD3C3] bg-[#FFFDF9] flex items-center justify-center">
                  [ภาพอัตลักษณ์แพรวา 16:10 ไม่ทับข้อความ]
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 p-2.5 border border-[#DFD3C3] bg-[#FFFDF9]">
                <span>18 อำเภอ</span>
                <span>4 ด้านบริการ</span>
                <span>9 สถานะ</span>
                <span>SLA: รอยืนยัน</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 border border-[#DFD3C3] bg-[#FFFDF9]">[01. พัฒนาผลิตภัณฑ์]</div>
                <div className="p-3 border border-[#DFD3C3] bg-[#FFFDF9]">[02. มาตรฐาน (ไม่รับรองแทน)]</div>
                <div className="p-3 border border-[#DFD3C3] bg-[#FFFDF9]">[03. แหล่งทุน (ไม่ประกันทุน)]</div>
                <div className="p-3 border border-[#DFD3C3] bg-[#FFFDF9]">[04. การตลาดและ PR]</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 7. Database Schema & API */}
      {section === 'schema' && (
        <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-[#1B2A4A]">
            โครงสร้างฐานข้อมูลเชิงสัมพันธ์ (Relational Schema) และ API Contract
          </h2>
          <pre className="p-4 rounded-xl bg-[#1B2A4A] text-[#FAF6EE] text-xs font-mono overflow-x-auto leading-relaxed">
{`-- 1. พื้นที่และสิทธิ์ (Areas, Roles, Users)
CREATE TABLE districts (code VARCHAR(10) PRIMARY KEY, name_th TEXT NOT NULL, code_confirmed BOOLEAN DEFAULT FALSE);
CREATE TABLE users (id UUID PRIMARY KEY, display_name TEXT NOT NULL, role TEXT NOT NULL, mfa_enabled BOOLEAN NOT NULL DEFAULT TRUE, active BOOLEAN NOT NULL DEFAULT TRUE);
CREATE TABLE user_area_scopes (user_id UUID REFERENCES users(id), district_code VARCHAR(10) REFERENCES districts(code), service_type TEXT, PRIMARY KEY (user_id, district_code));

-- 2. ผู้ประกอบการ กิจการ และช่องทาง (Enterprises & Channels)
CREATE TABLE enterprises (id UUID PRIMARY KEY, reg_code TEXT UNIQUE NOT NULL, name_th TEXT NOT NULL, district_code VARCHAR(10) REFERENCES districts(code), owner_user_id UUID REFERENCES users(id), verified BOOLEAN DEFAULT FALSE, ohk_shop_linked BOOLEAN DEFAULT FALSE);
CREATE TABLE enterprise_channels (id UUID PRIMARY KEY, enterprise_id UUID REFERENCES enterprises(id), channel_type TEXT NOT NULL, value_masked TEXT NOT NULL, verified BOOLEAN DEFAULT FALSE);

-- 3. คำขอรับบริการ การมอบหมาย และประวัติสถานะ (Service Requests & Audit)
CREATE TABLE service_requests (id UUID PRIMARY KEY, tracking_code TEXT UNIQUE NOT NULL, service_type TEXT NOT NULL, enterprise_id UUID REFERENCES enterprises(id), district_code VARCHAR(10) REFERENCES districts(code), owner_user_id UUID REFERENCES users(id), assigned_officer_id UUID REFERENCES users(id), status TEXT NOT NULL, sla_policy_id UUID NULL, created_at TIMESTAMPTZ NOT NULL, updated_at TIMESTAMPTZ NOT NULL);
CREATE TABLE request_status_history (id UUID PRIMARY KEY, request_id UUID REFERENCES service_requests(id), from_status TEXT, to_status TEXT NOT NULL, actor_id UUID REFERENCES users(id), reason TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL);
CREATE TABLE request_comments (id UUID PRIMARY KEY, request_id UUID REFERENCES service_requests(id), author_id UUID REFERENCES users(id), message TEXT NOT NULL, internal_only BOOLEAN DEFAULT FALSE, created_at TIMESTAMPTZ NOT NULL);
CREATE TABLE request_attachments (id UUID PRIMARY KEY, request_id UUID REFERENCES service_requests(id), file_name TEXT NOT NULL, mime_type TEXT NOT NULL, size_bytes INT NOT NULL, storage_key TEXT NOT NULL, scan_status TEXT NOT NULL);

-- 4. คลังความรู้ RAG และ Audit Log
CREATE TABLE knowledge_documents (id UUID PRIMARY KEY, title TEXT NOT NULL, service_type TEXT NOT NULL, district_scope TEXT NOT NULL, source_name TEXT NOT NULL, effective_date DATE NOT NULL, access_level TEXT NOT NULL, status TEXT NOT NULL, approved_by UUID REFERENCES users(id), approved_at TIMESTAMPTZ);
CREATE TABLE audit_logs (id UUID PRIMARY KEY, actor_id TEXT NOT NULL, actor_role TEXT NOT NULL, action TEXT NOT NULL, target_type TEXT NOT NULL, target_id TEXT NOT NULL, outcome TEXT NOT NULL, detail TEXT, created_at TIMESTAMPTZ NOT NULL);
CREATE TABLE staging_entrepreneur_imports (row_no INT, raw_reg_code TEXT, raw_district TEXT, status TEXT, anomaly_note TEXT);`}
          </pre>
        </div>
      )}

      {/* 10. Deployment, Security & Pre-Launch Confirmation */}
      {section === 'security' && (
        <div className="bg-[#FFFDF9] border border-[#DFD3C3] rounded-xl p-6 space-y-5">
          <h2 className="font-display text-xl font-bold text-[#1B2A4A] flex items-center gap-2">
            <CheckSquare className="w-5 h-5 text-[#B84A24]" />
            รายการที่ต้องยืนยันกับผู้รับผิดชอบก่อนเปิดใช้งานจริง (Pre-Launch Checklist)
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-[#3D4A61]">
            <div className="p-4 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] space-y-1.5">
              <div className="font-semibold text-[#1B2A4A]">1. รายชื่อเจ้าหน้าที่ สิทธิ์ และรหัสอำเภอ</div>
              <p className="text-xs leading-relaxed">
                ยืนยันตัวบุคคลและเขตอำเภอรับผิดชอบทั้ง 18 อำเภอ ห้ามนำรหัสผ่านเก่าจากไฟล์ต้นทางเข้าใช้
                ให้ออกบัญชีใหม่ผ่าน SSO/ThaiD พร้อม MFA สำหรับเจ้าหน้าที่ทุกคน
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] space-y-1.5">
              <div className="font-semibold text-[#1B2A4A]">2. นำเข้าทะเบียนผู้ประกอบการ 1,442 ราย</div>
              <p className="text-xs leading-relaxed">
                นำเข้าผ่านตาราง staging และ dry-run จาก snapshot วันที่ 3 ธ.ค. 2569 เท่านั้น
                ห้ามรวมรายการซ้ำจากชื่อหรือเบอร์โทรอัตโนมัติ
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] space-y-1.5">
              <div className="font-semibold text-[#1B2A4A]">3. ช่องทางติดต่อ SLA และแหล่งข้อมูล RAG</div>
              <p className="text-xs leading-relaxed">
                ยืนยันที่อยู่ เบอร์โทรศัพท์ อีเมลทางการ เวลาทำการ เกณฑ์ SLA ของแต่ละบริการ
                และคลังเอกสารทางการที่ผ่านการอนุมัติก่อนเผยแพร่
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#FAF6EE] border border-[#DFD3C3] space-y-1.5">
              <div className="font-semibold text-[#1B2A4A]">4. การเชื่อม OHK Shop และนโยบาย PDPA</div>
              <p className="text-xs leading-relaxed">
                ยืนยันขอบเขต API กับร้านค้า OHK Shop (read-only เฉพาะข้อมูลที่ได้รับอนุญาต),
                กำหนดวัตถุประสงค์ ระยะเวลาเก็บรักษา และช่องทางใช้สิทธิของเจ้าของข้อมูลตาม PDPA
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
