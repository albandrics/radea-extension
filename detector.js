// detector.js — الطبقة 1 (أنماط ثابتة) + كشف أسماء مبسّط
// يعمل داخل سياق content script، يُحمَّل قبل content.js

(function () {
  const PATTERNS = [
    { key: "id",    label: "هوية / إقامة", tag: "هوية",    regex: /\b[12]\d{9}\b/g },
    { key: "phone", label: "رقم جوال",      tag: "جوال",    regex: /\b(?:\+?966|0)5\d{8}\b/g },
    { key: "iban",  label: "آيبان",         tag: "آيبان",   regex: /\bSA\d{2}[0-9]{18}\b/g },
    { key: "key",   label: "مفتاح API",     tag: "API",     regex: /\b(?:sk|pk|AKIA)[-_A-Za-z0-9]{10,}\b/g },
    { key: "email", label: "بريد إلكتروني", tag: "بريد",    regex: /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g },
    { key: "name",  label: "اسم شخص",       tag: "اسم",     regex: /(?:اسم العميل|السيد|الأستاذ|الأخ)\s*:?\s*([\u0621-\u064A]+(?:\s[\u0621-\u064A]+){0,2})/g },
  ];

  function detect(text) {
    if (!text) return [];
    let matches = [];
    PATTERNS.forEach((p) => {
      const re = new RegExp(p.regex.source, p.regex.flags);
      let m;
      while ((m = re.exec(text)) !== null) {
        if (p.key === "name" && m[1]) {
          const start = m.index + m[0].indexOf(m[1]);
          matches.push({ start, end: start + m[1].length, ...p, matchedText: m[1] });
        } else {
          matches.push({ start: m.index, end: m.index + m[0].length, ...p, matchedText: m[0] });
        }
        if (m.index === re.lastIndex) re.lastIndex++;
      }
    });
    matches.sort((a, b) => a.start - b.start);
    // إزالة التداخل
    const clean = [];
    let lastEnd = -1;
    matches.forEach((m) => {
      if (m.start >= lastEnd) {
        clean.push(m);
        lastEnd = m.end;
      }
    });
    return clean;
  }

  function redact(text, matches) {
    let out = "";
    let cursor = 0;
    matches.forEach((m) => {
      out += text.slice(cursor, m.start);
      out += `[معتّم:${m.tag}]`;
      cursor = m.end;
    });
    out += text.slice(cursor);
    return out;
  }

  function summarize(matches) {
    const counts = {};
    PATTERNS.forEach((p) => (counts[p.key] = 0));
    matches.forEach((m) => (counts[m.key] = (counts[m.key] || 0) + 1));
    return counts;
  }

  window.AIGuardrail = { PATTERNS, detect, redact, summarize };
})();
