// content.js — يعمل داخل صفحة chat.openai.com / chatgpt.com
// يعترض محاولة الإرسال، يفحص النص، ويعرض تنبيه قبل خروج أي بيانات حساسة

(function () {
  let enabled = true;
  let bypassOnce = false; // يسمح بمرور الإرسال مرة واحدة بعد تأكيد المستخدم
  let currentBanner = null;

  chrome.storage.local.get(["enabled"], (res) => {
    enabled = res.enabled !== false; // مفعّل افتراضياً
  });
  chrome.storage.onChanged.addListener((changes) => {
    if (changes.enabled) enabled = changes.enabled.newValue !== false;
  });

  // ---------- إيجاد عناصر واجهة ChatGPT ----------
  function findInputEl() {
    return (
      document.querySelector("#prompt-textarea") ||
      document.querySelector('textarea[name="prompt-textarea"]') ||
      document.querySelector('div[contenteditable="true"]')
    );
  }

  function findSendBtn() {
    return (
      document.querySelector('button[data-testid="send-button"]') ||
      document.querySelector('button[aria-label*="Send" i]') ||
      document.querySelector('button[aria-label*="إرسال"]')
    );
  }

  function getElementText(el) {
    if (!el) return "";
    if (el.tagName === "TEXTAREA") return el.value;
    return el.innerText || el.textContent || "";
  }

  function setElementText(el, text) {
    if (!el) return;
    el.focus();
    if (el.tagName === "TEXTAREA") {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        "value"
      ).set;
      setter.call(el, text);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    } else {
      document.execCommand("selectAll", false, null);
      document.execCommand("insertText", false, text);
    }
  }

  // ---------- تسجيل الأحداث محلياً (بدون سيرفر) ----------
  function logEvent(entry) {
    chrome.storage.local.get(["events"], (res) => {
      const events = res.events || [];
      events.unshift({ ...entry, time: Date.now() });
      chrome.storage.local.set({ events: events.slice(0, 200) });
    });
  }

  // ---------- بانر التنبيه ----------
  function removeBanner() {
    if (currentBanner) {
      currentBanner.remove();
      currentBanner = null;
    }
  }

  function showBanner(inputEl, matches, onRedact, onSendAnyway) {
    removeBanner();
    const counts = window.AIGuardrail.summarize(matches);
    const chips = window.AIGuardrail.PATTERNS.filter((p) => counts[p.key] > 0)
      .map((p) => `<span class="aig-chip">${p.label} × ${counts[p.key]}</span>`)
      .join("");

    const banner = document.createElement("div");
    banner.className = "aig-banner";
    banner.innerHTML = `
      <div class="aig-banner-head">
        <span class="aig-banner-icon">⛨</span>
        <span class="aig-banner-title">تم رصد بيانات حساسة في رسالتك</span>
      </div>
      <div class="aig-chips">${chips}</div>
      <div class="aig-actions">
        <button class="aig-btn aig-btn-primary" data-action="redact">تعتيم تلقائي وإرسال</button>
        <button class="aig-btn aig-btn-ghost" data-action="anyway">إرسال كما هو</button>
        <button class="aig-btn aig-btn-cancel" data-action="cancel">إلغاء والتعديل يدوياً</button>
      </div>
    `;

    const container = inputEl.closest("form") || inputEl.parentElement || document.body;
    container.insertAdjacentElement("beforebegin", banner);
    currentBanner = banner;

    banner.addEventListener("click", (e) => {
      const action = e.target?.dataset?.action;
      if (!action) return;
      if (action === "redact") onRedact();
      if (action === "anyway") onSendAnyway();
      if (action === "cancel") removeBanner();
    });
  }

  // ---------- منطق الاعتراض ----------
  function attemptSend(inputEl, triggerOriginalSend) {
    if (!enabled) return triggerOriginalSend();
    if (bypassOnce) {
      bypassOnce = false;
      return triggerOriginalSend();
    }

    const text = getElementText(inputEl);
    const matches = window.AIGuardrail.detect(text);

    if (matches.length === 0) {
      return triggerOriginalSend();
    }

    // إيقاف الإرسال وعرض التنبيه
    showBanner(
      inputEl,
      matches,
      () => {
        // تعتيم تلقائي
        const redacted = window.AIGuardrail.redact(text, matches);
        setElementText(inputEl, redacted);
        logEvent({ action: "redacted", total: matches.length, counts: window.AIGuardrail.summarize(matches) });
        removeBanner();
        setTimeout(() => {
          bypassOnce = true;
          triggerOriginalSend();
        }, 50);
      },
      () => {
        // إرسال كما هو (تجاوز من المستخدم — يُسجَّل كحدث)
        logEvent({ action: "overridden", total: matches.length, counts: window.AIGuardrail.summarize(matches) });
        removeBanner();
        bypassOnce = true;
        triggerOriginalSend();
      }
    );
  }

  // اعتراض ضغط زر الإرسال
  document.addEventListener(
    "click",
    (e) => {
      const btn = e.target.closest && e.target.closest("button");
      if (!btn) return;
      const sendBtn = findSendBtn();
      if (btn !== sendBtn) return;
      const inputEl = findInputEl();
      if (!inputEl) return;

      if (!enabled || bypassOnce) return; // يمر عادي

      const text = getElementText(inputEl);
      const matches = window.AIGuardrail.detect(text);
      if (matches.length === 0) return; // يمر عادي، ما فيه شي حساس

      e.preventDefault();
      e.stopImmediatePropagation();
      attemptSend(inputEl, () => btn.click());
    },
    true
  );

  // اعتراض Enter داخل مربع الكتابة
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key !== "Enter" || e.shiftKey) return;
      const inputEl = findInputEl();
      if (!inputEl || !inputEl.contains(e.target) && e.target !== inputEl) return;

      if (!enabled || bypassOnce) return;

      const text = getElementText(inputEl);
      const matches = window.AIGuardrail.detect(text);
      if (matches.length === 0) return;

      e.preventDefault();
      e.stopImmediatePropagation();
      attemptSend(inputEl, () => {
        const kbEvent = new KeyboardEvent("keydown", {
          key: "Enter",
          code: "Enter",
          bubbles: true,
          cancelable: true,
        });
        inputEl.dispatchEvent(kbEvent);
      });
    },
    true
  );
})();
