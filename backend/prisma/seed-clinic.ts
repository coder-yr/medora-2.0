import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';
import 'dotenv/config';
import { Pool } from 'pg';
import { EDITION_MODULES } from '../src/common/constants/edition-modules';
import { getClinicDateString } from '../src/common/utils/clinic-date.util';
import { normalizePhoneDigits } from '../src/common/utils/phone-normalize.util';

if (
  process.env.NODE_ENV === 'production' &&
  process.env.ALLOW_CLINIC_SEED !== 'true'
) {
  throw new Error(
    'seed-clinic.ts is blocked in production unless ALLOW_CLINIC_SEED=true is set explicitly.',
  );
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error('DATABASE_URL environment variable is required for clinic seeding.');
}

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('Seeding Medora Clinic Edition demo workspace (Sahyadri Care Clinic, Badlapur)...');

  const demoPassword = process.env.CLINIC_DEMO_PASSWORD || 'ClinicDemo123!';
  const passwordHash = await argon2.hash(demoPassword, { type: argon2.argon2id });
  const todayIst = getClinicDateString(new Date(), 'Asia/Kolkata');

  // 1. Organization (CLINIC Edition)
  const org = await prisma.organization.upsert({
    where: { code: 'SAHYADRI-BLP' },
    update: {
      name: 'Sahyadri Care Clinic',
      type: 'CLINIC',
      edition: 'CLINIC',
      status: 'ACTIVE',
      subscriptionTier: 'CLINIC',
      maxBranches: 2,
      maxUsers: 15,
    },
    create: {
      name: 'Sahyadri Care Clinic',
      code: 'SAHYADRI-BLP',
      type: 'CLINIC',
      edition: 'CLINIC',
      status: 'ACTIVE',
      subscriptionTier: 'CLINIC',
      maxBranches: 2,
      maxUsers: 15,
    },
  });

  // 2. OrganizationSettings (IST, INR, Clinical Teal theme, Clinic Edition modules)
  await prisma.organizationSettings.upsert({
    where: { organizationId: org.id },
    update: {
      legalName: 'Sahyadri Care Clinic, Badlapur',
      email: 'care@sahyadriclinic.in',
      phone: '+91 98204 11220',
      address: 'Shop 4 & 5, Station Road, Kulgaon, Badlapur East, Thane, Maharashtra 421503',
      defaultLocale: 'en',
      defaultTimezone: 'Asia/Kolkata',
      defaultCurrency: 'INR',
      dateFormat: 'YYYY-MM-DD',
      timeFormat: 'HH:mm',
      primaryColor: '#0F766E',
      secondaryColor: '#0F172A',
      enabledModules: [...EDITION_MODULES.CLINIC],
    },
    create: {
      organizationId: org.id,
      legalName: 'Sahyadri Care Clinic, Badlapur',
      email: 'care@sahyadriclinic.in',
      phone: '+91 98204 11220',
      address: 'Shop 4 & 5, Station Road, Kulgaon, Badlapur East, Thane, Maharashtra 421503',
      defaultLocale: 'en',
      defaultTimezone: 'Asia/Kolkata',
      defaultCurrency: 'INR',
      dateFormat: 'YYYY-MM-DD',
      timeFormat: 'HH:mm',
      primaryColor: '#0F766E',
      secondaryColor: '#0F172A',
      enabledModules: [...EDITION_MODULES.CLINIC],
    },
  });

  // 3. Primary Clinic Branch
  const branch = await prisma.hospitalBranch.upsert({
    where: { code: 'BLP-MAIN' },
    update: {
      organizationId: org.id,
      name: 'Sahyadri Care Clinic - Badlapur East',
      address: 'Shop 4 & 5, Station Road, Kulgaon, Badlapur East, Maharashtra 421503',
      phone: '+91 98204 11220',
      active: true,
    },
    create: {
      organizationId: org.id,
      name: 'Sahyadri Care Clinic - Badlapur East',
      code: 'BLP-MAIN',
      address: 'Shop 4 & 5, Station Road, Kulgaon, Badlapur East, Maharashtra 421503',
      phone: '+91 98204 11220',
      active: true,
    },
  });

  // 4. Clinic Staff Accounts (ClinicAdmin, Doctor, Receptionist, Assistant)
  const clinicUsers = [
    {
      login: 'sahyadri_admin',
      email: 'sahyadri.admin@clinic.in',
      firstName: 'Dr. Kulkarni',
      lastName: 'Clinic Admin',
      group: 'ClinicAdmin',
      description: 'Sahyadri Care Clinic Owner & Administrator',
    },
    {
      login: 'dr_deshmukh',
      email: 'dr.deshmukh@clinic.in',
      firstName: 'Dr. Sneha',
      lastName: 'Deshmukh',
      group: 'Doctor',
      description: 'Consultant General Physician (Badlapur East)',
    },
    {
      login: 'sahyadri_reception',
      email: 'reception@sahyadri.in',
      firstName: 'Snehal',
      lastName: 'Patil',
      group: 'Receptionist',
      description: 'Front Desk Coordinator & Billing Desk',
    },
    {
      login: 'sahyadri_assistant',
      email: 'assistant@sahyadri.in',
      firstName: 'Rohan',
      lastName: 'Jadhav',
      group: 'Assistant',
      description: 'Clinic OP Assistant',
    },
  ];

  const userMap = new Map<string, bigint>();

  for (const u of clinicUsers) {
    const user = await prisma.user.upsert({
      where: { login: u.login },
      update: {
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        group: u.group,
        description: u.description,
        password: passwordHash,
        organizationId: org.id,
        branchId: branch.id,
      },
      create: {
        login: u.login,
        email: u.email,
        firstName: u.firstName,
        lastName: u.lastName,
        group: u.group,
        description: u.description,
        password: passwordHash,
        organizationId: org.id,
        branchId: branch.id,
      },
    });
    userMap.set(u.login, user.id);

    await prisma.userOrganizationMembership.upsert({
      where: {
        userId_organizationId: {
          userId: user.id,
          organizationId: org.id,
        },
      },
      update: {
        isDefault: true,
        isActive: true,
        accessRole: u.group,
      },
      create: {
        userId: user.id,
        organizationId: org.id,
        isDefault: true,
        isActive: true,
        accessRole: u.group,
      },
    });

    await prisma.userBranchMembership.upsert({
      where: {
        userId_branchId: {
          userId: user.id,
          branchId: branch.id,
        },
      },
      update: {
        isDefault: true,
        isActive: true,
        accessRole: u.group,
      },
      create: {
        userId: user.id,
        branchId: branch.id,
        isDefault: true,
        isActive: true,
        accessRole: u.group,
      },
    });
  }

  // 5. Clinic Doctor Profile + Visit Fees (First Visit INR 400, Follow-up INR 250)
  const docUserId = userMap.get('dr_deshmukh')?.toString() || null;
  let doctor = await prisma.doctor.findFirst({
    where: { email: 'dr.deshmukh@clinic.in', branchId: branch.id },
  });

  if (!doctor) {
    doctor = await prisma.doctor.create({
      data: {
        name: 'Dr. Sneha Deshmukh',
        email: 'dr.deshmukh@clinic.in',
        phone: '+91 98204 11221',
        address: 'Kulgaon, Badlapur East',
        department: 'General Medicine',
        qualifications: 'MBBS, MD (General Medicine)',
        registrationNumber: 'MMC-2016/04/1842',
        medicalCouncil: 'Maharashtra Medical Council',
        profile: 'MD (Internal Medicine), Consulting Physician & Diabetologist',
        ionUserId: docUserId,
        branchId: branch.id,
      },
    });
  }

  for (const feeSpec of [
    { visitType: 'first_visit', amount: '400.00' },
    { visitType: 'follow_up', amount: '250.00' },
  ]) {
    const existingFee = await prisma.visitFee.findFirst({
      where: { doctorId: doctor.id, visitType: feeSpec.visitType },
    });
    if (!existingFee) {
      await prisma.visitFee.create({
        data: {
          doctorId: doctor.id,
          visitType: feeSpec.visitType,
          amount: feeSpec.amount,
          currency: 'INR',
          active: true,
        },
      });
    }
  }

  // 6. Demo Clinic Patients (Badlapur / Ambernath / Ulhasnagar)
  const demoPatients = [
    {
      patientId: 'BLP-0001',
      name: 'Rajeshwari Suresh Kulkarni',
      phone: '+91 98201 44510',
      sex: 'female',
      birthdate: '1978-06-14',
      age: '48',
      bloodGroup: 'B+',
      city: 'Badlapur East',
      address: 'Katrap Main Road, Badlapur East, Thane 421503',
    },
    {
      patientId: 'BLP-0002',
      name: 'Prashant Vasant Sawant',
      phone: '+91 98672 30918',
      sex: 'male',
      birthdate: '1986-11-02',
      age: '40',
      bloodGroup: 'O+',
      city: 'Ambernath West',
      address: 'Shiv Mandir Road, Ambernath West, Thane 421501',
    },
    {
      patientId: 'BLP-0003',
      name: 'Sunita Ramesh More',
      phone: '+91 97694 88123',
      sex: 'female',
      birthdate: '1994-02-19',
      age: '32',
      bloodGroup: 'A+',
      city: 'Ulhasnagar',
      address: 'Section 17, Ulhasnagar 3, Thane 421003',
    },
    {
      patientId: 'BLP-0004',
      name: 'Atharva Santosh Bhoir',
      phone: '+91 98215 67409',
      sex: 'male',
      birthdate: '2016-08-25',
      age: '10',
      bloodGroup: 'O+',
      city: 'Badlapur West',
      address: 'Belavali Gaon, Badlapur West, Thane 421503',
    },
  ];

  const createdPatients: Array<{ id: bigint; name: string; phone: string | null }> = [];
  for (const p of demoPatients) {
    const normalizedPhone = normalizePhoneDigits(p.phone);
    const patient = await prisma.patient.upsert({
      where: { patientId: p.patientId },
      update: {
        name: p.name,
        phone: p.phone,
        normalizedPhone,
        city: p.city,
        address: p.address,
        branchId: branch.id,
      },
      create: {
        patientId: p.patientId,
        name: p.name,
        phone: p.phone,
        normalizedPhone,
        sex: p.sex,
        birthdate: p.birthdate,
        age: p.age,
        bloodGroup: p.bloodGroup,
        city: p.city,
        address: p.address,
        branchId: branch.id,
        addDate: todayIst,
        registrationTime: new Date().toISOString(),
        howAdded: 'seed-clinic',
      },
    });
    createdPatients.push(patient);
  }

  // 7. Sample Today OPD Appointments in IST
  const existingTodayCount = await prisma.appointment.count({
    where: { branchId: branch.id, date: todayIst },
  });

  if (existingTodayCount === 0 && createdPatients.length >= 3) {
    const samples = [
      {
        patientId: createdPatients[0].id,
        timeSlot: '10:00 - 10:15',
        sTime: `${todayIst} 10:00:00`,
        eTime: `${todayIst} 10:15:00`,
        status: 'waiting',
        tokenNo: 1,
        tokenNumber: 'W-01',
        visitType: 'follow_up',
        remarks: 'Routine BP & sugar review',
      },
      {
        patientId: createdPatients[1].id,
        timeSlot: '10:15 - 10:30',
        sTime: `${todayIst} 10:15:00`,
        eTime: `${todayIst} 10:30:00`,
        status: 'scheduled',
        tokenNo: 2,
        tokenNumber: 'W-02',
        visitType: 'first_visit',
        remarks: 'Seasonal fever & cough x 3 days',
      },
      {
        patientId: createdPatients[2].id,
        timeSlot: '10:30 - 10:45',
        sTime: `${todayIst} 10:30:00`,
        eTime: `${todayIst} 10:45:00`,
        status: 'scheduled',
        tokenNo: 3,
        tokenNumber: 'W-03',
        visitType: 'first_visit',
        remarks: 'Migraine headache evaluation',
      },
    ];

    for (const s of samples) {
      await prisma.appointment.create({
        data: {
          patientId: s.patientId,
          doctorId: doctor.id,
          date: todayIst,
          timeSlot: s.timeSlot,
          sTime: s.sTime,
          eTime: s.eTime,
          sTimeKey: `${todayIst.replace(/-/g, '')}${s.sTime.slice(11, 16).replace(':', '')}`,
          status: s.status,
          department: doctor.department,
          remarks: s.remarks,
          tokenNo: s.tokenNo,
          queueNumber: s.tokenNo,
          tokenNumber: s.tokenNumber,
          visitType: s.visitType,
          mode: 'in_person',
          branchId: branch.id,
          addDate: todayIst,
          registrationTime: new Date().toISOString(),
        },
      });
    }
  }

  console.log('Clinic demo seed ready:');
  console.log('  Organization: Sahyadri Care Clinic (CLINIC, INR, Asia/Kolkata)');
  console.log('  Clinic Admin: sahyadri.admin@clinic.in');
  console.log('  Doctor:       dr.deshmukh@clinic.in');
  console.log('  Receptionist: reception@sahyadri.in');
  console.log('  Assistant:    assistant@sahyadri.in');
}

main()
  .catch((err) => {
    console.error('Clinic seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
