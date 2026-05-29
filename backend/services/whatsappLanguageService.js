/**
 * CIVFIX WhatsApp Multi-Language Service
 * ======================================
 * Detects the language of incoming WhatsApp messages and generates replies
 * in the detected language. Supports 10 Indian languages + English.
 *
 * Language codes (ISO 639-1):
 *   en - English, hi - Hindi, mr - Marathi, te - Telugu, kn - Kannada
 *   ml - Malayalam, pa - Punjabi, bn - Bengali, gu - Gujarati, ta - Tamil
 */

// Distinctive word/suffix/character patterns per language
// These are high-precision signals (low false-positive rate)
const LANGUAGE_SIGNATURES = {
  hi: {
    // Hindi: Devanagari + common Hindi words
    script: /[\u0900-\u097F]/,
    markers: /\b(hai|hain|ka|ki|ke|mein|par|se|bhi|nahi|bahut|kya|yeh|woh|sakta|sakti|kar|karo|karen|hoga|hogi|karna|karne|hua|huyi|tha|thi|the|raha|rahi|rahe|gaya|gayi|gaye|karte|karti|liye|wala|wali|vale)\b/i,
    name: 'Hindi',
    nameNative: 'हिन्दी',
  },
  mr: {
    // Marathi: Devanagari + Marathi-specific endings
    script: /[\u0900-\u097F]/,
    markers: /\b(ahe|ahet|nahi|kay|asel|asel ka|tar|pan|madhe|madhech|jatil|yeil|ghya|ghe|mhanje|mhanun|tyala|tyamule|sathi|mule|kartoy|kartat|aala|aali|gele)\b/i,
    name: 'Marathi',
    nameNative: 'मराठी',
  },
  te: {
    // Telugu
    script: /[\u0C00-\u0C7F]/,
    markers: /\b(undi|undhi|ledu|ledhu|unnadi|unnayi|chesi|cheyandi|ivvandi|ra|vachindi|vachayi|pothundi|pothayi|kavali|undali|bagundi|chala|inko|eppudu|akkada|ikkada)\b/i,
    name: 'Telugu',
    nameNative: 'తెలుగు',
  },
  kn: {
    // Kannada
    script: /[\u0C80-\u0CFF]/,
    markers: /\b(ide|illa|ideya|maadalu|maadi|beku|beda|aagide|aagilla|hogi|banni|alli|illi|yaru|yenu|yake|hege|eshtu|tumba|chennagide|swalpa)\b/i,
    name: 'Kannada',
    nameNative: 'ಕನ್ನಡ',
  },
  ml: {
    // Malayalam
    script: /[\u0D00-\u0D7F]/,
    markers: /\b(undu|illa|aanu|alle|cheyyan|cheyyam|varunnu|pokunnu|nokku|nalla|valare|kurachu|evide|ivide|enthu|ethra|aarkum|enikku|ninakku|avanu|aval)\b/i,
    name: 'Malayalam',
    nameNative: 'മലയാളം',
  },
  pa: {
    // Punjabi: Gurmukhi script
    script: /[\u0A00-\u0A7F]/,
    markers: /\b(hai|han|da|di|de|nu|vich|ton|bahut|karo|karan|hunda|hundi|gaya|gayi|aaya|aayi|jaanda|jaandi|sakda|sakdi|karda|kardi|nahi|kar|karo|karan|si|san|ne|da|de|di|te|utte|thalle|vich|kol|ch|hai|han)\b/i,
    name: 'Punjabi',
    nameNative: 'ਪੰਜਾਬੀ',
  },
  bn: {
    // Bengali
    script: /[\u0980-\u09FF]/,
    markers: /\b(ache|nei|kora|korun|korte|hocche|hobe|hoyeche|jaben|jabe|asbe|asben|bolchi|bolchen|bolbe|dekhun|janen|kivabe|kothay|ei|ota|keno|ki|karon|jonno|theke|diye|ar|ebong|ba|tahole|kintu)\b/i,
    name: 'Bengali',
    nameNative: 'বাংলা',
  },
  gu: {
    // Gujarati
    script: /[\u0A80-\u0AFF]/,
    markers: /\b(che|nathi|karva|karo|karvanu|thase|thayu|joye|joie|avse|avyo|avso|jase|jao|javanu|aap|aapne|tame|hve|tyare|kyare|kyan|tyan|shu|shu thayu|kharab|sari|ghani|thodu|biju)\b/i,
    name: 'Gujarati',
    nameNative: 'ગુજરાતી',
  },
  ta: {
    // Tamil
    script: /[\u0B80-\u0BFF]/,
    markers: /\b(irukku|illai|irunthathu|irukirathu|pannu|pannunga|vaanga|ponga|paaru|paarunga|romba|konjam|enge|inge|enna|eppo|yaar|yenna|yethukku|eppadi|evalavu|nanraga|nalla|illai|vendam|vendumnu)\b/i,
    name: 'Tamil',
    nameNative: 'தமிழ்',
  },
  en: {
    // English: default (no specific script range)
    script: /^/,
    markers: /\b(the|and|for|not|this|that|with|have|from|they|what|when|where|which|about|there|their|road|water|please|broken|issue|street|report|help|need|fix|broken|garbage|pothole|light|drain|sewage)\b/i,
    name: 'English',
    nameNative: 'English',
  },
};

// Language-specific reply templates (used when no locale files on backend)
const REPLY_TEMPLATES = {
  en: {
    complaintCreated: (id, type, severity, dept, estimate) =>
      `✅ *Complaint Registered!*\n\n🆔 *ID:* ${id}\n📋 *Type:* ${type}\n⚠️ *Severity:* ${severity}/10\n🏢 *Department:* ${dept}\n⏱ *Est. Resolution:* ${estimate}\n\n_Reply STATUS ${id} to check progress._\n_Powered by CIVFIX_ 🛡️`,
    duplicateMerged: (id) =>
      `🔗 *Your report matches an existing issue!*\n\nIt has been linked to:\n🆔 *${id}*\n\nMore reports = faster resolution! You will receive updates on this issue.\n\n_Reply STATUS ${id} to track progress._\n_Powered by CIVFIX_ 🛡️`,
    statusReply: (id, status, type, severity, upvotes) =>
      `📊 *Status: ${id}*\n\n📋 *Type:* ${type}\n📌 *Status:* ${status}\n⚠️ *Severity:* ${severity}/10\n👍 *Upvotes:* ${upvotes}\n\n_Powered by CIVFIX_ 🛡️`,
    notFound: (id) =>
      `❌ *Complaint Not Found*\n\nNo complaint found with ID: ${id}\n\nPlease check the ID and try again.\n_Powered by CIVFIX_ 🛡️`,
    upvoteSuccess: (id, count) =>
      `👍 *Support Recorded!*\n\nYou supported: ${id}\nTotal support: ${count}\n\nThank you for your support!\n_Powered by CIVFIX_ 🛡️`,
    alreadySupported: (id) =>
      `ℹ️ You have already supported ${id}.\n\n_Powered by CIVFIX_ 🛡️`,
    help: () =>
      `🤖 *CIVFIX WhatsApp Bot*\n\n📝 *Report:* Send photo + description\n📊 *Status:* STATUS CQ-XXXX\n👍 *Support:* UPVOTE CQ-XXXX\n\nExample: "Large pothole on MG Road"\n_Powered by CIVFIX_ 🛡️`,
    missingLocation: () =>
      `📍 *Location Needed*\n\nPlease share your location or describe where the issue is.\n\nExample: "Near City Hospital, Andheri"\n_Powered by CIVFIX_ 🛡️`,
    mediaReceived: () =>
      `📸 Photo received! Please describe the issue.\n\nExample: "Broken street light near the park, not working for 3 days"\n_Powered by CIVFIX_ 🛡️`,
    genericError: () =>
      `⚠️ Sorry, we couldn't process your request. Please try again.\n\nSend "HELP" for available commands.\n_Powered by CIVFIX_ 🛡️`,
  },
  hi: {
    complaintCreated: (id, type, severity, dept, estimate) =>
      `✅ *शिकायत दर्ज!*\n\n🆔 *ID:* ${id}\n📋 *प्रकार:* ${type}\n⚠️ *गंभीरता:* ${severity}/10\n🏢 *विभाग:* ${dept}\n⏱ *अनुमानित समाधान:* ${estimate}\n\n_स्थिति जांचने के लिए STATUS ${id} भेजें।_\n_Powered by CIVFIX_ 🛡️`,
    duplicateMerged: (id) =>
      `🔗 *आपकी रिपोर्ट मौजूदा समस्या से जुड़ गई है!*\n\nयह इससे जुड़ी है:\n🆔 *${id}*\n\nअधिक रिपोर्ट = तेज़ समाधान! आपको अपडेट मिलते रहेंगे।\n\n_स्थिति जांचने के लिए STATUS ${id} भेजें।_\n_Powered by CIVFIX_ 🛡️`,
    statusReply: (id, status, type, severity, upvotes) =>
      `📊 *स्थिति: ${id}*\n\n📋 *प्रकार:* ${type}\n📌 *स्थिति:* ${status}\n⚠️ *गंभीरता:* ${severity}/10\n👍 *समर्थन:* ${upvotes}\n\n_Powered by CIVFIX_ 🛡️`,
    notFound: (id) =>
      `❌ *शिकायत नहीं मिली*\n\nID ${id} से कोई शिकायत नहीं मिली।\n\nकृपया ID जांचें और पुनः प्रयास करें।\n_Powered by CIVFIX_ 🛡️`,
    upvoteSuccess: (id, count) =>
      `👍 *समर्थन दर्ज!*\n\nआपने ${id} का समर्थन किया।\nकुल समर्थन: ${count}\n\nधन्यवाद!\n_Powered by CIVFIX_ 🛡️`,
    alreadySupported: (id) =>
      `ℹ️ आप पहले ही ${id} का समर्थन कर चुके हैं।\n\n_Powered by CIVFIX_ 🛡️`,
    help: () =>
      `🤖 *CIVFIX WhatsApp बॉट*\n\n📝 *रिपोर्ट:* फोटो + विवरण भेजें\n📊 *स्थिति:* STATUS CQ-XXXX\n👍 *समर्थन:* UPVOTE CQ-XXXX\n\nउदाहरण: "MG रोड पर बड़ा गड्ढा"\n_Powered by CIVFIX_ 🛡️`,
    missingLocation: () =>
      `📍 *स्थान आवश्यक*\n\nकृपया अपना स्थान साझा करें या बताएं कि समस्या कहां है।\n\nउदाहरण: "सिटी हॉस्पिटल, अंधेरी के पास"\n_Powered by CIVFIX_ 🛡️`,
    mediaReceived: () =>
      `📸 फोटो प्राप्त! कृपया समस्या का विवरण दें।\n\nउदाहरण: "पार्क के पास टूटी स्ट्रीट लाइट, 3 दिन से काम नहीं कर रही"\n_Powered by CIVFIX_ 🛡️`,
    genericError: () =>
      `⚠️ क्षमा करें, हम आपका अनुरोध प्रोसेस नहीं कर सके। कृपया पुनः प्रयास करें।\n\nउपलब्ध कमांड के लिए "HELP" भेजें।\n_Powered by CIVFIX_ 🛡️`,
  },
};

// Status labels per language
const STATUS_LABELS = {
  en: { pending: 'Pending', assigned: 'Assigned', in_progress: 'In Progress', resolved_pending_verification: 'Resolution Pending Verification', verified_resolved: 'Resolved ✅', rejected: 'Rejected', escalated: 'Escalated' },
  hi: { pending: 'लंबित', assigned: 'सौंपा गया', in_progress: 'प्रगति में', resolved_pending_verification: 'सत्यापन हेतु लंबित', verified_resolved: 'हल ✅', rejected: 'अस्वीकृत', escalated: 'उन्नत' },
  mr: { pending: 'प्रलंबित', assigned: 'नियुक्त', in_progress: 'प्रगतीत', resolved_pending_verification: 'पडताळणी प्रलंबित', verified_resolved: 'सोडवले ✅', rejected: 'नाकारले', escalated: 'वाढीव' },
  te: { pending: 'పెండింగ్', assigned: 'కేటాయించబడింది', in_progress: 'పురోగతిలో', resolved_pending_verification: 'ధృవీకరణ పెండింగ్', verified_resolved: 'పరిష్కరించబడింది ✅', rejected: 'తిరస్కరించబడింది', escalated: 'ఉన్నతీకరించబడింది' },
  kn: { pending: 'ಬಾಕಿ', assigned: 'ನಿಯೋಜಿಸಲಾಗಿದೆ', in_progress: 'ಪ್ರಗತಿಯಲ್ಲಿದೆ', resolved_pending_verification: 'ಪರಿಶೀಲನೆ ಬಾಕಿ', verified_resolved: 'ಪರಿಹರಿಸಲಾಗಿದೆ ✅', rejected: 'ತಿರಸ್ಕರಿಸಲಾಗಿದೆ', escalated: 'ಮೇಲ್ವಿಚಾರಣೆಗೆ' },
  ml: { pending: 'തീർപ്പുകൽപ്പിക്കാത്ത', assigned: 'നിയോഗിച്ചു', in_progress: 'പുരോഗതിയിൽ', resolved_pending_verification: 'സ്ഥിരീകരണം തീർപ്പാകാത്ത', verified_resolved: 'പരിഹരിച്ചു ✅', rejected: 'നിരസിച്ചു', escalated: 'ഉയർത്തി' },
  pa: { pending: 'ਬਕਾਇਆ', assigned: 'ਸੌਂਪਿਆ', in_progress: 'ਜਾਰੀ', resolved_pending_verification: 'ਤਸਦੀਕ ਬਾਕੀ', verified_resolved: 'ਹੱਲ ✅', rejected: 'ਰੱਦ', escalated: 'ਵਧਾਇਆ' },
  bn: { pending: 'বিচারাধীন', assigned: 'দায়িত্ব অর্পিত', in_progress: 'চলমান', resolved_pending_verification: 'যাচাই বিচারাধীন', verified_resolved: 'সমাধান ✅', rejected: 'প্রত্যাখ্যাত', escalated: 'উন্নীত' },
  gu: { pending: 'બાકી', assigned: 'સોંપાયેલ', in_progress: 'પ્રગતિમાં', resolved_pending_verification: 'ચકાસણી બાકી', verified_resolved: 'ઉકેલાયું ✅', rejected: 'નકારેલ', escalated: 'ઉન્નત' },
  ta: { pending: 'நிலுவையில்', assigned: 'ஒதுக்கப்பட்டது', in_progress: 'முன்னேற்றத்தில்', resolved_pending_verification: 'சரிபார்ப்பு நிலுவையில்', verified_resolved: 'தீர்க்கப்பட்டது ✅', rejected: 'நிராகரிக்கப்பட்டது', escalated: 'உயர்த்தப்பட்டது' },
};

/**
 * Detect the language of a text message using script detection + word markers.
 * Returns the language code (ISO 639-1).
 */
function detectLanguage(text) {
  if (!text || typeof text !== 'string') return 'en';

  const normalized = text.trim();

  // Step 1: Check for native scripts (highest confidence)
  for (const [code, sig] of Object.entries(LANGUAGE_SIGNATURES)) {
    if (code === 'en') continue; // English checked last
    if (sig.script.test(normalized)) {
      // For Devanagari (hi/mr), use word markers to disambiguate
      if (code === 'hi' || code === 'mr') {
        const mrScore = (normalized.match(LANGUAGE_SIGNATURES.mr.markers) || []).length;
        const hiScore = (normalized.match(LANGUAGE_SIGNATURES.hi.markers) || []).length;
        if (mrScore > hiScore) return 'mr';
        return 'hi';
      }
      return code;
    }
  }

  // Step 2: Check Latin-script Indian language markers (Hinglish, etc.)
  // Score each language by marker match count
  let bestLang = 'en';
  let bestScore = 0;

  for (const [code, sig] of Object.entries(LANGUAGE_SIGNATURES)) {
    const matches = (normalized.match(sig.markers) || []).length;
    // Normalize by pattern complexity — some have more markers than others
    if (matches > bestScore) {
      bestScore = matches;
      bestLang = code;
    }
  }

  // If Hindi markers significantly dominate English, classify as Hindi
  // This handles Hinglish messages like "bahut sara kachra pada hai"
  const hiMatches = (normalized.match(LANGUAGE_SIGNATURES.hi.markers) || []).length;
  const enMatches = (normalized.match(LANGUAGE_SIGNATURES.en.markers) || []).length;

  if (hiMatches > enMatches + 2) {
    return 'hi';
  }

  return 'en';
}

/**
 * Get reply template for a language, falling back to English if not available.
 */
function getReplyTemplate(lang, key) {
  // Check if we have templates for this language
  const templates = REPLY_TEMPLATES[lang] || REPLY_TEMPLATES.en;
  const fn = templates[key] || REPLY_TEMPLATES.en[key];
  return fn || REPLY_TEMPLATES.en.genericError;
}

/**
 * Get translated status label.
 */
function getStatusLabel(status, lang = 'en') {
  const labels = STATUS_LABELS[lang] || STATUS_LABELS.en;
  return labels[status] || status.replace(/_/g, ' ');
}

/**
 * Get translated issue type label.
 */
const ISSUE_TYPE_LABELS = {
  en: { pothole: 'Pothole', garbage: 'Garbage', water_leak: 'Water Leak', broken_light: 'Broken Light', damaged_road: 'Damaged Road', open_drain: 'Open Drain', encroachment: 'Encroachment', sewage: 'Sewage', tree_fallen: 'Fallen Tree', illegal_dumping: 'Illegal Dumping', footpath_damage: 'Footpath Damage', other: 'Other' },
  hi: { pothole: 'गड्ढा', garbage: 'कचरा', water_leak: 'पानी का रिसाव', broken_light: 'टूटी लाइट', damaged_road: 'क्षतिग्रस्त सड़क', open_drain: 'खुली नाली', encroachment: 'अतिक्रमण', sewage: 'सीवेज', tree_fallen: 'गिरा पेड़', illegal_dumping: 'अवैध डंपिंग', footpath_damage: 'फुटपाथ क्षति', other: 'अन्य' },
  mr: { pothole: 'खड्डा', garbage: 'कचरा', water_leak: 'पाणी गळती', broken_light: 'तुटलेली लाईट', damaged_road: 'खराब रस्ता', open_drain: 'उघडे गटार', encroachment: 'अतिक्रमण', sewage: 'सांडपाणी', tree_fallen: 'पडलेले झाड', illegal_dumping: 'बेकायदेशीर कचरा', footpath_damage: 'पदपथ नुकसान', other: 'इतर' },
};

function getIssueTypeLabel(type, lang = 'en') {
  const labels = ISSUE_TYPE_LABELS[lang] || ISSUE_TYPE_LABELS.en;
  return labels[type] || type.replace(/_/g, ' ');
}

/**
 * Get resolution estimate text per language.
 */
function getEstimateText(severity, lang = 'en') {
  let estimate;
  if (severity >= 8) estimate = '24-48 hours (urgent)';
  else if (severity >= 6) estimate = '2-4 days';
  else estimate = '5-7 days';

  // Translate estimate for Indian languages
  const translations = {
    hi: severity >= 8 ? '24-48 घंटे (अति आवश्यक)' : severity >= 6 ? '2-4 दिन' : '5-7 दिन',
    mr: severity >= 8 ? '24-48 तास (तातडीचे)' : severity >= 6 ? '2-4 दिवस' : '5-7 दिवस',
    bn: severity >= 8 ? '২৪-৪৮ ঘন্টা (জরুরি)' : severity >= 6 ? '২-৪ দিন' : '৫-৭ দিন',
    gu: severity >= 8 ? '24-48 કલાક (તાકીદે)' : severity >= 6 ? '2-4 દિવસ' : '5-7 દિવસ',
    pa: severity >= 8 ? '24-48 ਘੰਟੇ (ਜ਼ਰੂਰੀ)' : severity >= 6 ? '2-4 ਦਿਨ' : '5-7 ਦਿਨ',
    ta: severity >= 8 ? '24-48 மணிநேரம் (அவசரம்)' : severity >= 6 ? '2-4 நாட்கள்' : '5-7 நாட்கள்',
    te: severity >= 8 ? '24-48 గంటలు (అత్యవసరం)' : severity >= 6 ? '2-4 రోజులు' : '5-7 రోజులు',
    kn: severity >= 8 ? '24-48 ಗಂಟೆಗಳು (ತುರ್ತು)' : severity >= 6 ? '2-4 ದಿನಗಳು' : '5-7 ದಿನಗಳು',
    ml: severity >= 8 ? '24-48 മണിക്കൂർ (അടിയന്തരം)' : severity >= 6 ? '2-4 ദിവസം' : '5-7 ദിവസം',
  };

  return translations[lang] || estimate;
}

/**
 * Extract location from message text by scanning for common place patterns.
 * Returns { address, ward, pincode, coordinates } or null if nothing found.
 */
function extractLocationFromText(text) {
  if (!text) return null;

  const result = { address: '', ward: '', pincode: '', coordinates: null };

  // Look for ward numbers: "ward 12", "ward no 5", "ward-8", etc.
  const wardMatch = text.match(/ward\s*(no\.?\s*)?(\d+)/i);
  if (wardMatch) {
    result.ward = `Ward ${wardMatch[2]}`;
  }

  // Look for pincode: 6-digit Indian PIN code
  const pinMatch = text.match(/\b([1-9][0-9]{5})\b/);
  if (pinMatch) {
    result.pincode = pinMatch[1];
  }

  // Look for location patterns: "near X", "at X", "in X", "X road", "X colony", "X area"
  const locationPatterns = [
    /(?:near|at|in|on|behind|opposite|front of|beside)\s+([A-Za-z0-9\s,.-]{3,40}?)(?:\.|,|\s*(?:and|or|but|which|that|the|a|is|has|have|it|very|bahut|sara|sari|bada|badi)\s|$)/i,
    /([A-Za-z0-9\s.-]{3,30}?)\s+(road|street|colony|nagar|market|chowk|square|circle|bridge|flyover|temple|mandir|masjid|church|school|college|hospital|park|garden|station|stop|stand|gate|phase|block|sector|apartment|complex|mall|theatre|hotel)/i,
  ];

  for (const pattern of locationPatterns) {
    const match = text.match(pattern);
    if (match && match[1]) {
      result.address = match[1].trim() + (match[2] ? ' ' + match[2] : '');
      break;
    }
  }

  if (!result.address && !result.ward && !result.pincode) return null;
  return result;
}

module.exports = {
  detectLanguage,
  getReplyTemplate,
  getStatusLabel,
  getIssueTypeLabel,
  getEstimateText,
  extractLocationFromText,
  LANGUAGE_SIGNATURES,
  STATUS_LABELS,
  REPLY_TEMPLATES,
};