import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { initializeAppCheck, ReCaptchaV3Provider } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app-check.js";

// Enable App Check Debug Token on localhost
if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
  self.FIREBASE_APPCHECK_DEBUG_TOKEN = true;
}

const firebaseConfig = {
  apiKey: "AIzaSyB2XnDhJe8YAKLdTTb-Ih37jGPvRCfDyM4",
  authDomain: "kavach-1930.firebaseapp.com",
  projectId: "kavach-1930",
  storageBucket: "kavach-1930.firebasestorage.app",
  messagingSenderId: "62482825557",
  appId: "1:62482825557:web:b83f6b5771f6366800afdc"
};

const app = initializeApp(firebaseConfig);

// Protect API calls with Firebase App Check
try {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider("6LeIxAcTAAAAAJcZVRqyHh71UMIEGNQ_MXjiZKhI"),
    isTokenAutoRefreshEnabled: true
  });
} catch (err) {
  console.warn("App Check initialization notice:", err);
}

let hybridModel = null;
let cloudMultimodalModel = null;

async function initFirebaseAILogic() {
  try {
    const aiModule = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-ai.js");
    const { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } = aiModule;
    const ai = getAI(app, { backend: new GoogleAIBackend() });

    hybridModel = getGenerativeModel(ai, {
      model: "gemini-3.8-flash",
      mode: InferenceMode ? InferenceMode.PREFER_ON_DEVICE : "prefer_on_device"
    });

    cloudMultimodalModel = getGenerativeModel(ai, {
      model: "gemini-3.8-flash",
      mode: InferenceMode ? InferenceMode.ONLY_IN_CLOUD : "only_in_cloud"
    });
  } catch (err) {
    console.warn("Firebase AI Logic SDK init notice:", err);
  }
}
initFirebaseAILogic();

let currentLangCode = "en";
let currentLangName = "English";
let selectedImageBase64 = null;
let selectedImageMime = "image/jpeg";
let onDeviceNanoAvailable = false;

// Detect Chrome Built-in AI (Gemini Nano) availability at startup
async function detectOnDeviceNano() {
  const badge = document.getElementById("hybridEngineBadge");
  const footerStatus = document.getElementById("footerHybridStatus");
  try {
    const hasPromptApi =
      (typeof window.LanguageModel !== "undefined") ||
      (typeof window.ai !== "undefined" && typeof window.ai.languageModel !== "undefined");

    if (hasPromptApi) {
      onDeviceNanoAvailable = true;
      if (badge) badge.textContent = "NANO + CLOUD";
      if (footerStatus) footerStatus.textContent = "● ON-DEVICE NANO + CLOUD READY";
    } else {
      onDeviceNanoAvailable = false;
      if (badge) badge.textContent = "CLOUD GEMINI";
      if (footerStatus) footerStatus.textContent = "● FIREBASE CLOUD GEMINI READY";
    }
  } catch {
    onDeviceNanoAvailable = false;
  }
}
detectOnDeviceNano();

const SPEECH_LOCALE_MAP = {
  hi: "hi-IN",
  en: "en-IN",
  bn: "bn-IN",
  mr: "mr-IN",
  te: "te-IN",
  ta: "ta-IN",
  gu: "gu-IN",
  ur: "ur-IN",
  kn: "kn-IN",
  ml: "ml-IN",
  pa: "pa-IN",
  or: "or-IN",
  as: "as-IN",
  ne: "ne-IN",
  mai: "hi-IN",
  kok: "mr-IN",
  doi: "hi-IN",
  sa: "hi-IN",
  bho: "hi-IN",
  awa: "hi-IN",
  bra: "hi-IN",
  kfy: "hi-IN",
  gbm: "hi-IN",
  kha: "hi-IN",
  noe: "hi-IN",
  raj: "hi-IN",
  hne: "hi-IN",
  bgc: "hi-IN"
};

// Initialize silent Google Translate engine (English source -> 22+ Indian Languages)
function googleTranslateElementInit() {
  if (window.google && google.translate) {
    new google.translate.TranslateElement(
      {
        pageLanguage: "en",
        includedLanguages: "en,hi,bn,mr,te,ta,gu,ur,kn,or,ml,pa,as,mai,ne,gom,sd,doi,mni-Mtei,sa,bho",
        autoDisplay: false
      },
      "google_translate_element"
    );
  }
}
window.googleTranslateElementInit = googleTranslateElementInit;

// Bulletproof Drop-Cap Splitter: Always splits cleanly from the full unbroken sentence
function applyDropCapFromFullSentence(fullSentence) {
  const dropcapChar = document.getElementById("dropcapChar");
  const dropcapBody = document.getElementById("dropcapBody");
  if (!dropcapChar || !dropcapBody) return;

  const cleaned = (fullSentence || "").replace(/\s+/g, " ").trim();
  if (!cleaned) return;

  let graphemes;
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    const segmenter = new Intl.Segmenter(currentLangCode || "en", { granularity: "grapheme" });
    graphemes = Array.from(segmenter.segment(cleaned), (s) => s.segment);
  } else {
    graphemes = Array.from(cleaned);
  }

  dropcapChar.textContent = graphemes[0];
  dropcapBody.textContent = graphemes.slice(1).join("");
}

function syncTranslatedDropCap() {
  const dropcapChar = document.getElementById("dropcapChar");
  const dropcapBody = document.getElementById("dropcapBody");
  if (!dropcapChar || !dropcapBody) return;

  if (currentLangCode === "en") {
    applyDropCapFromFullSentence(dropcapBody.getAttribute("data-full-en"));
    return;
  }
  const gtCode = langSelect.options[langSelect.selectedIndex]?.getAttribute("data-gt") || "en";
  if (gtCode === "hi") {
    applyDropCapFromFullSentence(dropcapBody.getAttribute("data-full-hi"));
    return;
  }

  if (dropcapBody.dataset.translatedApplied === gtCode) return;
  const currentText = dropcapBody.textContent.replace(/\s+/g, " ").trim();
  if (currentText && !currentText.startsWith("nline fraud")) {
    applyDropCapFromFullSentence(currentText);
    dropcapBody.dataset.translatedApplied = gtCode;
  }
}

function triggerGooglePageTranslation(gtCode) {
  const combo = document.querySelector(".goog-te-combo");
  if (gtCode === "en" || gtCode === "hi") {
    document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    if (combo && combo.value !== "") {
      combo.value = "";
      combo.dispatchEvent(new Event("change"));
    }
    return;
  }
  if (combo) {
    combo.value = gtCode;
    combo.dispatchEvent(new Event("change"));
    setTimeout(syncTranslatedDropCap, 700);
    setTimeout(syncTranslatedDropCap, 1500);
  }
}

// 1. 33+ Indian Languages & Regional Dialects Selector
const langSelect = document.getElementById("langSelect");
langSelect.addEventListener("change", () => {
  const chosenOption = langSelect.options[langSelect.selectedIndex];
  currentLangCode = chosenOption.value;
  currentLangName = chosenOption.getAttribute("data-name") || chosenOption.textContent;
  const gtCode = chosenOption.getAttribute("data-gt") || "en";

  const useHindiDirect = gtCode === "hi";
  const baseKey = useHindiDirect ? "hi" : "en";

  document.querySelectorAll("[data-en]").forEach((el) => {
    const label = el.getAttribute(`data-${baseKey}`);
    if (label) el.textContent = label;
  });

  const dropcapBody = document.getElementById("dropcapBody");
  if (dropcapBody) {
    delete dropcapBody.dataset.translatedApplied;
    const fullSource = useHindiDirect
      ? dropcapBody.getAttribute("data-full-hi")
      : dropcapBody.getAttribute("data-full-en");
    applyDropCapFromFullSentence(fullSource);
  }

  const input = document.getElementById("threatInput");
  input.placeholder = useHindiDirect
    ? `यहाँ कोई भी संदिग्ध मैसेज, लिंक या UPI रिक्वेस्ट पेस्ट करें (${currentLangName} में परिणाम के लिए)...`
    : `Paste any suspicious SMS, bank KYC link, or UPI payment request here (AI verdict in ${currentLangName})...`;

  triggerGooglePageTranslation(gtCode);
});

// 2. Scanner Tabs & Sample Loader
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.getAttribute("data-tab");
    if (target === "sample") {
      document.getElementById("threatInput").value =
        "URGENT: Your SBI YONO account will be blocked today! Update PAN & KYC immediately at http://sbi-kyc-verify2026.in or call 9876543210.";
      document.querySelector('[data-tab="text"]').click();
      return;
    }
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${target}`).classList.add("active");
  });
});

// 3. Real Screenshot Base64 Reader + Preview for Vision OCR
const screenshotInput = document.getElementById("screenshotInput");
const screenshotPreview = document.getElementById("screenshotPreview");
const fileNameLabel = document.getElementById("fileNameLabel");

screenshotInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;

  selectedImageMime = file.type || "image/jpeg";
  const reader = new FileReader();
  reader.onload = () => {
    selectedImageBase64 = reader.result;
    screenshotPreview.src = reader.result;
    screenshotPreview.classList.remove("hidden");
    fileNameLabel.textContent =
      currentLangCode === "en"
        ? `Selected: ${file.name} (Ready for Gemini Multimodal Vision OCR)`
        : `चुनी गई फ़ाइल: ${file.name} (Gemini विज़न जांच के लिए तैयार)`;
  };
  reader.readAsDataURL(file);
});

// Clear Scanner Button
const clearScanBtn = document.getElementById("clearScanBtn");
clearScanBtn.addEventListener("click", () => {
  document.getElementById("threatInput").value = "";
  screenshotInput.value = "";
  selectedImageBase64 = null;
  screenshotPreview.classList.add("hidden");
  fileNameLabel.textContent =
    currentLangCode === "en"
      ? "Click to select a suspicious WhatsApp or UPI screenshot (PNG, JPG, WEBP)"
      : "संदिग्ध WhatsApp या UPI स्क्रीनशॉट चुनने के लिए क्लिक करें (PNG, JPG, WEBP)";
  document.getElementById("scanResult").classList.add("hidden");
  clearScanBtn.classList.add("hidden");
});

// 4. Live Word-by-Word Voice Input (Web Speech API)
const voiceBtn = document.getElementById("voiceBtn");
const voiceBtnLabel = document.getElementById("voiceBtnLabel");
let activeRecognition = null;

voiceBtn.addEventListener("click", () => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert("Voice recognition is supported in Chrome / Edge.");
    return;
  }

  if (activeRecognition) {
    activeRecognition.stop();
    return;
  }

  const recognition = new SpeechRecognition();
  activeRecognition = recognition;
  recognition.lang = SPEECH_LOCALE_MAP[currentLangCode] || "en-IN";
  recognition.interimResults = true;
  recognition.continuous = false;

  document.querySelector('[data-tab="text"]').click();
  const inputBox = document.getElementById("threatInput");
  const baseText = inputBox.value.trim();

  voiceBtn.classList.add("listening");
  voiceBtnLabel.textContent =
    currentLangCode === "en" ? "Listening live..." : "सुन रहा है... बोलें";

  recognition.onresult = (event) => {
    let liveTranscript = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      liveTranscript += event.results[i][0].transcript;
    }
    inputBox.value = baseText ? `${baseText} ${liveTranscript}` : liveTranscript;
  };

  recognition.onerror = () => {
    voiceBtn.classList.remove("listening");
    voiceBtnLabel.textContent = currentLangCode === "en" ? "Voice Input" : "बोलकर लिखें";
    activeRecognition = null;
  };

  recognition.onend = () => {
    voiceBtn.classList.remove("listening");
    voiceBtnLabel.textContent = currentLangCode === "en" ? "Voice Input" : "बोलकर लिखें";
    activeRecognition = null;
  };

  recognition.start();
});

// Helper: Extract text from uploaded screenshot via Tesseract OCR (works offline too)
async function extractScreenshotOcrText(imageDataUrl) {
  if (!imageDataUrl || !window.Tesseract) return "";
  try {
    const ocrLangs = currentLangCode === "hi" ? "eng+hin" : "eng";
    const result = await window.Tesseract.recognize(imageDataUrl, ocrLangs);
    return (result?.data?.text || "").replace(/\s+/g, " ").trim();
  } catch {
    return "";
  }
}

// Helper: Parse JSON cleanly from model response
function parseGeminiJson(rawText) {
  const cleaned = String(rawText || "")
    .replace(/```json/gi, "")
    .replace(/```/g, "")
    .trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  const jsonSlice = firstBrace !== -1 && lastBrace !== -1
    ? cleaned.slice(firstBrace, lastBrace + 1)
    : cleaned;
  return JSON.parse(jsonSlice);
}

// Helper: Direct On-Device Chrome Prompt API (Gemini Nano)
async function runDirectChromeNano(promptText) {
  if (typeof window.LanguageModel !== "undefined") {
    const session = await window.LanguageModel.create({
      expectedInputs: [{ type: "text", languages: ["en"] }],
      expectedOutputs: [{ type: "text", languages: ["en"] }]
    });
    const responseText = await session.prompt(promptText);
    if (session.destroy) session.destroy();
    return responseText;
  }
  if (window.ai && window.ai.languageModel) {
    const session = await window.ai.languageModel.create();
    const responseText = await session.prompt(promptText);
    if (session.destroy) session.destroy();
    return responseText;
  }
  throw new Error("On-device Gemini Nano is unavailable in this browser.");
}

// Helper: Direct Cloud Gemini 2.5 Flash execution
async function runDirectCloudGemini(promptText, imageBase64, imageMime) {
  const parts = [{ text: promptText }];
  if (imageBase64) {
    parts.push({
      inline_data: {
        mime_type: imageMime || "image/jpeg",
        data: imageBase64.split(",")[1]
      }
    });
  }
  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${firebaseConfig.apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts }] })
    }
  );
  const data = await resp.json();
  if (!resp.ok || data.error) {
    throw new Error(data.error?.message || "Cloud Gemini request failed.");
  }
  return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

// 5. Core Threat Analysis (Firebase AI Logic: On-Device Gemini Nano + Cloud Gemini Fallback)
document.getElementById("analyzeBtn").addEventListener("click", async () => {
  const text = document.getElementById("threatInput").value.trim();

  if (!text && !selectedImageBase64) {
    alert(
      currentLangCode === "en"
        ? "Please paste a message/URL or upload a screenshot first."
        : "कृपया पहले कोई मैसेज, लिंक या स्क्रीनशॉट डालें।"
    );
    return;
  }

  const analyzeBtn = document.getElementById("analyzeBtn");
  analyzeBtn.disabled = true;

  const startedAt = performance.now();
  let extractedOcrText = "";

  try {
    if (selectedImageBase64) {
      analyzeBtn.textContent =
        currentLangCode === "en"
          ? "Reading Screenshot via Vision OCR..."
          : "स्क्रीनशॉट का टेक्स्ट पढ़ा जा रहा है...";
      extractedOcrText = await extractScreenshotOcrText(selectedImageBase64);
    }

    analyzeBtn.textContent =
      currentLangCode === "en"
        ? `Analyzing in ${currentLangName} (Hybrid AI)...`
        : `${currentLangName} में Hybrid AI जांच हो रही है...`;

    const combinedEvidence = [text, extractedOcrText].filter(Boolean).join(" | ");
    const systemPrompt = `You are Kavach 1930, an Indian cyber-fraud forensic AI. Analyze the evidence below and reply ONLY with valid JSON (no markdown, no backticks) matching this exact schema:
{"risk_level":"HIGH|MEDIUM|LOW","risk_score":0-100,"verdict_title":"short headline","summary":"2-sentence explanation in ${currentLangName}","flags":["red flag 1 in ${currentLangName}","red flag 2 in ${currentLangName}"],"action_steps":["action 1 in ${currentLangName}","action 2 in ${currentLangName}"],"detected_urls":["url1"],"english_summary":"2-sentence formal English summary for 1930 complaint","english_flags":["English flag 1","English flag 2"]}

Evidence:
${combinedEvidence || "Inspect the attached payment/message screenshot carefully."}`;

    let rawResponseText = "";
    let engineUsed = "HYBRID AI";

    const withTimeout = (promise, ms = 20000) =>
      Promise.race([
        promise,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("CLOUD_TIMEOUT")), ms)
        )
      ]);

    try {
      if (selectedImageBase64 && navigator.onLine) {
        const base64Data = selectedImageBase64.split(",")[1];
        const result = await withTimeout(
          cloudMultimodalModel.generateContent([
            systemPrompt,
            { inlineData: { data: base64Data, mimeType: selectedImageMime } }
          ])
        );
        rawResponseText = result.response.text();
        engineUsed = "FIREBASE AI LOGIC · CLOUD VISION";
      } else if (!navigator.onLine) {
        rawResponseText = await runDirectChromeNano(systemPrompt);
        engineUsed = "ON-DEVICE GEMINI NANO (OFFLINE)";
      } else {
        if (onDeviceNanoAvailable) {
          try {
            rawResponseText = await runDirectChromeNano(systemPrompt);
            engineUsed = "ON-DEVICE GEMINI NANO";
          } catch {
            const result = await withTimeout(hybridModel.generateContent(systemPrompt));
            rawResponseText = result.response.text();
            engineUsed = "FIREBASE AI LOGIC · CLOUD GEMINI";
          }
        } else {
          const result = await withTimeout(hybridModel.generateContent(systemPrompt));
          rawResponseText = result.response.text();
          engineUsed = "FIREBASE AI LOGIC · CLOUD GEMINI";
        }
      }

      const latencyMs = Math.round(performance.now() - startedAt);
      const parsedVerdict = parseGeminiJson(rawResponseText);
      renderHybridVerdict(parsedVerdict, combinedEvidence, latencyMs, engineUsed);
    } catch (err) {
      console.error("Cloud AI failed:", err, err?.status, err?.customErrorData);
      const latencyMs = Math.round(performance.now() - startedAt);
      const localVerdict = buildLocalFallbackAnalysis(combinedEvidence || "Attached screenshot inspection");
      renderHybridVerdict(localVerdict, combinedEvidence, latencyMs, "ON-DEVICE EDGE FALLBACK · LOCAL ENGINE");
    }
  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.textContent =
      currentLangCode === "en" ? "Analyze with Hybrid AI" : "अभी जांचें (Hybrid AI Scan)";
    clearScanBtn.classList.remove("hidden");
  }
});
function buildLocalFallbackAnalysis(text) {
  const urls = text.match(/https?:\/\/[^\s]+/gi) || [];
  const hasUrgency = /urgent|blocked|suspend|immediately|today|expire|kyc|pan|verify|arrest|customs|parcel|lottery|reward|otp|upi|apk/i.test(text);
  const hasBankBrand = /sbi|yono|hdfc|icici|axis|boi|pnb|bob|canara|union|kotak|paytm|phonepe|gpay|rbi|npci|electricity|challan/i.test(text);
  const hasPhone = /\b[6-9]\d{9}\b/.test(text);

  let score = 20;
  const flags = [];

  if (urls.length > 0) {
    score += 35;
    flags.push(`Unverified external link detected (${urls[0]}) — official Indian banks never ask for KYC/PAN updates via SMS links.`);
  }
  if (hasUrgency) {
    score += 25;
    flags.push("Artificial urgency and account-suspension threat used to trigger panic compliance.");
  }
  if (hasBankBrand) {
    score += 12;
    flags.push("Brand impersonation detected mimicking a trusted financial/utility institution.");
  }
  if (hasPhone) {
    score += 8;
    flags.push("Unverified mobile callback number embedded instead of an official 1800 toll-free helpline.");
  }

  score = Math.min(score, 98);
  const riskLevel = score >= 70 ? "HIGH" : score >= 40 ? "MEDIUM" : "LOW";

  if (flags.length === 0) {
    flags.push("No obvious phishing URL or high-pressure financial trigger detected, though manual sender verification is still advised.");
  }

  return {
    risk_level: riskLevel,
    risk_score: score,
    verdict_title: riskLevel === "HIGH"
      ? "High-Confidence Phishing & Credential Harvesting Attempt"
      : riskLevel === "MEDIUM"
      ? "Suspicious Message — Verify Before Acting"
      : "No Immediate Phishing Indicators Detected",
    summary: riskLevel === "HIGH"
      ? "This message uses classic social-engineering urgency and impersonation tactics designed to steal banking credentials or UPI access. Do not click the link or call the listed number."
      : "Inspect the sender ID carefully and confirm directly through your bank's official mobile app before sharing any details.",
    flags,
    action_steps: [
      "Do NOT click on any link, download any APK, or share OTP/UPI PIN.",
      "Block the sender and report the SMS/WhatsApp message on Chakshu (sancharsaathi.gov.in).",
      "If any money or credential was shared, immediately call 1930 or file an urgent complaint on cybercrime.gov.in."
    ],
    detected_urls: urls
  };
}
function renderHybridVerdict(data, originalText, latencyMs, engineUsed) {
  const panel = document.getElementById("scanResult");
  const badge = document.getElementById("riskBadge");

  const level = (data.risk_level || "MEDIUM").toUpperCase();
  const score = typeof data.risk_score === "number" ? ` · ${data.risk_score}/100` : "";
  badge.textContent = `${level} RISK${score}`;

  badge.className = "risk-pill notranslate";
  if (level === "LOW") badge.classList.add("safe");
  else if (level === "MEDIUM") badge.classList.add("medium");

  const incidentId = `KVH-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  document.getElementById("inferenceMeta").textContent =
    `${incidentId} · ${engineUsed} · ${latencyMs}ms`;

  const telemetryTag = document.getElementById("telemetryRegionTag");
  if (telemetryTag) {
    telemetryTag.textContent = `LIVE TELEMETRY · ${engineUsed}`;
  }

  document.getElementById("resultHeadline").textContent = data.verdict_title || `${level} Risk Assessment`;
  document.getElementById("resultExplanation").textContent = data.summary || "";

  const list = document.getElementById("resultReasons");
  list.innerHTML = "";
  const flags = Array.isArray(data.flags) && data.flags.length ? data.flags : ["Contextual forensic inspection completed."];
  flags.forEach((f) => {
    const li = document.createElement("li");
    li.textContent = f;
    list.appendChild(li);
  });

  const actionWrap = document.getElementById("actionStepsWrap");
  const actionList = document.getElementById("resultActions");
  actionList.innerHTML = "";
  if (Array.isArray(data.action_steps) && data.action_steps.length) {
    data.action_steps.forEach((step) => {
      const li = document.createElement("li");
      li.textContent = step;
      actionList.appendChild(li);
    });
    actionWrap.classList.remove("hidden");
  } else {
    actionWrap.classList.add("hidden");
  }

  // 1930 Evidence Draft Modal Flow
  document.getElementById("copyEvidenceBtn").onclick = () => {
    const urlsLine =
      Array.isArray(data.detected_urls) && data.detected_urls.length
        ? data.detected_urls.join(", ")
        : "None detected";
    const enFlags =
      Array.isArray(data.english_flags) && data.english_flags.length
        ? data.english_flags.join(" | ")
        : flags.join(" | ");

    const draft = [
      "NATIONAL CYBERCRIME REPORTING PORTAL (1930 / cybercrime.gov.in) — EVIDENCE SUMMARY",
      `Incident Reference ID: ${incidentId}`,
      `Inference Engine: ${engineUsed}`,
      `UTC Timestamp: ${new Date().toISOString()}`,
      `Assessed Risk Level: ${level} (${data.risk_score ?? "N/A"}/100) — ${data.category || "Cyber Fraud Inquiry"}`,
      `Detected URLs / Handles: ${urlsLine}`,
      `Submitted Evidence Text: ${originalText || "[Screenshot Image Inspected via Multimodal Vision OCR]"}`,
      `Forensic Summary: ${data.english_summary || data.summary || ""}`,
      `Key Forensic Indicators: ${enFlags}`
    ].join("\n");

    const modal = document.getElementById("evidenceModal");
    const draftTextarea = document.getElementById("evidenceDraftText");
    draftTextarea.value = draft;
    modal.classList.remove("hidden");
  };

  panel.classList.remove("hidden");
}

// Modal Top-Right Copy Button -> Closes Site Modal -> Triggers Browser Confirmation
const evidenceModal = document.getElementById("evidenceModal");
document.getElementById("modalCloseBtn").addEventListener("click", () => {
  evidenceModal.classList.add("hidden");
});
evidenceModal.addEventListener("click", (e) => {
  if (e.target === evidenceModal) evidenceModal.classList.add("hidden");
});
document.getElementById("modalCopyBtn").addEventListener("click", async () => {
  const draftText = document.getElementById("evidenceDraftText").value;
  try {
    await navigator.clipboard.writeText(draftText);
  } catch {
    const ta = document.getElementById("evidenceDraftText");
    ta.select();
    document.execCommand("copy");
  }
  evidenceModal.classList.add("hidden");
  setTimeout(() => {
    alert("Legal draft copied to clipboard! Ready to paste on cybercrime.gov.in or share with 1930.");
  }, 80);
});

function renderServiceNotice(payload, latencyMs) {
  const panel = document.getElementById("scanResult");
  const badge = document.getElementById("riskBadge");
  badge.textContent = "HYBRID AI NOTICE";
  badge.className = "risk-pill medium notranslate";

  document.getElementById("inferenceMeta").textContent =
    `FIREBASE AI LOGIC · ${latencyMs}ms`;

  document.getElementById("resultHeadline").textContent =
    currentLangCode === "en"
      ? "Unable to Complete AI Analysis Right Now"
      : "अभी AI विश्लेषण पूरा नहीं हो सका";

  document.getElementById("resultExplanation").textContent =
    payload.details || "Please ensure Chrome Built-in AI is enabled or check internet connectivity and retry.";

  document.getElementById("resultReasons").innerHTML = "";
  document.getElementById("actionStepsWrap").classList.add("hidden");
  panel.classList.remove("hidden");
}

// 6. Interactive 4-Module Switcher
const moduleSnippets = {
  forensics: {
    title: "On-Device Gemini Nano Forensics",
    code: `{\n  "target": "http://sbi-kyc-update-alert24.in",\n  "inference_mode": "ON_DEVICE (Chrome Gemini Nano)",\n  "offline_capable": true,\n  "risk_level": "HIGH (96/100)",\n  "recommended_action": "Do not open link or share OTP. Report to 1930."\n}`
  },
  ocr: {
    title: "Cloud Gemini Multimodal Vision OCR",
    code: `{\n  "image_type": "WhatsApp Payment Forward",\n  "sdk": "Firebase AI Logic (gemini-2.5-flash)",\n  "extracted_entities": ["UPI Collect Request", "₹14,999", "bit.ly/claim-now"],\n  "verdict": "QR / COLLECT REQUEST SCAM",\n  "note": "Entering UPI PIN always deducts money, never receives it."\n}`
  },
  ledger: {
    title: "Zero-Storage Privacy & App Check Guard",
    code: `{\n  "security": "Firebase App Check Attestation",\n  "local_processing": "Chrome Prompt API (Gemini Nano)",\n  "data_retention": "0 Bytes Stored on Server",\n  "status": "PRIVACY-FIRST ACTIVE"\n}`
  },
  dispatch: {
    title: "1930 & Cybercrime.gov.in Evidence Builder",
    code: `{\n  "helpline": "1930 (I4C National Cyber Helpline)",\n  "portal": "https://cybercrime.gov.in",\n  "draft_language": "Formal English (Official Portal Ready)",\n  "evidence_bundle": ["UTC Timestamp", "Detected URLs", "Forensic Indicators"]\n}`
  }
};

document.querySelectorAll(".module-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".module-item").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const mod = moduleSnippets[btn.getAttribute("data-module")];
    document.getElementById("previewTitle").textContent = mod.title;
    document.getElementById("previewCode").textContent = mod.code;
  });
});

// 7. Subtle Editorial Node Constellation Canvas
const canvas = document.getElementById("threatCanvas");
if (canvas) {
  const ctx = canvas.getContext("2d");
  const nodes = Array.from({ length: 34 }, (_, i) => ({
    x: 70 + ((i * 97) % 340),
    y: 50 + ((i * 61) % 340),
    r: i % 5 === 0 ? 7 : i % 3 === 0 ? 4.5 : 2.5,
    vx: (i % 2 === 0 ? 1 : -1) * 0.15,
    vy: (i % 3 === 0 ? 1 : -1) * 0.12
  }));

  function drawNetwork() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    nodes.forEach((n) => {
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 40 || n.x > 440) n.vx *= -1;
      if (n.y < 40 || n.y > 400) n.vy *= -1;
    });

    ctx.strokeStyle = "rgba(28, 28, 26, 0.16)";
    ctx.lineWidth = 0.8;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const dist = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
        if (dist < 88) {
          ctx.beginPath();
          ctx.moveTo(nodes[i].x, nodes[i].y);
          ctx.lineTo(nodes[j].x, nodes[j].y);
          ctx.stroke();
        }
      }
    }

    nodes.forEach((n) => {
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fillStyle = "#1C1C1A";
      ctx.fill();
    });
    requestAnimationFrame(drawNetwork);
  }
  drawNetwork();
}