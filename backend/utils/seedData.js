require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');
const Department = require('../models/Department');
const Complaint = require('../models/Complaint');
const Analytics = require('../models/Analytics');

const BHOPAL_LOCATIONS = [
  { name: 'New Market', lat: 23.2332, lng: 77.4011, ward: 'Ward 1' },
  { name: 'MP Nagar', lat: 23.2300, lng: 77.4350, ward: 'Ward 2' },
  { name: 'Arera Colony', lat: 23.2100, lng: 77.4500, ward: 'Ward 3' },
  { name: 'Shahpura', lat: 23.1900, lng: 77.4700, ward: 'Ward 4' },
  { name: 'Kolar Road', lat: 23.1800, lng: 77.4800, ward: 'Ward 4' },
  { name: 'Habibganj', lat: 23.2280, lng: 77.4380, ward: 'Ward 5' },
  { name: 'Govindpura', lat: 23.2700, lng: 77.4700, ward: 'Ward 6' },
  { name: 'Bairagarh', lat: 23.2900, lng: 77.3800, ward: 'Ward 7' },
  { name: 'Bhopal Junction', lat: 23.2687, lng: 77.4096, ward: 'Ward 8' },
  { name: 'TT Nagar', lat: 23.2350, lng: 77.3980, ward: 'Ward 9' },
  { name: 'Bittan Market', lat: 23.2060, lng: 77.4620, ward: 'Ward 10' },
  { name: 'Kamla Nagar', lat: 23.2550, lng: 77.4020, ward: 'Ward 7' },
  { name: 'Peer Gate', lat: 23.2620, lng: 77.4180, ward: 'Ward 1' },
  { name: 'Idgah Hills', lat: 23.2740, lng: 77.4060, ward: 'Ward 3' },
  { name: 'Misrod', lat: 23.1700, lng: 77.4900, ward: 'Ward 11' },
];

const ISSUE_TYPES = ['pothole', 'garbage', 'water_leak', 'broken_light', 'damaged_road', 'open_drain', 'encroachment', 'other'];

const COMPLAINT_TEMPLATES = [
  { type: 'pothole', titles: ['Large pothole on main road', 'Deep crater near school zone', 'Multiple potholes on highway stretch', 'Pothole causing accidents', 'Road cave-in near market area', 'Dangerous pothole at intersection', 'Water-filled pothole on service road', 'Sinkhole forming near drain'] },
  { type: 'garbage', titles: ['Garbage dump overflowing', 'Waste not collected for 5 days', 'Open dumping near residential area', 'Medical waste found on roadside', 'Construction debris blocking path', 'Garbage burning causing smoke', 'Street bins missing covers'] },
  { type: 'water_leak', titles: ['Major water pipe burst', 'Continuous water leakage for weeks', 'Underground pipe leaking on road', 'Water main damage flooding street', 'Sewage water mixing with supply'] },
  { type: 'broken_light', titles: ['Street light not working for month', 'Entire lane in darkness', 'Broken pole dangerous for pedestrians', 'Flickering street lights at crossing', 'Park lights all malfunctioning'] },
  { type: 'damaged_road', titles: ['Road surface completely broken', 'Speed breaker too damaged', 'Road divider collapsed', 'Footpath tiles broken and dangerous', 'Bridge road surface cracking'] },
  { type: 'open_drain', titles: ['Open drain near school', 'Drain cover missing on main road', 'Sewage overflowing into street', 'Blocked drain causing flooding', 'Dangerous open manhole'] },
  { type: 'encroachment', titles: ['Illegal shops blocking footpath', 'Vehicles parked on pedestrian way', 'Construction material on public road'] },
  { type: 'other', titles: ['Stray animal menace in colony', 'Illegal hoarding blocking view', 'Noise pollution from factory'] },
];

const STATUSES = ['pending', 'assigned', 'in_progress', 'resolved_pending_verification', 'verified_resolved'];
const DESCRIPTIONS = [
  'This issue has been persisting for over two weeks now. Despite multiple complaints to the local ward office, no action has been taken. The residents are suffering daily.',
  'Urgent attention needed. This is right next to a school and poses a serious safety hazard for children walking to school every morning.',
  'This problem gets worse during rainy season. Last monsoon, two people were injured because of this. Please fix before next rains.',
  'Multiple residents have reported this issue. It has been here for at least a month and is getting worse every day.',
  'This is on the main road used by hundreds of people daily. It causes traffic jams and is a safety hazard for two-wheeler riders.',
  'We have been raising this issue in every ward meeting but nothing has been done. This affects over 500 families in the area.',
  'Emergency repair needed. This has caused property damage to nearby houses and shops. Insurance claims are being filed.',
  'The concerned department visited once but did temporary fix which lasted only 3 days. Permanent solution required.',
  'This issue is right at the market entrance. Shopkeepers are losing business because customers avoid this area.',
  'Senior citizens and differently-abled people face extreme difficulty because of this. Please prioritize this complaint.',
];

async function seedDatabase() {
  try {
    await connectDB();
    console.log('🗑️  Clearing existing data...');

    await User.deleteMany({});
    await Department.deleteMany({});
    await Complaint.deleteMany({});
    await Analytics.deleteMany({});

    console.log('👤 Creating users...');

    const hashedPassword = await bcrypt.hash('Admin@123', 12);
    const citizenPassword = await bcrypt.hash('Test@123', 12);

    const admins = await User.insertMany([
      {
        name: 'Dr. Priya Sharma',
        email: 'admin@civiq.in',
        password: hashedPassword,
        role: 'admin',
        phone: '9876543210',
        trustScore: 100,
        isVerified: true,
        location: { city: 'Bhopal', ward: 'Ward 1', coordinates: { lat: 23.2332, lng: 77.4011 } },
      },
      {
        name: 'Rajesh Kumar Singh',
        email: 'rajesh.admin@civiq.in',
        password: hashedPassword,
        role: 'admin',
        phone: '9876543211',
        trustScore: 100,
        isVerified: true,
        location: { city: 'Bhopal', ward: 'Ward 4', coordinates: { lat: 23.1900, lng: 77.4700 } },
      },
      {
        name: 'Meera Verma',
        email: 'meera.admin@civiq.in',
        password: hashedPassword,
        role: 'admin',
        phone: '9876543212',
        trustScore: 100,
        isVerified: true,
        location: { city: 'Bhopal', ward: 'Ward 9', coordinates: { lat: 23.2350, lng: 77.3980 } },
      },
    ]);

    const departments = await Department.insertMany([
      {
        name: 'Roads and Infrastructure',
        code: 'ROADS',
        city: 'Bhopal',
        handlesIssueTypes: ['pothole', 'damaged_road'],
        contact: { email: 'roads@bhopal.gov.in', phone: '0755-2551001' },
        performanceScore: 72,
        avgResolutionDays: 4.5,
        totalAssigned: 15,
        totalResolved: 10,
      },
      {
        name: 'Sanitation and Waste Management',
        code: 'SANITATION',
        city: 'Bhopal',
        handlesIssueTypes: ['garbage', 'open_drain'],
        contact: { email: 'sanitation@bhopal.gov.in', phone: '0755-2551002' },
        performanceScore: 68,
        avgResolutionDays: 3.2,
        totalAssigned: 12,
        totalResolved: 8,
      },
      {
        name: 'Water Supply Department',
        code: 'WATER',
        city: 'Bhopal',
        handlesIssueTypes: ['water_leak'],
        contact: { email: 'water@bhopal.gov.in', phone: '0755-2551003' },
        performanceScore: 75,
        avgResolutionDays: 2.8,
        totalAssigned: 8,
        totalResolved: 6,
      },
      {
        name: 'Electricity and Street Lighting',
        code: 'ELECTRICITY',
        city: 'Bhopal',
        handlesIssueTypes: ['broken_light'],
        contact: { email: 'electricity@bhopal.gov.in', phone: '0755-2551004' },
        performanceScore: 80,
        avgResolutionDays: 2.0,
        totalAssigned: 10,
        totalResolved: 9,
      },
    ]);

    const officers = await User.insertMany([
      {
        name: 'Suresh Patel',
        email: 'suresh@civiq.in',
        password: hashedPassword,
        role: 'department_officer',
        department: departments[0]._id,
        phone: '9876543220',
        trustScore: 90,
        isVerified: true,
        location: { city: 'Bhopal', ward: 'Ward 1' },
      },
      {
        name: 'Anita Deshmukh',
        email: 'anita@civiq.in',
        password: hashedPassword,
        role: 'department_officer',
        department: departments[1]._id,
        phone: '9876543221',
        trustScore: 85,
        isVerified: true,
        location: { city: 'Bhopal', ward: 'Ward 4' },
      },
      {
        name: 'Vikram Tiwari',
        email: 'vikram@civiq.in',
        password: hashedPassword,
        role: 'department_officer',
        department: departments[2]._id,
        phone: '9876543222',
        trustScore: 88,
        isVerified: true,
        location: { city: 'Bhopal', ward: 'Ward 6' },
      },
      {
        name: 'Kavita Sahu',
        email: 'kavita@civiq.in',
        password: hashedPassword,
        role: 'department_officer',
        department: departments[3]._id,
        phone: '9876543223',
        trustScore: 92,
        isVerified: true,
        location: { city: 'Bhopal', ward: 'Ward 9' },
      },
      {
        name: 'Deepak Yadav',
        email: 'deepak@civiq.in',
        password: hashedPassword,
        role: 'department_officer',
        department: departments[0]._id,
        phone: '9876543224',
        trustScore: 87,
        isVerified: true,
        location: { city: 'Bhopal', ward: 'Ward 7' },
      },
    ]);

    for (let i = 0; i < departments.length; i++) {
      const deptOfficers = officers.filter(
        (o) => o.department && o.department.toString() === departments[i]._id.toString()
      );
      departments[i].officers = deptOfficers.map((o) => o._id);
      departments[i].head = deptOfficers[0]?._id;
      await departments[i].save();
    }

    const citizenNames = [
      'Rahul Gupta', 'Priya Mishra', 'Amit Sharma', 'Sunita Devi', 'Ravi Shankar',
      'Neha Agrawal', 'Mohit Pandey', 'Pooja Verma', 'Sanjay Thakur', 'Aarti Kumari',
      'Vikash Soni', 'Rekha Jaiswal', 'Manoj Kumar', 'Shweta Tripathi', 'Akash Dewangan',
      'Deepa Sahu', 'Rohit Patel', 'Nisha Rani', 'Gaurav Singh', 'Anjali Tiwari',
    ];

    const citizens = [];
    for (let i = 0; i < citizenNames.length; i++) {
      const loc = BHOPAL_LOCATIONS[i % BHOPAL_LOCATIONS.length];
      citizens.push({
        name: citizenNames[i],
        email: i === 0 ? 'rahul@example.com' : `${citizenNames[i].split(' ')[0].toLowerCase()}${i}@example.com`,
        password: citizenPassword,
        role: 'citizen',
        phone: `98765${String(43300 + i).padStart(5, '0')}`,
        trustScore: 40 + Math.floor(Math.random() * 50),
        totalReports: Math.floor(Math.random() * 8) + 1,
        verifiedReports: Math.floor(Math.random() * 4),
        isVerified: Math.random() > 0.3,
        location: {
          city: 'Bhopal',
          ward: loc.ward,
          coordinates: { lat: loc.lat, lng: loc.lng },
        },
      });
    }

    const insertedCitizens = await User.insertMany(citizens);
    console.log(`   ✅ ${admins.length} admins, ${officers.length} officers, ${insertedCitizens.length} citizens created`);

    console.log('📝 Creating complaints...');

    const deptMap = {
      pothole: departments[0]._id,
      damaged_road: departments[0]._id,
      garbage: departments[1]._id,
      open_drain: departments[1]._id,
      water_leak: departments[2]._id,
      broken_light: departments[3]._id,
      encroachment: departments[0]._id,
      other: departments[0]._id,
    };

    const complaints = [];
    const typeDistribution = [
      ...Array(8).fill('pothole'),
      ...Array(7).fill('garbage'),
      ...Array(5).fill('water_leak'),
      ...Array(5).fill('broken_light'),
      ...Array(5).fill('damaged_road'),
      ...Array(2).fill('open_drain'),
      ...Array(2).fill('encroachment'),
      ...Array(1).fill('other'),
    ];

    const statusDistribution = [
      ...Array(10).fill('pending'),
      ...Array(4).fill('assigned'),
      ...Array(4).fill('in_progress'),
      ...Array(12).fill('resolved_pending_verification'),
      ...Array(5).fill('verified_resolved'),
    ];

    for (let i = 0; i < 35; i++) {
      const issueType = typeDistribution[i % typeDistribution.length];
      const status = statusDistribution[i % statusDistribution.length];
      const loc = BHOPAL_LOCATIONS[i % BHOPAL_LOCATIONS.length];
      const citizen = insertedCitizens[i % insertedCitizens.length];
      const severity = Math.floor(Math.random() * 8) + 3;
      const template = COMPLAINT_TEMPLATES.find((t) => t.type === issueType);
      const title = template.titles[i % template.titles.length];
      const description = DESCRIPTIONS[i % DESCRIPTIONS.length];

      const daysAgo = Math.floor(Math.random() * 25) + 1;
      const createdAt = new Date();
      createdAt.setDate(createdAt.getDate() - daysAgo);

      const timeline = [
        {
          action: 'reported',
          performedBy: citizen._id,
          timestamp: createdAt,
          note: 'Complaint submitted by citizen',
        },
        {
          action: 'ai_analyzed',
          timestamp: new Date(createdAt.getTime() + 5000),
          note: `AI classified as ${issueType} with severity ${severity}/10`,
        },
      ];

      let resolvedAt = null;
      let verifiedAt = null;
      let assignedOfficer = null;

      if (['assigned', 'in_progress', 'resolved_pending_verification', 'verified_resolved'].includes(status)) {
        const assignedDate = new Date(createdAt.getTime() + 1000 * 60 * 60 * 6);
        const deptOfficerList = officers.filter(
          (o) => o.department && o.department.toString() === deptMap[issueType].toString()
        );
        assignedOfficer = deptOfficerList.length > 0 ? deptOfficerList[0]._id : officers[0]._id;

        timeline.push({
          action: 'assigned',
          performedBy: admins[0]._id,
          timestamp: assignedDate,
          note: 'Assigned to department',
        });
      }

      if (['in_progress', 'resolved_pending_verification', 'verified_resolved'].includes(status)) {
        timeline.push({
          action: 'in_progress',
          performedBy: assignedOfficer || officers[0]._id,
          timestamp: new Date(createdAt.getTime() + 1000 * 60 * 60 * 24),
          note: 'Work started on the issue',
        });
      }

      if (['resolved_pending_verification', 'verified_resolved'].includes(status)) {
        resolvedAt = new Date(createdAt.getTime() + 1000 * 60 * 60 * 24 * (Math.random() * 5 + 1));
        timeline.push({
          action: 'resolved_pending_verification',
          performedBy: assignedOfficer || officers[0]._id,
          timestamp: resolvedAt,
          note: 'Issue has been resolved, awaiting citizen verification',
        });
      }

      if (status === 'verified_resolved') {
        verifiedAt = new Date(resolvedAt.getTime() + 1000 * 60 * 60 * 24);
        timeline.push({
          action: 'verified_resolved',
          performedBy: citizen._id,
          timestamp: verifiedAt,
          note: 'Fix verified by citizen through AI photo comparison',
        });
      }

      const latJitter = (Math.random() - 0.5) * 0.005;
      const lngJitter = (Math.random() - 0.5) * 0.005;

      complaints.push({
        complaintId: `CQ-${createdAt.getFullYear()}${String(createdAt.getMonth() + 1).padStart(2, '0')}${String(createdAt.getDate()).padStart(2, '0')}-${String(i + 1).padStart(4, '0')}`,
        title,
        description,
        issueType,
        category: issueType,
        severity,
        priorityScore: severity * 10 + Math.floor(Math.random() * 30),
        status,
        media: {
          beforeImages: [
            {
              url: `https://placehold.co/800x600/1F3A5F/FFFFFF?text=${issueType.replace('_', '+')}`,
              publicId: `civiq_${issueType}_${i}`,
              uploadedAt: createdAt,
            },
          ],
          afterImages: status === 'verified_resolved'
            ? [{
                url: `https://placehold.co/800x600/27A85E/FFFFFF?text=Fixed`,
                publicId: `civiq_fixed_${i}`,
                uploadedAt: verifiedAt,
              }]
            : [],
          videos: [],
        },
        location: {
          address: `${loc.name}, Bhopal, Madhya Pradesh`,
          ward: loc.ward,
          city: 'Bhopal',
          pincode: '462001',
          coordinates: {
            type: 'Point',
            coordinates: [loc.lng + lngJitter, loc.lat + latJitter],
          },
        },
        aiAnalysis: {
          detectedCategory: issueType,
          confidenceScore: 0.75 + Math.random() * 0.2,
          severityReason: `${title} detected with ${severity >= 7 ? 'high' : 'moderate'} impact`,
          estimatedAge: `${Math.floor(Math.random() * 4) + 1}-${Math.floor(Math.random() * 4) + 5} days`,
          analyzedAt: createdAt,
          ...(status === 'verified_resolved'
            ? { verificationResult: 'fixed', verificationConfidence: 0.85 + Math.random() * 0.1 }
            : {}),
        },
        reportedBy: citizen._id,
        assignedTo: ['assigned', 'in_progress', 'resolved_pending_verification', 'verified_resolved'].includes(status)
          ? deptMap[issueType]
          : undefined,
        assignedOfficer: assignedOfficer || undefined,
        reportCount: Math.floor(Math.random() * 3) + 1,
        upvotes: insertedCitizens
          .slice(0, Math.floor(Math.random() * 8))
          .map((c) => c._id),
        citizenTrustScoreAtReport: citizen.trustScore,
        timeline,
        resolutionNote: resolvedAt ? 'Issue has been addressed by the concerned department' : undefined,
        resolvedAt,
        verifiedAt,
        isPublic: true,
        createdAt,
        updatedAt: verifiedAt || resolvedAt || createdAt,
      });
    }

    await Complaint.insertMany(complaints);
    console.log(`   ✅ ${complaints.length} complaints created`);

    console.log('📊 Creating analytics data...');

    const wards = [...new Set(BHOPAL_LOCATIONS.map((l) => l.ward))];
    const analyticsData = [];

    for (let dayOffset = 30; dayOffset >= 0; dayOffset--) {
      const date = new Date();
      date.setDate(date.getDate() - dayOffset);
      date.setHours(0, 0, 0, 0);

      for (const ward of wards) {
        analyticsData.push({
          date,
          ward,
          city: 'Bhopal',
          totalComplaints: Math.floor(Math.random() * 10) + 2,
          resolvedComplaints: Math.floor(Math.random() * 6) + 1,
          pendingComplaints: Math.floor(Math.random() * 5) + 1,
          avgResolutionTime: Math.random() * 5 + 1,
          issueBreakdown: {
            pothole: Math.floor(Math.random() * 3),
            garbage: Math.floor(Math.random() * 3),
            water_leak: Math.floor(Math.random() * 2),
            broken_light: Math.floor(Math.random() * 2),
            damaged_road: Math.floor(Math.random() * 2),
            open_drain: Math.floor(Math.random() * 1),
            encroachment: Math.floor(Math.random() * 1),
            sewage: Math.floor(Math.random() * 1),
            tree_fallen: Math.floor(Math.random() * 1),
            illegal_dumping: Math.floor(Math.random() * 1),
            footpath_damage: Math.floor(Math.random() * 1),
            other: Math.floor(Math.random() * 1),
          },
          healthScore: 50 + Math.floor(Math.random() * 40),
        });
      }
    }

    await Analytics.insertMany(analyticsData);
    console.log(`   ✅ ${analyticsData.length} analytics records created`);

    console.log('\n🎉 Seed data created successfully!');

    console.log('🏥 Computing ward health scores...');
    const { updateAllWardScores } = require('../services/healthScoreService');
    await updateAllWardScores('Bhopal');
    console.log('   ✅ Ward health scores computed');

    console.log('\n📋 Login Credentials:');
    console.log('   Admin:   admin@civiq.in / Admin@123');
    console.log('   Citizen: rahul@example.com / Test@123');
    console.log('   Officer: suresh@civiq.in / Admin@123\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Seed error:', error);
    process.exit(1);
  }
}

seedDatabase();