/**
 * CIVFIX WhatsApp Bot — Comprehensive Test Suite
 * ===============================================
 * Tests all WhatsApp bot features without needing Twilio or ngrok.
 *
 * USAGE: node test-whatsapp.js
 * PREREQUISITE: Server must be running (npm run dev)
 *
 * Test Categories:
 *   1. Complaint Creation (English, Hinglish, Hindi, Marathi)
 *   2. Smart Location Detection (text extraction)
 *   3. Duplicate Detection & Community Reporting
 *   4. STATUS Command Lookup
 *   5. UPVOTE / SUPPORT Command
 *   6. HELP Command
 *   7. Multi-Language Reply Verification
 *   8. Error Handling (empty messages, missing location)
 */

const http = require('http');

const API_URL = 'http://localhost:5000/api/whatsapp/incoming';
const PASS = '✅';
const FAIL = '❌';
const SKIP = '⏭️';

let testResults = { passed: 0, failed: 0, skipped: 0, total: 0 };
let lastComplaintId = null;

function sendMessage(payload) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(payload);
    const req = http.request(
      API_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, ...JSON.parse(data) });
          } catch {
            resolve({ status: res.statusCode, raw: data });
          }
        });
      }
    );
    req.on('error', (err) => reject(err));
    req.write(body);
    req.end();
  });
}

function assert(condition, testName, detail = '') {
  testResults.total++;
  if (condition) {
    testResults.passed++;
    console.log(`  ${PASS} ${testName}${detail ? ' — ' + detail : ''}`);
  } else {
    testResults.failed++;
    console.log(`  ${FAIL} ${testName}${detail ? ' — ' + detail : ''}`);
  }
}

async function runTest(name, payload, validations) {
  console.log(`\n━━━ ${name} ━━━`);
  try {
    const response = await sendMessage(payload);
    if (validations) {
      validations(response);
    }
    return response;
  } catch (err) {
    console.log(`  ${FAIL} Request failed: ${err.message}`);
    testResults.total++;
    testResults.failed++;
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════
// TEST SUITE
// ═══════════════════════════════════════════════════════════════════════════════

async function runAllTests() {
  console.log('╔══════════════════════════════════════════════════╗');
  console.log('║   CIVFIX WhatsApp Bot — Comprehensive Test      ║');
  console.log('║   v2.0 — Full Feature Coverage                   ║');
  console.log('╚══════════════════════════════════════════════════╝\n');
  console.log('📡 API:', API_URL);
  console.log('⚠️  Server must be running: npm run dev\n');

  // ─── Category 1: Complaint Creation ─────────────────────────────────────
  console.log('┌─────────────────────────────────────────────────┐');
  console.log('│  CATEGORY 1: Complaint Creation                  │');
  console.log('└─────────────────────────────────────────────────┘');

  // Test 1.1: English complaint with location
  const res1 = await runTest(
    'Test 1.1 — English Pothole Report with Location',
    {
      phone: '919876543210',
      text: 'large pothole on MG Road near City Hospital, very dangerous for two wheelers',
      name: 'Rahul Sharma',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(!!res.complaintId, 'Complaint ID present');
      assert(res.complaintId?.startsWith('CQ-'), 'Complaint ID format (CQ-xxxx)');
      assert(!res.isDuplicate, 'Not marked as duplicate');
      assert(!!res.reply, 'Reply is present');
      assert(res.reply.includes('CQ-'), 'Reply contains complaint ID');
      assert(res.reply.includes('MG Road') === false, 'Reply does NOT echo raw input');
      assert(res.detectedLanguage === 'en', 'Language detected: English');
      if (res.complaintId) lastComplaintId = res.complaintId;
    }
  );

  // Test 1.2: Hinglish garbage report
  await runTest(
    'Test 1.2 — Hinglish Garbage Report',
    {
      phone: '919876543211',
      text: 'bahut sara kachra pada hai colony ke gate ke pass, 5 din se koi uthane nahi aaya',
      name: 'Priya Verma',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(!!res.complaintId, 'Complaint ID present');
      assert(res.detectedLanguage === 'hi', 'Language detected: Hindi (Hinglish)');
      assert(!!res.reply, 'Hindi reply generated');
    }
  );

  // Test 1.3: Hindi complaint (Devanagari script)
  await runTest(
    'Test 1.3 — Hindi Complaint (Devanagari)',
    {
      phone: '919876543212',
      text: 'सड़क पर बड़ा गड्ढा है, बहुत खतरनाक है कृपया जल्दी ठीक करें',
      name: 'अमित कुमार',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(!!res.complaintId, 'Complaint ID present');
      assert(res.detectedLanguage === 'hi', 'Language detected: Hindi (Devanagari)');
    }
  );

  // Test 1.4: Water leak with urgency keywords
  await runTest(
    'Test 1.4 — Water Leak (urgent keywords)',
    {
      phone: '919876543213',
      text: 'water pipe burst near school gate, emergency repair needed, water flowing on road since morning',
      name: 'Suresh Patel',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(!!res.complaintId, 'Complaint ID present');
      // Check that the saved complaint gets a complaintId
      if (res.complaintId) lastComplaintId = res.complaintId;
    }
  );

  // Test 1.5: Image + description (media URL provided)
  await runTest(
    'Test 1.5 — Image + Description Report',
    {
      phone: '919876543214',
      text: 'broken street light near City Park, not working for 3 days',
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/sample.jpg',
      name: 'Meera Joshi',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(!!res.complaintId, 'Complaint ID present (with image)');
    }
  );

  // ─── Category 2: Smart Location Detection ──────────────────────────────
  console.log('\n┌─────────────────────────────────────────────────┐');
  console.log('│  CATEGORY 2: Smart Location Detection             │');
  console.log('└─────────────────────────────────────────────────┘');

  // Test 2.1: Location in text ("near X")
  await runTest(
    'Test 2.1 — Location Extraction ("near" pattern)',
    {
      phone: '919876543215',
      text: 'garbage dump near Central Library, Bhopal — overflowing since 1 week',
      name: 'Ankit Rao',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(!!res.complaintId, 'Complaint ID present');
      assert(res.locationSource !== 'missing', 'Location source is NOT missing');
      // Should be text_extraction or default_fallback (depends on user profile)
    }
  );

  // Test 2.2: Location with ward number
  await runTest(
    'Test 2.2 — Location with Ward Number',
    {
      phone: '919876543216',
      text: 'open drain in ward 12 near the temple, very bad smell',
      name: 'Sunita Devi',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(!!res.complaintId, 'Complaint ID present');
    }
  );

  // Test 2.3: Message with no location (should ask for location)
  await runTest(
    'Test 2.3 — Missing Location (should prompt user)',
    {
      phone: '919999999999',
      text: 'there is a pothole and it is very dangerous',
      name: 'New User No Location',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(res.awaitingLocation === true, 'System asks for location');
      assert(res.reply?.includes('Location'), 'Reply mentions location needed');
    }
  );

  // ─── Category 3: Duplicate Detection ───────────────────────────────────
  console.log('\n┌─────────────────────────────────────────────────┐');
  console.log('│  CATEGORY 3: Duplicate & Community Reporting     │');
  console.log('└─────────────────────────────────────────────────┘');

  // Test 3.1: Near-duplicate complaint (same area, same type)
  // Use same phone as test 1.1 but slightly different text
  // This should create a new complaint but might link as duplicate if GPS coords match
  await runTest(
    'Test 3.1 — Potential Duplicate Report',
    {
      phone: '919876543220',
      text: 'pothole on MG Road, very deep and dangerous for bikes',
      name: 'Vikram Singh',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(!!res.complaintId, 'Complaint ID present');
      // May or may not be duplicate depending on GPS coords
      if (res.isDuplicate) {
        console.log(`  ℹ️  Detected as duplicate — community report linked (expected behavior)`);
        assert(!!res.originalId, 'Original complaint ID present');
      }
    }
  );

  // ─── Category 4: STATUS Command ─────────────────────────────────────────
  console.log('\n┌─────────────────────────────────────────────────┐');
  console.log('│  CATEGORY 4: STATUS Command Lookup                │');
  console.log('└─────────────────────────────────────────────────┘');

  // Test 4.1: STATUS with valid complaint ID
  if (lastComplaintId) {
    await runTest(
      `Test 4.1 — STATUS ${lastComplaintId} (valid ID)`,
      {
        phone: '919876543210',
        text: `STATUS ${lastComplaintId}`,
        name: 'Rahul Sharma',
      },
      (res) => {
        assert(res.status === 200, 'HTTP 200');
        assert(res.command === 'STATUS', 'Recognized as STATUS command');
        assert(res.found === true, 'Complaint found');
        assert(!!res.reply, 'Reply present');
        assert(res.complaintId === lastComplaintId, 'Correct complaint ID in response');
      }
    );
  } else {
    console.log(`  ${SKIP} No complaint ID available from previous tests`);
    testResults.skipped++;
    testResults.total++;
  }

  // Test 4.2: STATUS with non-existent ID
  await runTest(
    'Test 4.2 — STATUS CQ-FAKE999 (non-existent)',
    {
      phone: '919876543210',
      text: 'STATUS CQ-FAKE999',
      name: 'Rahul Sharma',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(res.command === 'STATUS', 'Recognized as STATUS command');
      assert(res.found === false, 'Complaint not found');
      assert(res.reply?.includes('Not Found') || res.reply?.includes('❌'), 'Not found message');
    }
  );

  // Test 4.3: STATS with valid ID (case insensitive)
  if (lastComplaintId) {
    await runTest(
      `Test 4.3 — stats ${lastComplaintId.toLowerCase()} (case insensitive)`,
      {
        phone: '919876543210',
        text: `stats ${lastComplaintId.toLowerCase()}`,
        name: 'Rahul Sharma',
      },
      (res) => {
        assert(res.status === 200, 'HTTP 200');
        assert(res.command === 'STATUS', 'STATS alias recognized');
        assert(res.found === true, 'Complaint found (case insensitive)');
      }
    );
  }

  // ─── Category 5: UPVOTE / SUPPORT Command ──────────────────────────────
  console.log('\n┌─────────────────────────────────────────────────┐');
  console.log('│  CATEGORY 5: UPVOTE / SUPPORT Command             │');
  console.log('└─────────────────────────────────────────────────┘');

  // Test 5.1: UPVOTE with valid complaint ID
  if (lastComplaintId) {
    await runTest(
      `Test 5.1 — UPVOTE ${lastComplaintId} (valid ID)`,
      {
        phone: '919876543299',
        text: `UPVOTE ${lastComplaintId}`,
        name: 'New Supporter',
      },
      (res) => {
        assert(res.status === 200, 'HTTP 200');
        assert(res.command === 'UPVOTE', 'Recognized as UPVOTE command');
        assert(res.success === true, 'Upvote successful');
        assert(typeof res.upvotesCount === 'number', 'Upvotes count is a number');
        assert(res.upvotesCount >= 1, 'At least 1 upvote');
        assert(res.reply?.includes('Support'), 'Reply mentions support');
      }
    );

    // Test 5.2: UPVOTE again (should detect already supported)
    await runTest(
      `Test 5.2 — UPVOTE ${lastComplaintId} (duplicate — same user)`,
      {
        phone: '919876543299',
        text: `UPVOTE ${lastComplaintId}`,
        name: 'New Supporter',
      },
      (res) => {
        assert(res.status === 200, 'HTTP 200');
        assert(res.command === 'UPVOTE', 'Recognized as UPVOTE command');
        assert(res.alreadySupported === true, 'Already supported detected');
      }
    );
  } else {
    console.log(`  ${SKIP} No complaint ID available for UPVOTE tests`);
    testResults.skipped += 2;
    testResults.total += 2;
  }

  // Test 5.3: SUPPORT alias
  if (lastComplaintId) {
    await runTest(
      `Test 5.3 — SUPPORT ${lastComplaintId} (alias for UPVOTE)`,
      {
        phone: '919876543298',
        text: `SUPPORT ${lastComplaintId}`,
        name: 'Alias Tester',
      },
      (res) => {
        assert(res.status === 200, 'HTTP 200');
        assert(res.command === 'UPVOTE', 'SUPPORT alias recognized');
        assert(res.success === true, 'Support successful');
      }
    );
  }

  // Test 5.4: UPVOTE non-existent complaint
  await runTest(
    'Test 5.4 — UPVOTE CQ-BOGUS (non-existent)',
    {
      phone: '919876543297',
      text: 'UPVOTE CQ-BOGUS',
      name: 'Bad ID Tester',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(res.found === false, 'Complaint not found');
    }
  );

  // ─── Category 6: HELP Command ──────────────────────────────────────────
  console.log('\n┌─────────────────────────────────────────────────┐');
  console.log('│  CATEGORY 6: HELP Command                         │');
  console.log('└─────────────────────────────────────────────────┘');

  await runTest(
    'Test 6.1 — HELP command',
    {
      phone: '919876543210',
      text: 'HELP',
      name: 'Help Seeker',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(res.reply?.includes('CIVFIX'), 'Reply mentions CIVFIX');
      assert(res.reply?.includes('STATUS'), 'Reply mentions STATUS command');
      assert(res.reply?.includes('UPVOTE'), 'Reply mentions UPVOTE command');
    }
  );

  await runTest(
    'Test 6.2 — HI (alias for HELP)',
    {
      phone: '919876543210',
      text: 'hi',
      name: 'Greeter',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(res.reply?.includes('CIVFIX'), 'HI triggers help response');
    }
  );

  // ─── Category 7: Multi-Language ─────────────────────────────────────────
  console.log('\n┌─────────────────────────────────────────────────┐');
  console.log('│  CATEGORY 7: Multi-Language Detection & Reply     │');
  console.log('└─────────────────────────────────────────────────┘');

  // Test 7.1: Marathi — Devanagari script detection
  await runTest(
    'Test 7.1 — Marathi (Devanagari script)',
    {
      phone: '919876543230',
      text: 'रस्त्यावर मोठा खड्डा आहे, खूप धोकादायक आहे कृपया लवकर दुरुस्त करा',
      name: 'राजेश',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(res.detectedLanguage === 'mr' || res.detectedLanguage === 'hi',
        `Language detected: ${res.detectedLanguage} (expected mr or hi for Devanagari)`);
    }
  );

  // Test 7.2: English-only message
  await runTest(
    'Test 7.2 — English Detection',
    {
      phone: '919876543231',
      text: 'The street light is broken and it has been dark for 4 days',
      name: 'John',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(res.detectedLanguage === 'en', 'Language detected: English');
    }
  );

  // Test 7.3: Mixed Hinglish
  await runTest(
    'Test 7.3 — Hinglish Detection',
    {
      phone: '919876543232',
      text: 'road pe bahut bada pothole hai, accident ho sakta hai, please jaldi fix karo',
      name: 'Ravi',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(res.detectedLanguage === 'hi', 'Hinglish detected as Hindi');
    }
  );

  // ─── Category 8: Edge Cases ─────────────────────────────────────────────
  console.log('\n┌─────────────────────────────────────────────────┐');
  console.log('│  CATEGORY 8: Edge Cases & Error Handling           │');
  console.log('└─────────────────────────────────────────────────┘');

  // Test 8.1: Empty message
  await runTest(
    'Test 8.1 — Empty Message',
    {
      phone: '919876543233',
      text: '',
      name: 'Empty Sender',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(!!res.reply, 'Reply present for empty message');
    }
  );

  // Test 8.2: Very long message
  const longText = 'there is a problem with the ' + 'road '.repeat(50) + 'and it needs fixing';
  await runTest(
    'Test 8.2 — Very Long Message',
    {
      phone: '919876543234',
      text: longText,
      name: 'Verbose Reporter',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(!!res.complaintId, 'Complaint created despite long text');
    }
  );

  // Test 8.3: Special characters in message
  await runTest(
    'Test 8.3 — Special Characters',
    {
      phone: '919876543235',
      text: 'Broken drain @#$% near the market!!! ☠️ Very bad smell.',
      name: 'Special Char User',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      assert(!!res.complaintId, 'Complaint created with special chars');
    }
  );

  // Test 8.4: Suspicious media URL (should be blocked)
  await runTest(
    'Test 8.4 — Suspicious Media URL',
    {
      phone: '919876543236',
      text: 'broken footpath near the station',
      imageUrl: 'https://evil-site.com/malware.exe',
      name: 'Bad Actor',
    },
    (res) => {
      assert(res.status === 200, 'HTTP 200');
      // Image should be blocked by validateMediaUrl, but complaint still created
      assert(!!res.complaintId, 'Complaint still created (media blocked but text valid)');
    }
  );

  // ─── Print Summary ──────────────────────────────────────────────────────
  console.log('\n╔══════════════════════════════════════════════════╗');
  console.log('║               TEST RESULTS SUMMARY                ║');
  console.log('╚══════════════════════════════════════════════════╝');
  console.log(`  ${PASS} Passed:  ${testResults.passed}`);
  console.log(`  ${FAIL} Failed:  ${testResults.failed}`);
  console.log(`  ${SKIP} Skipped: ${testResults.skipped}`);
  console.log(`  📊 Total:   ${testResults.total}`);
  console.log(`  📈 Pass Rate: ${((testResults.passed / (testResults.passed + testResults.failed)) * 100).toFixed(1)}%`);
  console.log('');

  if (testResults.failed > 0) {
    console.log('⚠️  Some tests failed. Check the output above for details.');
    process.exitCode = 1;
  } else {
    console.log('🎉 All tests passed!');
  }

  console.log('\n💡 TO SET UP REAL WHATSAPP:');
  console.log('   1. Go to https://console.twilio.com');
  console.log('   2. Get a WhatsApp Sandbox number (free)');
  console.log('   3. Set webhook URL: https://YOUR_DOMAIN/api/whatsapp/incoming');
  console.log('   4. Add TWILIO_ACCOUNT_SID + TWILIO_AUTH_TOKEN to .env');
  console.log('   5. Or use ngrok for local dev: ngrok http 5000');
  console.log('');
}

runAllTests().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});