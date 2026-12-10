const toggle = document.getElementById("enabledToggle");
const eventsList = document.getElementById("eventsList");
const statRedacted = document.getElementById("statRedacted");
const statOverride = document.getElementById("statOverride");
const clearBtn = document.getElementById("clearBtn");

function render() {
  chrome.storage.local.get(["enabled", "events"], (res) => {
    toggle.checked = res.enabled !== false;
    const events = res.events || [];

    statRedacted.textContent = events.filter((e) => e.action === "redacted").length;
    statOverride.textContent = events.filter((e) => e.action === "overridden").length;

    if (events.length === 0) {
      eventsList.innerHTML = '<div class="empty">لا توجد أحداث بعد</div>';
      return;
    }

    eventsList.innerHTML = events
      .slice(0, 20)
      .map((e) => {
        const time = new Date(e.time).toLocaleTimeString("ar-SA", {
          hour: "2-digit",
          minute: "2-digit",
        });
        const label = e.action === "redacted" ? "تم التعتيم" : "إرسال بتجاوز";
        return `<div class="event-item"><span>${label} · ${e.total} عنصر</span><span>${time}</span></div>`;
      })
      .join("");
  });
}

toggle.addEventListener("change", () => {
  chrome.storage.local.set({ enabled: toggle.checked });
});

clearBtn.addEventListener("click", () => {
  chrome.storage.local.set({ events: [] }, render);
});

render();
