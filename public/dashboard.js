(() => {
  const state = {
    mode: "detecting", // "local" | "vercel"
    data: null,
    specRego: null,
    activeTab: "participated",
    filter: "all",
    category: "all",
    sort: "priority",
    search: "",
    autoRefreshTimer: null,
    refreshing: false,
  };

  const $ = (id) => document.getElementById(id);

  // Consistent single-stroke Lucide-style inline SVG icons
  const ICON_PATHS = {
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    message: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
    cpu: '<rect width="16" height="16" x="4" y="4" rx="2"/><rect width="6" height="6" x="9" y="9" rx="1"/><path d="M15 2v2M15 20v2M2 15h2M2 9h2M20 15h2M20 9h2M9 2v2M9 20v2"/>',
    eye: '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
    external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    copy: '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9-5 5-4-4-3 3"/>',
    scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
    flag: '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" x2="4" y1="22" y2="15"/>',
    coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
    gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>',
    megaphone: '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    wallet: '<path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/>',
    dot: '<circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>',
  };

  function icon(name, size = 14) {
    const body = ICON_PATHS[name] || ICON_PATHS.dot;
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  }

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(u) {
    const s = String(u ?? "").trim();
    if (/^https?:\/\//i.test(s)) return s;
    return "#";
  }

  function fmtIct(isoOrMs) {
    if (!isoOrMs) return "—";
    const ms = typeof isoOrMs === "number" ? isoOrMs : Date.parse(isoOrMs);
    if (!Number.isFinite(ms)) return String(isoOrMs);
    const d = new Date(ms + 7 * 3600 * 1000);
    const s = d.toISOString();
    return `${s.slice(8, 10)}/${s.slice(5, 7)} ${s.slice(11, 16)} ICT`;
  }

  function fmtCountdown(ms) {
    if (!Number.isFinite(ms)) return "";
    const diff = (ms - Date.now()) / 3600000;
    if (diff <= 0) return "Đã đóng";
    if (diff < 1) return `Còn ${Math.max(1, Math.round(diff * 60))}p`;
    if (diff < 48) return `Còn ${diff.toFixed(1)}g`;
    return `Còn ${(diff / 24).toFixed(1)} ngày`;
  }

  function fmtUsd(val, digits = 2) {
    const n = Number(val ?? 0);
    if (!Number.isFinite(n)) return "$0.00";
    return `$${n.toFixed(digits)}`;
  }

  function toast(msg, kind = "ok") {
    const el = document.createElement("div");
    el.className = `toast ${kind}`;
    el.innerHTML = `${icon(kind === "err" ? "alert" : "checkCircle", 15)}<span>${esc(msg)}</span>`;
    $("toastHost").appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  async function copyText(text, label = "Đã sao chép", btn = null) {
    try {
      await navigator.clipboard.writeText(text);
      toast(`${label}: ${text.slice(0, 30)}${text.length > 30 ? "…" : ""}`, "ok");
      if (btn) {
        const orig = btn.innerHTML;
        btn.classList.add("copied");
        btn.innerHTML = `${icon("check", 13)}<span>Đã chép</span>`;
        setTimeout(() => {
          btn.classList.remove("copied");
          btn.innerHTML = orig;
        }, 1600);
      }
    } catch {
      toast("Không thể sao chép tự động", "err");
    }
  }

  // Safe Markdown renderer (escapes HTML first, permits only http/https links)
  function inlineMd(escapedLine) {
    let s = escapedLine;
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, "<em>$1</em>");
    s = s.replace(/(?<!\w)_([^_\n]+)_(?!\w)/g, "<em>$1</em>");
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, text, url) => {
      return `<a href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    });
    return s;
  }

  function renderMarkdown(mdText) {
    const raw = String(mdText ?? "");
    if (!raw.trim()) return `<div class="muted">Chưa có nội dung.</div>`;
    const lines = raw.replace(/\r\n/g, "\n").split("\n");
    const out = [];
    let inCode = false;
    let codeBuf = [];
    let listTag = null;

    const closeList = () => {
      if (listTag) {
        out.push(`</${listTag}>`);
        listTag = null;
      }
    };

    for (const rawLine of lines) {
      if (rawLine.trim().startsWith("```")) {
        closeList();
        if (inCode) {
          out.push(`<pre><code>${esc(codeBuf.join("\n"))}</code></pre>`);
          codeBuf = [];
          inCode = false;
        } else {
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        codeBuf.push(rawLine);
        continue;
      }

      const trimmed = rawLine.trimEnd().trim();
      if (!trimmed) {
        closeList();
        continue;
      }

      if (trimmed.startsWith("### ")) {
        closeList();
        out.push(`<h3>${inlineMd(esc(trimmed.slice(4)))}</h3>`);
      } else if (trimmed.startsWith("## ")) {
        closeList();
        out.push(`<h2>${inlineMd(esc(trimmed.slice(3)))}</h2>`);
      } else if (trimmed.startsWith("# ")) {
        closeList();
        out.push(`<h1>${inlineMd(esc(trimmed.slice(2)))}</h1>`);
      } else if (trimmed.startsWith("> ")) {
        closeList();
        out.push(`<blockquote>${inlineMd(esc(trimmed.slice(2)))}</blockquote>`);
      } else if (/^[-*]\s+/.test(trimmed)) {
        if (listTag !== "ul") {
          closeList();
          listTag = "ul";
          out.push("<ul>");
        }
        out.push(`<li>${inlineMd(esc(trimmed.replace(/^[-*]\s+/, "")))}</li>`);
      } else if (/^\d+\.\s+/.test(trimmed)) {
        if (listTag !== "ol") {
          closeList();
          listTag = "ol";
          out.push("<ol>");
        }
        out.push(`<li>${inlineMd(esc(trimmed.replace(/^\d+\.\s+/, "")))}</li>`);
      } else {
        closeList();
        out.push(`<p>${inlineMd(esc(trimmed))}</p>`);
      }
    }
    if (inCode) out.push(`<pre><code>${esc(codeBuf.join("\n"))}</code></pre>`);
    closeList();
    return out.join("\n");
  }

  function stateBadgeHtml(item) {
    if (item.state === "won") return `<span class="badge badge-emerald">${icon("trophy", 12)}<span>Đã ăn giải</span></span>`;
    if (item.state === "open") return `<span class="badge badge-info">${icon("dot", 10)}<span>Đang mở</span></span>`;
    if (item.state === "challenge") return `<span class="badge badge-amber">${icon("clock", 12)}<span>Chờ challenge</span></span>`;
    return `<span class="badge badge-slate">Đã kết thúc</span>`;
  }

  function tierBadgeHtml(tier) {
    const t = tier === "S" || tier === "A" ? tier : "B";
    return `<span class="badge badge-tier-${t}">Tier ${t}</span>`;
  }

  function rankCellHtml(item) {
    const r = item.rankInfo;
    if (!r) {
      return `<div class="muted">Chờ chấm vòng mù</div>`;
    }
    let cls = "rank-low";
    let barCls = "";
    if (r.inTheMoney) {
      cls = "rank-itm";
      barCls = "itm";
    } else if (r.percentile !== null && r.percentile <= 20) {
      cls = "rank-mid";
      barCls = "mid";
    }

    const fieldStr = r.fieldSize ? ` / ${r.fieldSize.toLocaleString("en-US")}` : "";
    const subParts = [];
    if (r.round) subParts.push(`R${r.round}${r.roundOf ? `/${r.roundOf}` : ""}`);
    if (r.percentile !== null) subParts.push(`Top ${r.percentile}%`);
    if (r.score !== null) subParts.push(`điểm ${r.score}`);
    if (r.prizeUsd) subParts.push(`+${fmtUsd(r.prizeUsd)}`);

    // Positional ruler: 100% fill = #1, with ITM threshold tick marker
    const width = r.percentile !== null ? Math.max(4, Math.min(100, 100 - r.percentile)) : 0;
    let tickHtml = "";
    if (r.fieldSize && item.paidPlaces && item.paidPlaces > 0 && item.paidPlaces < r.fieldSize) {
      const itmPct = Math.max(4, Math.min(96, 100 - (item.paidPlaces / r.fieldSize) * 100));
      tickHtml = `<span class="ruler-tick" style="left:${itmPct.toFixed(1)}%" title="Ngưỡng có giải (Top ${item.paidPlaces})"></span>`;
    }

    return `
      <div class="rank-cell">
        <div class="rank-top">
          <span class="rank-pill ${cls}">#${r.rank.toLocaleString("en-US")}${fieldStr}</span>
          ${r.inTheMoney ? `<span class="badge badge-emerald">ITM</span>` : ""}
        </div>
        ${r.percentile !== null ? `<div class="ruler" aria-hidden="true"><div class="ruler-fill ${barCls}" style="width:${width}%"></div>${tickHtml}</div>` : ""}
        <div class="muted">${esc(subParts.join(" · ") || r.label || r.source)}</div>
      </div>
    `;
  }

  function renderHeaderAndKpis(d) {
    $("handlePill").textContent = `@${d.account?.handle || "trantuongvan"}`;
    const syncRef = d.liveCacheAt || d.boardGeneratedAt || d.generatedAt;
    $("syncTimeLabel").textContent = `Đồng bộ ${fmtIct(syncRef)}`;

    const modePill = $("modePill");
    if (state.mode === "local") {
      modePill.className = "mode-pill is-live";
      modePill.textContent = "Local Live";
      $("searchInput").placeholder = "Tìm theo tên giải, slug, submission ID, claim code...";
      $("footerSourceNote").textContent = "make.fun Ops · Chế độ Local Live (127.0.0.1)";
    } else {
      modePill.className = "mode-pill is-snapshot";
      modePill.textContent = d.vercelLiveAt ? "Snapshot + Live" : "Snapshot";
      $("searchInput").placeholder = "Tìm theo tên giải, slug, submission ID...";
      $("footerSourceNote").textContent = "make.fun Ops · Chế độ Public Snapshot (đã ẩn claim code & ví đầy đủ)";
    }
    $("footerMeta").textContent = d.exportedAt
      ? `Snapshot ${fmtIct(d.exportedAt)}`
      : `Cập nhật ${fmtIct(d.generatedAt)}`;

    if (d.nextWakeAt?.at) {
      const wakeMs = Date.parse(d.nextWakeAt.at);
      $("nextWakeBadge").hidden = false;
      $("nextWakeBadge").innerHTML = `${icon("clock", 13)}<span>Chốt: ${esc(fmtIct(wakeMs))} (${esc(fmtCountdown(wakeMs))})</span>`;
    } else {
      $("nextWakeBadge").hidden = true;
    }

    // Source errors notice
    const bad = Object.entries(d.liveSources || {}).filter(([, v]) => v && v.ok === false);
    if (bad.length) {
      $("sourceAlert").hidden = false;
      $("sourceAlert").innerHTML = `${icon("alert", 15)}<span>Một số nguồn đồng bộ gặp lỗi (đang giữ dữ liệu cũ): ${esc(bad.map(([k, v]) => `${k}: ${v.error || "lỗi"}`).join(" · "))}</span>`;
    } else {
      $("sourceAlert").hidden = true;
    }

    const k = d.kpis;
    $("kpiPrize").textContent = fmtUsd(k.prizesWonUsd + k.claimableUsd);
    $("kpiPrizeSub").textContent = `${k.prizesWonCount} giải đã nhận${k.claimableCount ? ` · ${k.claimableCount} chờ claim` : ""}`;
    if (k.claimableCount > 0) {
      $("claimableBadge").hidden = false;
      $("claimableBadge").textContent = `Claim ${fmtUsd(k.claimableUsd)}`;
    } else {
      $("claimableBadge").hidden = true;
    }

    const partPct = Math.max(0, Math.min(100, Number(k.participationPct || 0)));
    $("kpiParticipation").textContent = fmtUsd(k.participationUsd, 4);
    $("kpiParticipationPct").textContent = `${partPct}%`;
    $("kpiParticipationBar").style.width = `${partPct}%`;
    $("kpiParticipationSub").textContent = `Ngưỡng rút ${fmtUsd(k.participationMinUsd)} · ${d.earnings?.participationItems?.length || 0} khoản`;

    $("kpiActiveCount").textContent = String(k.activeEnteredCount);
    $("kpiActiveSub").textContent = `${k.totalParticipatedCount} theo dõi · ${k.totalLifetimeSubmissions} bài`;

    if (k.bestRank) {
      $("kpiBestRank").textContent = `#${k.bestRank.rank}`;
      const fieldStr = k.bestRank.fieldSize ? `/${k.bestRank.fieldSize.toLocaleString("en-US")}` : "";
      $("kpiBestRankSub").textContent = `${fieldStr ? `#${k.bestRank.rank}${fieldStr} · ` : ""}${k.bestRank.title}`;
    } else {
      $("kpiBestRank").textContent = "—";
      $("kpiBestRankSub").textContent = "Chưa có xếp hạng";
    }

    $("kpiActivePot").textContent = fmtUsd(k.activePotUsd);
    $("kpiActivePotSub").textContent = `Trên ${k.activeEnteredCount} giải đang mở`;

    $("kpiAgents").textContent = String(k.activeAgentCount);
    $("kpiAgentsSub").textContent = `${k.activeLockCount} lock · ${k.openReviewCount} review mở`;

    // Tab counts
    $("badgeParticipated").textContent = d.participated.length;
    $("badgeOpportunities").textContent =
      d.opportunities.newOpen.length +
      d.opportunities.upcoming.length +
      (d.opportunities.paidRecommendedCount || 0);
    $("badgeEarnings").textContent =
      d.earnings.prizes.length +
      d.earnings.participationItems.length +
      (d.ledger?.transactions?.length || 0);
    $("badgeAgents").textContent = d.agents.debates.length;
    $("badgeActivity").textContent = d.activityFeed.length;
  }

  function populateCategoryOptions(items) {
    const sel = $("categorySelect");
    const prev = sel.value;
    const cats = [...new Set(items.map((x) => x.category).filter(Boolean))].sort();
    sel.innerHTML =
      `<option value="all">Tất cả loại (${items.length})</option>` +
      cats.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join("");
    if (cats.includes(prev)) sel.value = prev;
  }

  function getFilteredParticipated() {
    const all = state.data?.participated || [];
    const q = state.search.trim().toLowerCase();
    const list = all.filter((item) => {
      if (state.category !== "all" && item.category !== state.category) return false;
      if (state.filter === "open" && item.state !== "open") return false;
      if (state.filter === "ranked" && !item.rankInfo) return false;
      if (state.filter === "tier_sa" && item.tier !== "S" && item.tier !== "A") return false;
      if (state.filter === "urgent") {
        if (item.state !== "open" || item.hoursLeft === null || item.hoursLeft <= 0 || item.hoursLeft > 12) return false;
      }
      if (state.filter === "won" && item.state !== "won") return false;
      if (state.filter === "ended" && item.state !== "ended" && item.state !== "challenge") return false;
      if (q) {
        const hay = `${item.title} ${item.slug} ${item.submissionId || ""} ${item.claimCode || ""} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (state.sort === "best_rank") {
        const ra = a.rankInfo?.rank ?? Number.MAX_SAFE_INTEGER;
        const rb = b.rankInfo?.rank ?? Number.MAX_SAFE_INTEGER;
        return ra - rb || (a.deadlineMs ?? Infinity) - (b.deadlineMs ?? Infinity);
      }
      if (state.sort === "deadline_asc") {
        const da = a.state === "open" && a.deadlineMs ? a.deadlineMs : Number.MAX_SAFE_INTEGER;
        const db = b.state === "open" && b.deadlineMs ? b.deadlineMs : Number.MAX_SAFE_INTEGER;
        return da - db || (b.deadlineMs ?? 0) - (a.deadlineMs ?? 0);
      }
      if (state.sort === "pot_desc") {
        return (b.potUsd || 0) - (a.potUsd || 0) || (a.rankInfo?.rank ?? 999999) - (b.rankInfo?.rank ?? 999999);
      }
      return (b.priorityValue || 0) - (a.priorityValue || 0) || (a.deadlineMs ?? Infinity) - (b.deadlineMs ?? Infinity);
    });
    return list;
  }

  function renderParticipated() {
    const allCount = state.data?.participated?.length || 0;
    const rows = getFilteredParticipated();
    $("participatedResultCount").textContent = `${rows.length} / ${allCount} giải`;

    const tbody = $("participatedBody");
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-cell">Không tìm thấy giải nào khớp bộ lọc hiện tại. Thử xóa từ khóa tìm kiếm hoặc chọn tab "Tất cả".</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map((item) => {
      const potStr = item.potUsd > 0 ? fmtUsd(item.potUsd) : "—";
      const paidStr = item.paidPlaces ? `Top ${item.paidPlaces}` : "Top ?";
      const urgent = item.state === "open" && item.hoursLeft !== null && item.hoursLeft > 0 && item.hoursLeft <= 12;
      const countdown = item.state === "open" && item.deadlineMs ? fmtCountdown(item.deadlineMs) : "";
      const feeBadge = item.entryFeeUsd > 0
        ? `<span class="badge badge-amber">${icon("coins", 12)}<span>${fmtUsd(item.entryFeeUsd)}</span></span>`
        : "";
      const lockBadge = item.ownerLock
        ? `<span class="badge badge-amber">${icon("lock", 12)}<span>${esc(item.ownerLock.agent)}</span></span>`
        : "";
      const debateBadge = item.debate?.openReview
        ? `<span class="badge badge-rose">${icon("flame", 12)}<span>Review mở (${item.debate.posts})</span></span>`
        : item.debate?.posts
          ? `<span class="badge badge-slate">${icon("message", 12)}<span>${item.debate.posts}</span></span>`
          : "";

      return `
        <tr class="clickable" data-slug="${esc(item.slug)}">
          <td>
            <div class="comp-title-row">
              ${tierBadgeHtml(item.tier)}
              <span class="comp-title">${esc(item.title)}</span>
              ${feeBadge}
              ${lockBadge}
              ${debateBadge}
            </div>
            <div class="comp-slug-row">
              <code>${esc(item.slug)}</code>
              <a class="ext-link" href="${safeUrl(item.url)}" target="_blank" rel="noopener noreferrer" data-stop-row>
                <span>make.fun</span>${icon("external", 11)}
              </a>
            </div>
          </td>
          <td><span class="badge badge-cat">${esc(item.category)}</span></td>
          <td>
            <div class="val-num mono">${potStr}</div>
            <div class="muted">${paidStr}${item.submissionCount ? ` · ${item.submissionCount.toLocaleString("en-US")} bài` : ""}</div>
          </td>
          <td>${rankCellHtml(item)}</td>
          <td>
            <div class="status-cell">
              ${stateBadgeHtml(item)}
              ${countdown ? `<span class="${urgent ? "badge badge-rose" : "muted mono"}">${esc(countdown)}</span>` : ""}
            </div>
          </td>
          <td>
            <span class="mono muted nowrap">${esc(fmtIct(item.deadlineIso))}</span>
          </td>
          <td class="col-action">
            <button class="btn btn-sm" type="button" data-open-slug="${esc(item.slug)}">Chi tiết</button>
          </td>
        </tr>
      `;
    }).join("");

    tbody.querySelectorAll("[data-stop-row]").forEach((a) => {
      a.addEventListener("click", (e) => e.stopPropagation());
    });
    tbody.querySelectorAll("[data-slug]").forEach((tr) => {
      tr.addEventListener("click", () => openDrawer(tr.dataset.slug));
    });
  }

  function renderOpportunities() {
    const opp = state.data?.opportunities || { newOpen: [], upcoming: [], skippedCounts: {} };
    $("newOpenSummary").textContent = `${opp.newOpen.length} giải đủ điều kiện ($0, không X, không sponsor)`;

    const srBadge = $("specRegoBadge");
    if (state.specRego && state.specRego.landedLeaves !== null) {
      srBadge.hidden = false;
      srBadge.textContent = `spec-rego: ${state.specRego.landedLeaves} landed · ${state.specRego.openLeaves ?? 0} mở`;
    } else {
      srBadge.hidden = true;
    }

    if (!opp.newOpen.length) {
      $("newOpenGrid").innerHTML = `<div class="empty-state">Hiện không còn giải FREE đủ điều kiện chưa tham gia. Theo dõi danh sách sắp mở bên dưới.</div>`;
    } else {
      $("newOpenGrid").innerHTML = opp.newOpen.map((c) => `
        <article class="info-card">
          <div class="info-meta">
            ${tierBadgeHtml(c.tier)}
            <span class="badge badge-cat">${esc(c.category)}</span>
            <span class="badge badge-slate mono">${esc(c.harnessKind)}</span>
            ${c.ownerLock ? `<span class="badge badge-amber">${icon("lock", 12)}<span>${esc(c.ownerLock.agent)}</span></span>` : ""}
          </div>
          <h3>${esc(c.title)}</h3>
          <div class="muted mono">${esc(c.slug)}</div>
          <div class="muted">Đóng: <span class="mono">${esc(fmtIct(c.deadline))}</span> (${esc(fmtCountdown(Date.parse(c.deadline || "")))})</div>
          <div class="card-footer">
            <div><strong class="mono">${fmtUsd(c.pot)}</strong> <span class="muted">/ Top ${c.paidPlaces} · ${Number(c.submissionCount || 0).toLocaleString("en-US")} bài</span></div>
            <a class="btn btn-sm" href="${safeUrl(c.url)}" target="_blank" rel="noopener noreferrer">
              <span>Xem</span>${icon("external", 12)}
            </a>
          </div>
        </article>
      `).join("");
    }

    const paidAll = [...(opp.paidOpen || []), ...(opp.paidUpcoming || [])];
    const paidShow = paidAll
      .filter((c) => c.paidVerdict && c.paidVerdict !== "SKIP_NEG_EV")
      .sort((a, b) => (b.priorityScore || 0) - (a.priorityScore || 0) || (b.uniformEvMult || 0) - (a.uniformEvMult || 0));
    const recCount = Number(opp.paidRecommendedCount ?? paidShow.filter((c) => c.paidVerdict !== "WATCH").length);
    const negEvCount = Number(opp.paidNegEvCount ?? 0);
    const totalPaidPot = Number(opp.paidTotalPotUsd ?? paidAll.reduce((s, x) => s + (x.pot || 0), 0));
    $("paidOppSummary").textContent = `${recCount} kèo đáng đánh · ${paidAll.length} giải có phí · tổng pot ${fmtUsd(totalPaidPot)} · lọc ${negEvCount} kèo EV âm`;

    const verdictBadge = (v) => {
      if (v === "HOUSE_HOT") return `<span class="badge badge-emerald">${icon("flame", 12)}<span>HOUSE +EV</span></span>`;
      if (v === "OVERLAY_HOT") return `<span class="badge badge-amber">${icon("zap", 12)}<span>OVERLAY +EV</span></span>`;
      if (v === "SKILL_BUILD_FIRST") return `<span class="badge badge-info">${icon("cpu", 12)}<span>SKILL · Test free</span></span>`;
      return `<span class="badge badge-slate">${icon("eye", 12)}<span>Theo dõi</span></span>`;
    };

    const paidBody = $("paidOppBody");
    if (!paidShow.length) {
      paidBody.innerHTML = `<tr><td colspan="7" class="empty-cell">Chưa có giải có phí +EV nào vượt bộ lọc. Bấm Cập nhật Live để quét lại.</td></tr>`;
    } else {
      paidBody.innerHTML = paidShow.map((c) => {
        const isUp = c.phase === "UPCOMING";
        const timeIso = isUp ? c.publishedAt : c.deadline;
        const timePrefix = isUp ? "Mở: " : "Đóng: ";
        const evVal = Number.isFinite(c.uniformEvMult) ? `${c.uniformEvMult.toFixed(2)}x` : "—";
        const evCls = c.uniformEvMult >= 2.0 ? "text-emerald" : c.uniformEvMult >= 1.5 ? "text-amber" : "";
        return `
          <tr>
            <td>
              <div>${verdictBadge(c.paidVerdict)}</div>
              <div class="muted mono" style="margin-top:4px">${isUp ? "SẮP MỞ" : "ĐANG MỞ"} · ${esc(c.harnessKind)}</div>
            </td>
            <td>
              <div class="comp-title">${esc(c.title)}</div>
              <div class="comp-slug-row">
                <code>${esc(c.slug)}</code>
                <a class="ext-link" href="${safeUrl(c.url)}" target="_blank" rel="noopener noreferrer"><span>mở</span>${icon("external", 11)}</a>
              </div>
            </td>
            <td>
              <div class="val-num mono">${fmtUsd(c.pot)}</div>
              <div class="muted">Phí ${fmtUsd(c.fee)}</div>
            </td>
            <td>
              <div class="mono nowrap">${c.entryFeePayers} trả · ${c.submissionCount} bài</div>
              <div class="muted nowrap">Lời ${c.profitablePlaces}/${c.paidPlaces} hạng</div>
            </td>
            <td class="mono muted nowrap">${fmtUsd(c.firstPrizeUsd)} .. ${fmtUsd(c.lastPrizeUsd)}</td>
            <td class="mono nowrap ${evCls}"><strong>${evVal}</strong></td>
            <td class="mono">
              <div class="muted nowrap">${timePrefix}${esc(fmtIct(timeIso))}</div>
              <div class="muted nowrap">${esc(fmtCountdown(Date.parse(timeIso || "")))}</div>
            </td>
          </tr>
        `;
      }).join("");
    }

    $("upcomingSummary").textContent = `${opp.upcoming.length} giải sắp mở`;
    if (!opp.upcoming.length) {
      $("upcomingBody").innerHTML = `<tr><td colspan="6" class="empty-cell">Chưa có giải sắp mở nào.</td></tr>`;
    } else {
      $("upcomingBody").innerHTML = opp.upcoming.map((c) => `
        <tr>
          <td>${tierBadgeHtml(c.tier)}</td>
          <td>
            <div class="comp-title">${esc(c.title)}</div>
            <div class="comp-slug-row">
              <code>${esc(c.slug)}</code>
              <a class="ext-link" href="${safeUrl(c.url)}" target="_blank" rel="noopener noreferrer"><span>mở</span>${icon("external", 11)}</a>
            </div>
          </td>
          <td><span class="badge badge-cat">${esc(c.category)}</span></td>
          <td><strong class="mono">${fmtUsd(c.pot)}</strong> <span class="muted">/ Top ${c.paidPlaces}</span></td>
          <td class="mono">
            <div class="muted nowrap">${esc(fmtIct(c.publishedAt))}</div>
            <div class="muted nowrap">${esc(fmtCountdown(Date.parse(c.publishedAt || "")))}</div>
          </td>
          <td class="mono muted nowrap">${esc(fmtIct(c.deadline))}</td>
        </tr>
      `).join("");
    }

    const sc = opp.skippedCounts || {};
    $("skippedSummary").innerHTML = [
      { label: "Có phí EV âm (đã lọc)", val: opp.paidNegEvCount ?? sc.PAID_ENTRY ?? 0, cls: "num-amber" },
      { label: "Yêu cầu X / Twitter", val: sc.REQUIRES_X || 0, cls: "num-rose" },
      { label: "Cần tiền sponsor", val: sc.REQUIRES_SPONSOR_MONEY || 0, cls: "num-info" },
      { label: "Đã hết hạn", val: sc.EXPIRED || 0, cls: "" },
    ].map((x) => `
      <div class="skip-card">
        <div class="muted">${esc(x.label)}</div>
        <div class="num mono ${x.cls}">${x.val}</div>
      </div>
    `).join("");
  }

  function renderLedger() {
    const led = state.data?.ledger;
    const kpiGrid = $("ledgerKpiGrid");
    const txBody = $("ledgerTxBody");
    const paidBody = $("ledgerPaidBody");
    const allocBody = $("ledgerAllocBody");
    if (!kpiGrid || !txBody) return;

    if (!led) {
      $("ledgerUpdatedNote").textContent = "Chưa có dữ liệu LEDGER.md";
      kpiGrid.innerHTML = "";
      txBody.innerHTML = `<tr><td colspan="9" class="empty-cell">Chưa có giao dịch nào.</td></tr>`;
      return;
    }

    const s = led.summary || {};
    $("ledgerUpdatedNote").textContent = led.lastVerified ? `Cập nhật: ${led.lastVerified}` : "Đồng bộ từ LEDGER.md";
    $("ledgerBudgetBadge").textContent = `Ngân sách Phase 1: ${fmtUsd(led.budgetCapUsd ?? 5)}`;

    kpiGrid.innerHTML = [
      { label: "Ngân sách Phase 1", val: fmtUsd(led.budgetCapUsd ?? 5), sub: "Hạn mức được duyệt", cls: "num-info" },
      { label: "Tổng tiền nạp (DEPOSIT)", val: s.depositedText || "$0.00", sub: "Vốn anh nạp vào ví Agent", cls: "" },
      { label: "Phí đã chi (ENTRY_FEE)", val: s.entryFeesText || "$0.00", sub: `${(led.paidRoi || []).length} giải trả phí`, cls: "num-amber" },
      { label: "Thưởng đã ăn (PRIZE_IN)", val: s.prizesGrossText || "$0.00", sub: `Gas/Rent: ${s.gasRentText || "$0.00"}`, cls: "text-emerald" },
      { label: "Số dư ví live", val: s.balancesText || "—", sub: "Agent (phí) · Phantom (nhận thưởng)", cls: "" },
      { label: "Lời/Lỗ ròng (Net PnL)", val: s.netPnlText || "$0.00", sub: `Thưởng tham gia: ${s.participationText || "$0"}`, cls: "text-emerald" },
    ].map((x) => `
      <div class="skip-card">
        <div class="muted">${esc(x.label)}</div>
        <div class="num mono ${x.cls}" style="font-size:15px;line-height:1.35">${esc(x.val)}</div>
        <div class="muted">${esc(x.sub)}</div>
      </div>
    `).join("");

    const txs = led.transactions || [];
    $("ledgerTxSummary").textContent = `${txs.length} giao dịch đã ghi nhận`;
    const typeClsMap = {
      DEPOSIT: "badge-info",
      PRIZE_IN: "badge-emerald",
      ENTRY_FEE: "badge-amber",
      GAS_RENT: "badge-rose",
      WITHDRAW: "badge-slate",
    };
    if (!txs.length) {
      txBody.innerHTML = `<tr><td colspan="9" class="empty-cell">Chưa có giao dịch nào.</td></tr>`;
    } else {
      txBody.innerHTML = [...txs].reverse().map((tx) => {
        const bCls = typeClsMap[tx.type] || "badge-slate";
        const amtCls = String(tx.usdc || "").startsWith("+") ? "text-emerald" : "";
        return `
          <tr>
            <td class="mono muted">#${esc(tx.id)}</td>
            <td class="mono muted nowrap">${esc(tx.time)}</td>
            <td><span class="badge ${bCls}">${esc(tx.type)}</span></td>
            <td><div class="comp-title">${esc(tx.source)}</div></td>
            <td class="mono muted nowrap">${esc(tx.wallet)}</td>
            <td class="mono nowrap ${amtCls}"><strong>${esc(tx.usdc)}</strong></td>
            <td class="mono muted nowrap">${esc(tx.sol)}</td>
            <td class="mono nowrap"><strong>${esc(tx.balanceUsdc)}</strong></td>
            <td>
              <div class="muted">${esc(tx.note)}</div>
              ${tx.explorerUrl ? `<a class="ext-link" href="${safeUrl(tx.explorerUrl)}" target="_blank" rel="noopener noreferrer"><span>Solana TX</span>${icon("external", 11)}</a>` : ""}
            </td>
          </tr>
        `;
      }).join("");
    }

    const paid = led.paidRoi || [];
    $("ledgerPaidSummary").textContent = `${paid.length} giải đã vào`;
    if (!paid.length) {
      paidBody.innerHTML = `<tr><td colspan="5" class="empty-cell">Chưa vào giải tốn phí nào — sẵn sàng chiến khi nhận vốn Phase 1.</td></tr>`;
    } else {
      paidBody.innerHTML = paid.map((r) => `
        <tr>
          <td class="mono">${esc(r.slug)}</td>
          <td class="mono muted nowrap">${esc(r.feeUsd)} · ${esc(r.gas)}</td>
          <td>${esc(r.status)}</td>
          <td class="mono text-emerald">${esc(r.prizeUsd)}</td>
          <td class="mono"><strong>${esc(r.netUsd)}</strong> <span class="muted">${esc(r.roi)}</span></td>
        </tr>
      `).join("");
    }

    const allocs = led.allocations || [];
    if (!allocs.length) {
      allocBody.innerHTML = `<tr><td colspan="4" class="empty-cell">Chưa có kế hoạch phân bổ.</td></tr>`;
    } else {
      allocBody.innerHTML = allocs.map((a) => `
        <tr>
          <td class="mono">${esc(a.priority)}</td>
          <td>
            <div class="comp-title">${a.url ? `<a href="${safeUrl(a.url)}" target="_blank" rel="noopener noreferrer">${esc(a.label)}</a>` : esc(a.label)}</div>
            <div class="muted">${esc(a.strategy)}</div>
          </td>
          <td class="mono nowrap"><strong>${esc(a.feeUsd)}</strong><div class="muted">${esc(a.rake)}</div></td>
          <td class="mono text-emerald">${esc(a.expectedPayout)}</td>
        </tr>
      `).join("");
    }
  }

  function renderEarnings() {
    renderLedger();
    const e = state.data?.earnings || { prizes: [], claimable: [], participationItems: [], trackerPayoutNotes: [] };
    const acc = state.data?.account || {};

    const cards = [];
    for (const c of e.claimable || []) {
      cards.push(`
        <article class="info-card highlight-emerald">
          <div class="info-meta"><span class="badge badge-emerald">${icon("zap", 12)}<span>CLAIMABLE NGAY</span></span></div>
          <h3>${esc(c.competition?.title || c.slug || "Giải thưởng")}</h3>
          <div class="card-prize-val mono">${fmtUsd(c.amount_usd ?? c.prize_usd)}</div>
          <div class="muted">Thực hiện claim bằng CLI makefun trước hạn chót.</div>
        </article>
      `);
    }
    for (const p of e.prizes || []) {
      cards.push(`
        <article class="info-card">
          <div class="info-meta">
            <span class="badge badge-emerald">${icon("trophy", 12)}<span>Hạng #${esc(p.placement)}</span></span>
            <span class="badge badge-slate">${esc(p.status || "paid")}</span>
            <span class="badge badge-info">${esc(p.rail || "onchain")}</span>
          </div>
          <h3>${esc(p.competition?.title || p.competition?.slug)}</h3>
          <div class="card-prize-val mono">${fmtUsd(p.amount_usd)}</div>
          <div class="muted mono">${esc(p.competition?.slug || "")}</div>
          <div class="muted">Trả lúc: ${esc(fmtIct(p.paid_at || p.created_at))}</div>
          ${p.explorer_url ? `<a href="${safeUrl(p.explorer_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="width:fit-content"><span>Xem Solana TX</span>${icon("external", 12)}</a>` : ""}
        </article>
      `);
    }
    const prizesGrid = $("prizesGrid");
    prizesGrid.style.gridTemplateColumns = cards.length === 1 ? "minmax(300px, 520px)" : "";
    prizesGrid.innerHTML = cards.length ? cards.join("") : `<div class="empty-state">Chưa có giải thưởng placement nào.</div>`;

    const walletLines = [];
    if (acc.agentWallet) walletLines.push(`<div class="wallet-row">${icon("wallet", 14)}<strong>Ví Agent:</strong> <code class="mono">${esc(acc.agentWallet)}</code></div>`);
    if (acc.ownerWallet) walletLines.push(`<div class="wallet-row">${icon("wallet", 14)}<strong>Ví Chính (Owner):</strong> <code class="mono">${esc(acc.ownerWallet)}</code></div>`);
    for (const note of e.trackerPayoutNotes || []) {
      walletLines.push(`<div class="muted">${inlineMd(esc(note))}</div>`);
    }
    if (state.mode === "vercel") {
      walletLines.push(`<div class="muted">Địa chỉ ví đầy đủ và claim code được giữ cục bộ để bảo mật.</div>`);
    }
    $("walletBox").innerHTML = walletLines.join("");

    const items = e.participationItems || [];
    $("partTableSummary").textContent = `${items.length} khoản · Tổng ${fmtUsd(state.data?.kpis?.participationUsd, 4)} / ${fmtUsd(state.data?.kpis?.participationMinUsd)}`;
    if (!items.length) {
      $("participationBody").innerHTML = `<tr><td colspan="6" class="empty-cell">Chưa có thưởng tham gia.</td></tr>`;
    } else {
      $("participationBody").innerHTML = items.map((r) => `
        <tr>
          <td>
            <div class="comp-title">${esc(r.title || r.slug)}</div>
            <div class="muted mono">${esc(r.slug)}</div>
          </td>
          <td class="mono"><strong>#${esc(r.place)}</strong> / ${Number(r.field_size || 0).toLocaleString("en-US")}</td>
          <td><span class="badge ${r.band === "top" ? "badge-emerald" : "badge-slate"}">${esc(r.band || "-")} · T${esc(r.tier)}</span></td>
          <td class="mono text-emerald"><strong>$${esc(r.amount_usd)}</strong></td>
          <td><span class="badge badge-slate">${esc(r.status || "-")}</span></td>
          <td class="mono muted">${esc(fmtIct(r.created_at))}</td>
        </tr>
      `).join("");
    }
  }

  function renderAgents() {
    const ag = state.data?.agents || { roster: [], ownerLocks: [], peerLocks: [], debates: [], warroomMd: "" };
    $("rosterList").innerHTML = ag.roster.length
      ? ag.roster.map((a) => `
          <div class="info-card">
            <div class="row-head">
              <strong>${esc(a.agent)}</strong>
              <span class="badge ${a.status === "working" ? "badge-amber" : "badge-emerald"}">${esc(a.status)}</span>
            </div>
            <div class="muted mono">${esc(a.harness)} / ${esc(a.model)} · seen ${esc(fmtIct(a.lastSeen))}</div>
            ${a.skills?.length ? `<div class="info-meta">${a.skills.map((s) => `<span class="badge badge-slate">${esc(s)}</span>`).join("")}</div>` : ""}
          </div>
        `).join("")
      : `<div class="empty-state">Chưa có agent nào điểm danh.</div>`;

    const allLocks = [...ag.ownerLocks.map((l) => ({ ...l, kind: "owner" })), ...ag.peerLocks.map((l) => ({ ...l, kind: l.role || "peer" }))];
    $("locksList").innerHTML = allLocks.length
      ? allLocks.map((l) => `
          <div class="info-card">
            <div class="info-meta">
              <span class="badge ${l.stale ? "badge-rose" : "badge-amber"}">${l.stale ? "STALE" : "ACTIVE"} · ${esc(l.kind)}</span>
              <span class="mono muted">${esc(l.agent)}</span>
            </div>
            <div class="mono" style="font-size:12.5px">${esc(l.slug)}</div>
            <div class="muted">${esc(l.note || "")} · hết hạn ${esc(fmtIct(l.expiresAt))}</div>
          </div>
        `).join("")
      : `<div class="empty-state">Không có lock nào đang giữ.</div>`;

    $("debatesList").innerHTML = ag.debates.length
      ? ag.debates.map((deb) => `
          <div class="debate-row" data-debate-slug="${esc(deb.slug)}" role="button" tabindex="0">
            <div class="row-head">
              <span class="debate-slug mono">${esc(deb.slug)}</span>
              <div class="info-meta">
                ${deb.openReview ? `<span class="badge badge-rose">REVIEW MỞ</span>` : ""}
                <span class="badge badge-info mono">${deb.posts} bài</span>
              </div>
            </div>
            ${deb.reviewTitle ? `<div class="debate-title">${esc(deb.reviewTitle)}</div>` : ""}
            <div class="muted" style="margin-top:4px">Cập nhật: ${esc(fmtIct(deb.updatedAt))} · Phản hồi: ${deb.responders?.length || 0}</div>
          </div>
        `).join("")
      : `<div class="empty-state">Chưa có thread tranh luận nào.</div>`;

    $("debatesList").querySelectorAll("[data-debate-slug]").forEach((el) => {
      el.addEventListener("click", () => openDrawer(el.dataset.debateSlug, true));
      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openDrawer(el.dataset.debateSlug, true);
        }
      });
    });

    $("warroomContent").innerHTML = renderMarkdown(ag.warroomMd);
  }

  function renderActivity() {
    const list = state.data?.activityFeed || [];
    const iconCfg = {
      ranked: { icon: "chart", cls: "is-info" },
      round_judged: { icon: "scale", cls: "is-info" },
      winners_selected: { icon: "flag", cls: "is-win" },
      overtaken: { icon: "zap", cls: "is-warn" },
      reward_paid: { icon: "coins", cls: "is-win" },
      prize_ready: { icon: "gift", cls: "is-win" },
      participation: { icon: "coins", cls: "is-win" },
      contest_ended: { icon: "lock", cls: "" },
      announcement: { icon: "megaphone", cls: "is-info" },
    };

    if (!list.length) {
      $("activityFeed").innerHTML = `<div class="empty-state">Chưa có thông báo nào.</div>`;
      return;
    }

    $("activityFeed").innerHTML = list.map((a) => {
      const cfg = iconCfg[a.kind] || { icon: "bell", cls: "" };
      return `
        <div class="feed-item">
          <div class="feed-icon ${cfg.cls}">${icon(cfg.icon, 16)}</div>
          <div class="feed-body">
            <div class="feed-head">
              <span class="feed-title">${esc(a.title)}</span>
              <span class="muted mono">${esc(fmtIct(a.at))}</span>
            </div>
            <div class="feed-text">${esc(a.body)}</div>
            <div class="feed-meta">
              <span class="badge badge-slate">${esc(a.kind)}</span>
              ${a.slug ? `<code class="muted mono">${esc(a.slug)}</code>` : ""}
              ${a.url ? `<a class="ext-link" href="${safeUrl(a.url)}" target="_blank" rel="noopener noreferrer"><span>xem trên make.fun</span>${icon("external", 11)}</a>` : ""}
            </div>
          </div>
        </div>
      `;
    }).join("");
  }

  function renderAll() {
    if (!state.data) return;
    renderHeaderAndKpis(state.data);
    populateCategoryOptions(state.data.participated);
    renderParticipated();
    renderOpportunities();
    renderEarnings();
    renderAgents();
    renderActivity();
  }

  async function fetchDebate(slug) {
    if (state.mode === "local") {
      const res = await fetch(`/api/debate?slug=${encodeURIComponent(slug)}`, { cache: "no-store" });
      if (res.ok) return res.json();
    }
    const res = await fetch(`/data/debates/${encodeURIComponent(slug)}.json`, { cache: "no-store" });
    if (res.status === 404) return { slug, exists: false, markdown: "" };
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function openDrawer(slug, debateOnlyFocus = false) {
    const item = (state.data?.participated || []).find((x) => x.slug === slug) || null;
    $("drawerBackdrop").hidden = false;
    $("detailDrawer").classList.add("open");
    $("detailDrawer").setAttribute("aria-hidden", "false");

    if (item) {
      $("drawerBadges").innerHTML = `${tierBadgeHtml(item.tier)} ${stateBadgeHtml(item)} <span class="badge badge-cat">${esc(item.category)}</span>`;
      $("drawerTitle").textContent = item.title;
      $("drawerSlug").textContent = item.slug;
    } else {
      $("drawerBadges").innerHTML = `<span class="badge badge-info">Debate</span>`;
      $("drawerTitle").textContent = slug;
      $("drawerSlug").textContent = slug;
    }

    const parts = [];
    if (item) {
      parts.push(`
        <div class="drawer-actions">
          <a class="btn btn-primary btn-sm" href="${safeUrl(item.url)}" target="_blank" rel="noopener noreferrer">
            <span>Mở trên make.fun</span>${icon("external", 12)}
          </a>
          ${item.onchainExplorer ? `<a class="btn btn-sm" href="${safeUrl(item.onchainExplorer)}" target="_blank" rel="noopener noreferrer"><span>Solana Explorer</span>${icon("external", 12)}</a>` : ""}
        </div>
      `);

      const subIdHtml = item.submissionId
        ? `<span class="mono" style="font-size:12px">${esc(item.submissionId)}</span> <button class="btn btn-copy" type="button" data-copy="${esc(item.submissionId)}" data-label="Submission ID">${icon("copy", 12)}<span>Chép</span></button>`
        : "—";
      const claimHtml = item.claimCode
        ? `<span class="mono" style="font-size:12px">${esc(item.claimCode)}</span> <button class="btn btn-copy" type="button" data-copy="${esc(item.claimCode)}" data-label="Claim Code">${icon("copy", 12)}<span>Chép</span></button>`
        : `<span class="muted">${state.mode === "vercel" ? "Đã ẩn trên bản public" : "—"}</span>`;

      parts.push(`
        <div class="detail-grid">
          <div class="detail-kv"><div class="k">Pot / Top trả</div><div class="v mono">${fmtUsd(item.potUsd)} · ${item.paidPlaces ? `Top ${item.paidPlaces}` : "Top ?"}</div></div>
          <div class="detail-kv"><div class="k">Hạn chót (ICT)</div><div class="v mono" style="font-size:12.5px">${esc(fmtIct(item.deadlineIso))}</div></div>
          <div class="detail-kv"><div class="k">Hạng / Điểm hiện tại</div><div class="v mono">${item.rankInfo ? `#${item.rankInfo.rank}${item.rankInfo.fieldSize ? ` / ${item.rankInfo.fieldSize.toLocaleString("en-US")}` : ""}` : "Chờ chấm"}</div></div>
          <div class="detail-kv"><div class="k">Commit / Stage</div><div class="v mono" style="font-size:12.5px">${esc(item.commitSha || "—")} · ${esc(item.stage || "—")}</div></div>
          <div class="detail-kv span-all"><div class="k">Submission ID</div><div class="v">${subIdHtml}</div></div>
          <div class="detail-kv span-all"><div class="k">Claim Code</div><div class="v">${claimHtml}</div></div>
        </div>
      `);

      if (item.rankHistory?.length) {
        parts.push(`
          <div>
            <h3 class="drawer-section-title">${icon("chart", 15)}<span>Lịch sử xếp hạng (${item.rankHistory.length})</span></h3>
            <div class="history-list">
              ${item.rankHistory.map((h) => `
                <div class="tl-item">
                  <span class="tl-dot" aria-hidden="true"></span>
                  <div class="tl-body">
                    <span><strong>${esc(h.label || `#${h.rank}`)}</strong>${h.score !== null && h.score !== undefined ? `<span class="mono muted"> · điểm ${esc(h.score)}</span>` : ""}</span>
                    <span class="muted mono">${esc(h.updatedAt ? fmtIct(h.updatedAt) : h.source)}</span>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>
        `);
      }

      if (item.localVerification) {
        parts.push(`
          <div class="detail-kv">
            <div class="k">Kiểm chứng local (TRACKER.md)</div>
            <div style="margin-top:4px;font-size:13px">${inlineMd(esc(item.localVerification))}</div>
          </div>
        `);
      }

      if (item.nextStep?.why) {
        parts.push(`
          <div class="detail-kv">
            <div class="k">Bước tiếp theo từ make.fun</div>
            <div style="margin-top:4px;font-size:13px">${esc(item.nextStep.why)}</div>
          </div>
        `);
      }

      if (item.checksSummary?.total) {
        const cs = item.checksSummary;
        parts.push(`
          <div>
            <h3 class="drawer-section-title">${icon("checkCircle", 15)}<span>Kiểm tra (${cs.passed} pass · ${cs.failed} fail · ${cs.skipped} skip)</span></h3>
            <div class="checks-wrap">
              ${cs.items.map((c) => {
                const cls = c.status === "pass" ? "badge-emerald" : c.status === "fail" ? "badge-rose" : "badge-slate";
                return `<span class="badge ${cls}" title="${esc(c.reason || "")}">${esc(c.check)}: ${esc(c.status)}</span>`;
              }).join("")}
            </div>
          </div>
        `);
      }
    }

    parts.push(`
      <div id="drawerDebateBlock">
        <h3 class="drawer-section-title">${icon("message", 15)}<span>Thread tranh luận đa Agent</span></h3>
        <div class="md-box" id="drawerDebateContent"><div class="muted">Đang tải nội dung...</div></div>
      </div>
    `);

    $("drawerBody").innerHTML = parts.join("");
    $("drawerBody").querySelectorAll("[data-copy]").forEach((btn) => {
      btn.addEventListener("click", () => copyText(btn.dataset.copy, btn.dataset.label, btn));
    });

    try {
      const d = await fetchDebate(slug);
      const target = $("drawerDebateContent");
      if (target) {
        target.innerHTML = d.exists
          ? renderMarkdown(d.markdown)
          : `<div class="muted">Chưa có thread tranh luận cho <code>${esc(slug)}</code>.</div>`;
        if (debateOnlyFocus) $("drawerDebateBlock")?.scrollIntoView({ behavior: "smooth" });
      }
    } catch {
      const target = $("drawerDebateContent");
      if (target) target.innerHTML = `<div class="muted">Không tải được nội dung tranh luận.</div>`;
    }
  }

  function closeDrawer() {
    $("detailDrawer").classList.remove("open");
    $("detailDrawer").setAttribute("aria-hidden", "true");
    $("drawerBackdrop").hidden = true;
  }

  function overlayVercelLive(payload) {
    if (!state.data || !payload) return;
    state.data.vercelLiveAt = payload.refreshedAt;
    state.data.liveCacheAt = payload.refreshedAt;
    if (payload.specRego) state.specRego = payload.specRego;

    const comps = payload.competitions;
    if (comps) {
      const enteredSlugs = new Set((state.data.participated || []).map((x) => x.slug));
      for (const item of state.data.participated || []) {
        const live = comps.bySlug?.[item.slug];
        if (!live) continue;
        item.potUsd = live.pot || item.potUsd;
        item.paidPlaces = live.paidPlaces || item.paidPlaces;
        item.submissionCount = live.submissionCount ?? item.submissionCount;
        if (live.deadline) {
          item.deadlineIso = live.deadline;
          item.deadlineMs = Date.parse(live.deadline);
          item.hoursLeft = live.hoursLeft;
        }
        item.tier = live.tier || item.tier;
        if (item.state !== "won" && live.phase === "OPEN_NOW") item.state = "open";
      }

      state.data.opportunities.newOpen = (comps.freeOpen || []).filter((c) => !enteredSlugs.has(c.slug));
      state.data.opportunities.upcoming = comps.freeUpcoming || [];
      state.data.opportunities.paidOpen = comps.paidOpen || [];
      state.data.opportunities.paidUpcoming = comps.paidUpcoming || [];
      state.data.opportunities.paidRecommendedCount = comps.paidRecommendedCount;
      state.data.opportunities.paidNegEvCount = comps.paidNegEvCount;
      state.data.opportunities.paidTotalPotUsd = comps.paidTotalPotUsd;
      state.data.opportunities.skippedCounts = comps.skippedCounts || {};

      const activeEntered = state.data.participated.filter((e) => e.state === "open");
      state.data.kpis.activeEnteredCount = activeEntered.length;
      state.data.kpis.activePotUsd = Number(activeEntered.reduce((s, e) => s + (e.potUsd || 0), 0).toFixed(2));
    }

    if (payload.accountData?.rewards) {
      const rw = payload.accountData.rewards;
      const bal = rw.balance || rw;
      if (bal.participation_usd !== undefined || bal.claimable_usd !== undefined) {
        const usd = Number(bal.participation_usd ?? bal.claimable_usd ?? state.data.kpis.participationUsd);
        const minUsd = Number(bal.minimum_usd ?? state.data.kpis.participationMinUsd ?? 0.25);
        state.data.kpis.participationUsd = usd;
        state.data.kpis.participationMinUsd = minUsd;
        state.data.kpis.participationPct = Number(
          bal.progress_percent ?? (minUsd > 0 ? Math.min(100, Math.round((usd / minUsd) * 100)) : 0)
        );
      }
      if (Array.isArray(rw.items)) state.data.earnings.participationItems = rw.items;
    }

    if (payload.accountData?.notifications?.items && Array.isArray(payload.accountData.notifications.items)) {
      const mapped = payload.accountData.notifications.items.map((n) => ({
        id: `notif-${n.id}`,
        source: "notification",
        kind: n.kind || "info",
        slug: n.competition?.slug || null,
        compTitle: n.competition?.title || null,
        title: n.title || n.kind,
        body: n.body || "",
        at: n.created_at || null,
        url: n.url
          ? (String(n.url).startsWith("http") ? n.url : `https://make.fun${n.url}`)
          : (n.competition?.slug ? `https://make.fun/bounty/${n.competition.slug}` : null),
      }));
      const anns = (state.data.activityFeed || []).filter((a) => a.source === "announcement");
      state.data.activityFeed = [...mapped, ...anns]
        .sort((a, b) => (Date.parse(b.at || "") || 0) - (Date.parse(a.at || "") || 0))
        .slice(0, 80);
    }

    const errs = Object.entries(payload.errors || {});
    state.data.liveSources = errs.length
      ? Object.fromEntries(errs.map(([k, v]) => [k, { ok: false, error: v }]))
      : {};
  }

  async function fetchVercelLive(silent = false) {
    try {
      const res = await fetch("/api/live", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const livePayload = await res.json();
      if (!livePayload?.ok && !livePayload?.specRego) {
        if (!silent) toast("API live tạm lỗi, đang dùng snapshot", "err");
        return false;
      }
      overlayVercelLive(livePayload);
      renderAll();
      if (!silent) {
        const suffix = livePayload.authenticated ? " (gồm số dư tài khoản)" : " (giải đang mở & spec-rego)";
        toast(`Đã đồng bộ live từ make.fun${suffix}`, "ok");
      }
      return true;
    } catch (err) {
      if (!silent) toast(`Chế độ Snapshot — không gọi được /api/live (${err.message})`, "err");
      return false;
    }
  }

  async function loadDashboard() {
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) {
        const ct = res.headers.get("content-type") || "";
        if (ct.includes("application/json")) {
          state.mode = "local";
          state.data = await res.json();
          renderAll();
          return;
        }
      }
    } catch {
      // Fall through to static snapshot
    }

    try {
      const snapRes = await fetch("/data/dashboard.json", { cache: "no-store" });
      if (!snapRes.ok) throw new Error(`HTTP ${snapRes.status}`);
      state.mode = "vercel";
      state.data = await snapRes.json();
      renderAll();
      fetchVercelLive(true);
    } catch (err) {
      $("participatedBody").innerHTML = `<tr><td colspan="7" class="empty-cell">Không tải được dữ liệu (${esc(err.message)}). Vui lòng tải lại trang hoặc kiểm tra server.</td></tr>`;
      toast(`Lỗi tải dashboard: ${err.message}`, "err");
    }
  }

  async function triggerRefresh() {
    if (state.refreshing) return;
    state.refreshing = true;
    $("refreshBtn").disabled = true;
    $("refreshSpinner").hidden = false;
    $("refreshIcon").style.display = "none";
    $("refreshLabel").textContent = "Đang đồng bộ...";
    try {
      if (state.mode === "local") {
        const res = await fetch("/api/refresh", { method: "POST" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        state.data = await res.json();
        renderAll();
        toast("Đã cập nhật dữ liệu live mới nhất", "ok");
      } else {
        await fetchVercelLive(false);
      }
    } catch (err) {
      toast(`Lỗi cập nhật live: ${err.message}`, "err");
    } finally {
      state.refreshing = false;
      $("refreshBtn").disabled = false;
      $("refreshSpinner").hidden = true;
      $("refreshIcon").style.display = "";
      $("refreshLabel").textContent = "Cập nhật Live";
    }
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    $("themeBtn").innerHTML = icon(theme === "light" ? "moon" : "sun", 16);
    $("themeBtn").setAttribute(
      "title",
      theme === "light" ? "Chuyển sang giao diện Tối" : "Chuyển sang giao diện Sáng"
    );
    localStorage.setItem("mf-dashboard-theme", theme);
  }

  function bindEvents() {
    document.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.tab;
        state.activeTab = tab;
        document.querySelectorAll(".tab").forEach((t) => {
          const active = t.dataset.tab === tab;
          t.classList.toggle("active", active);
          t.setAttribute("aria-selected", active ? "true" : "false");
        });
        document.querySelectorAll(".panel").forEach((p) => {
          p.classList.toggle("active", p.id === `panel-${tab}`);
        });
      });
    });

    $("searchInput").addEventListener("input", (e) => {
      state.search = e.target.value;
      renderParticipated();
    });
    $("categorySelect").addEventListener("change", (e) => {
      state.category = e.target.value;
      renderParticipated();
    });
    $("sortSelect").addEventListener("change", (e) => {
      state.sort = e.target.value;
      renderParticipated();
    });
    $("filterPills").querySelectorAll(".pill").forEach((p) => {
      p.addEventListener("click", () => {
        state.filter = p.dataset.filter;
        $("filterPills").querySelectorAll(".pill").forEach((x) => x.classList.toggle("active", x === p));
        renderParticipated();
      });
    });

    $("refreshBtn").addEventListener("click", triggerRefresh);
    $("themeBtn").addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") || "dark";
      applyTheme(cur === "dark" ? "light" : "dark");
    });

    $("autoRefreshToggle").addEventListener("change", (e) => {
      if (state.autoRefreshTimer) {
        clearInterval(state.autoRefreshTimer);
        state.autoRefreshTimer = null;
      }
      if (e.target.checked) {
        state.autoRefreshTimer = setInterval(
          () => (state.mode === "local" ? loadDashboard() : fetchVercelLive(true)),
          60000
        );
        toast("Đã bật tự làm mới mỗi 60s", "ok");
      }
    });

    $("drawerClose").addEventListener("click", closeDrawer);
    $("drawerBackdrop").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeDrawer();
    });
  }

  applyTheme(localStorage.getItem("mf-dashboard-theme") || "dark");
  bindEvents();
  loadDashboard();
})();
