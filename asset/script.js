// ============================================================================
// CẤU HÌNH LỜI CHÚC — Điền nội dung tiếng Việt của bạn vào đây
// ============================================================================
const LETTER_CONFIG = {
  title: "MERRY CHRISTMAS 🎄",
  bodyLines: [
    "Chúc bạn một mùa Giáng sinh thật vui vẻ và tuyệt vời! 🎄🎅 Hy vọng bạn sẽ luôn cảm thấy ấm áp và thoải mái trong những ngày lễ. Chúc bạn có thể gạt bỏ mọi lo lắng trong suốt mùa Giáng sinh và tìm thấy niềm vui trong mùa lễ hội này. ❄️☃️ Chúc bạn có những giây phút vui vẻ trong mùa đông. Chúc bạn may mắn trong năm mới sắp tới! ✨🎁 Mong bạn luôn nở nụ cười trên khuôn mặt trong mùa lễ hội này và hoàn thành được mọi điều mình mong muốn. ❤️ Hãy giữ gìn sức khỏe nhé! 🧣😊"
  ],
  signOff: "Gửi bạn chút ấm áp mùa đông 🧣"
};

// ============================================================================
// STATE MACHINE & TƯƠNG TÁC MỞ / ĐÓNG THƯ, TYPEWRITER, WEB AUDIO
// ============================================================================
(function () {
  "use strict";

  const stageEl = document.getElementById("stage");
  const canvasEl = document.getElementById("pixelCanvas");
  const badgeEl = document.getElementById("timelineBadge");
  const envelopeDock = document.getElementById("envelopeDock");
  const letterModal = document.getElementById("letterModal");
  const letterBackdrop = document.getElementById("letterBackdrop");
  const btnCloseLetter = document.getElementById("btnCloseLetter");
  const noteTitleEl = document.getElementById("noteTitle");
  const noteBodyEl = document.getElementById("noteBody");
  const noteSignOffEl = document.getElementById("noteSignOff");
  const bgMusicEl = document.getElementById("bgMusic");

  const timers = new Set();

  // Trạng thái: "building" | "ready" (đóng thư) | "open" (mở thư giữa màn hình)
  const appState = {
    mode: "building",
    typingStatus: "idle", // "idle" | "typing" | "paused" | "done"
    titleDone: false,
    lineIdx: 0,
    charIdx: 0,
    signOffCharIdx: 0,
    lineEls: []
  };

  function addTimer(id) {
    timers.add(id);
    return id;
  }

  function clearAllTimers() {
    for (const id of timers) {
      clearTimeout(id);
    }
    timers.clear();
  }

  function setMode(nextMode) {
    appState.mode = nextMode;
    stageEl.setAttribute("data-state", nextMode);

    const isOpen = nextMode === "open";
    envelopeDock.setAttribute("aria-expanded", String(isOpen));
    letterModal.setAttribute("aria-hidden", String(!isOpen));
  }

  // ==========================================================================
  // TYPEWRITER TỪNG DÒNG (chỉ chạy khi thư mở, giữ tiến trình khi đóng/mở lại)
  // ==========================================================================
  function removeCursors() {
    const cursors = letterModal.querySelectorAll(".cursor");
    cursors.forEach((c) => c.remove());
  }

  function resetLetterDOM() {
    clearAllTimers();
    removeCursors();
    noteTitleEl.textContent = "";
    noteBodyEl.innerHTML = "";
    noteSignOffEl.textContent = "";

    appState.typingStatus = "idle";
    appState.titleDone = false;
    appState.lineIdx = 0;
    appState.charIdx = 0;
    appState.signOffCharIdx = 0;
    appState.lineEls = [];
  }

  function renderLetterImmediately() {
    clearAllTimers();
    removeCursors();

    noteTitleEl.textContent = LETTER_CONFIG.title || "merry christmas 🎄";
    noteBodyEl.innerHTML = "";
    appState.lineEls = [];

    const lines = Array.isArray(LETTER_CONFIG.bodyLines) ? LETTER_CONFIG.bodyLines : [];
    for (const line of lines) {
      const div = document.createElement("div");
      div.className = "note-line";
      div.textContent = line;
      noteBodyEl.appendChild(div);
      appState.lineEls.push(div);
    }

    noteSignOffEl.textContent = LETTER_CONFIG.signOff || "";
    appState.titleDone = true;
    appState.lineIdx = lines.length;
    appState.typingStatus = "done";
  }

  function stepTypewriter() {
    if (appState.mode !== "open" || appState.typingStatus !== "typing") {
      return;
    }

    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) {
      renderLetterImmediately();
      return;
    }

    removeCursors();
    const cursor = document.createElement("span");
    cursor.className = "cursor";

    // 1. Gõ tiêu đề
    if (!appState.titleDone) {
      const titleChars = Array.from(LETTER_CONFIG.title || "merry christmas 🎄");
      if (appState.charIdx < titleChars.length) {
        noteTitleEl.textContent = titleChars.slice(0, appState.charIdx + 1).join("");
        noteTitleEl.appendChild(cursor);
        appState.charIdx++;
        addTimer(setTimeout(stepTypewriter, 38));
        return;
      }
      appState.titleDone = true;
      appState.charIdx = 0;
      addTimer(setTimeout(stepTypewriter, 160));
      return;
    }

    // 2. Gõ từng dòng nội dung
    const lines = Array.isArray(LETTER_CONFIG.bodyLines) ? LETTER_CONFIG.bodyLines : [];
    if (appState.lineIdx < lines.length) {
      if (!appState.lineEls[appState.lineIdx]) {
        const lineDiv = document.createElement("div");
        lineDiv.className = "note-line";
        noteBodyEl.appendChild(lineDiv);
        appState.lineEls[appState.lineIdx] = lineDiv;
      }

      const targetEl = appState.lineEls[appState.lineIdx];
      const lineChars = Array.from(lines[appState.lineIdx] || "");

      if (appState.charIdx < lineChars.length) {
        targetEl.textContent = lineChars.slice(0, appState.charIdx + 1).join("");
        targetEl.appendChild(cursor);
        appState.charIdx++;
        addTimer(setTimeout(stepTypewriter, 26));
        return;
      }

      appState.lineIdx++;
      appState.charIdx = 0;
      addTimer(setTimeout(stepTypewriter, 150));
      return;
    }

    // 3. Gõ dòng ký tên
    const signChars = Array.from(LETTER_CONFIG.signOff || "");
    if (appState.signOffCharIdx < signChars.length) {
      noteSignOffEl.textContent = signChars.slice(0, appState.signOffCharIdx + 1).join("");
      noteSignOffEl.appendChild(cursor);
      appState.signOffCharIdx++;
      addTimer(setTimeout(stepTypewriter, 34));
      return;
    }

    appState.typingStatus = "done";
  }

  function startOrResumeTypewriter() {
    if (appState.typingStatus === "done") return;
    appState.typingStatus = "typing";
    addTimer(setTimeout(stepTypewriter, 160));
  }

  function pauseTypewriter() {
    if (appState.typingStatus === "typing") {
      clearAllTimers();
      removeCursors();
      appState.typingStatus = "paused";
    }
  }

  // ==========================================================================
  // MỞ / ĐÓNG THƯ & REPLAY / HIỆN NGAY
  // ==========================================================================
  function openLetter() {
    bellAudio.ensureStarted();
    if (appState.mode === "building") {
      window.NoelScene.jumpToReady();
    }
    setMode("open");
    startOrResumeTypewriter();
  }

  function closeLetter() {
    if (appState.mode !== "open") return;
    pauseTypewriter();
    setMode("ready");
  }

  envelopeDock.addEventListener("click", openLetter);
  btnCloseLetter.addEventListener("click", closeLetter);
  letterBackdrop.addEventListener("click", closeLetter);

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && appState.mode === "open") {
      closeLetter();
    }
  });

  // ==========================================================================
  // NHẠC NỀN MP3 ("Jingle and Giggle")
  // Tự phát khi mở web; nếu trình duyệt chặn autoplay thì phát nhẹ khi mở thư
  // ==========================================================================
  const bellAudio = {
    started: false,

    ensureStarted() {
      if (!bgMusicEl || this.started) return;
      bgMusicEl.volume = 0.45;
      const playPromise = bgMusicEl.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise.then(() => {
          this.started = true;
        }).catch(() => {
          // Trình duyệt chặn autoplay trước khi có tương tác; sẽ phát khi mở thư
        });
      } else {
        this.started = true;
      }
    },

    tryAutoPlay() {
      this.ensureStarted();
      const unlockOnce = () => {
        this.ensureStarted();
        document.removeEventListener("pointerdown", unlockOnce);
        document.removeEventListener("keydown", unlockOnce);
      };
      document.addEventListener("pointerdown", unlockOnce, { once: true });
      document.addEventListener("keydown", unlockOnce, { once: true });
    }
  };

  bellAudio.tryAutoPlay();

  // ==========================================================================
  // KHỞI TẠO CẢNH NỀN
  // ==========================================================================
  window.NoelScene.init({
    canvas: canvasEl,
    onProgress(elapsed) {
      if (appState.mode !== "building") return;
      if (elapsed < 1800) badgeEl.textContent = "Đang dựng căn phòng ấm áp...";
      else if (elapsed < 3400) badgeEl.textContent = "Nhóm lửa lò sưởi...";
      else if (elapsed < 5000) badgeEl.textContent = "Trang trí cây thông & vòng nguyệt quế...";
      else badgeEl.textContent = "Sắp xong rồi...";
    },
    onTimelineComplete() {
      if (appState.mode === "building") {
        setMode("ready");
      }
    }
  });

  window.NoelScene.start();
})();
