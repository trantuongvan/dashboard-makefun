import { applyStanding, checkStandings, mergeSnapshot, updateCompetition } from "./sync.js";

(() => {
  const state = {
    lastLive: null,
    errors: [],
    mode: "detecting", // "local" | "vercel"
    data: null,
    specRego: null,
    activeTab: "participated",
    filter: "open",
    category: "all",
    sort: "priority",
    search: "",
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
    if (open(item) && item.stage === "local") return '<span class="badge badge-amber">Chưa nộp</span>';
    if (item.state === "won") return `<span class="badge badge-emerald">${icon("trophy", 12)}<span>Đạt giải</span></span>`;
    if (open(item)) return `<span class="badge badge-info">${icon("dot", 10)}<span>Đang mở</span></span>`;
    if (item.state === "challenge") return `<span class="badge badge-amber">${icon("clock", 12)}<span>Chờ challenge</span></span>`;
    return `<span class="badge badge-slate">Đã kết thúc</span>`;
  }

  function tierBadgeHtml(tier) {
    const t = tier === "S" || tier === "A" ? tier : "B";
    return `<span class="badge badge-tier-${t}">Tier ${t}</span>`;
  }

  Object.assign(ICON_PATHS, {
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    compass:'<circle cx="12" cy="12" r="10"/><path d="m16 8-2.4 5.6L8 16l2.4-5.6Z"/>',
    pulse:'<path d="M2 12h5l3-9 4 18 3-9h5"/>',
    refresh:'<path d="M20 10a8 8 0 0 0-14-4L3 9m0-6v6h6m-5 5a8 8 0 0 0 14 4l3-3m0 6v-6h-6"/>',
    arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
    medal:'<path d="m3 2 5 9m13-9-5 9M3 2h6l4 7m8-7h-6l-3 5"/><circle cx="12" cy="15" r="7"/><path d="m10 15 1.5 1.5L14 14"/>',
    search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
    filter:'<path d="M3 7h5m4 0h9M3 17h9m4 0h5"/><circle cx="10" cy="7" r="2"/><circle cx="14" cy="17" r="2"/>',
    sort:'<path d="M7 20V4L3 8m4-4 4 4m6-4v16l4-4m-4 4-4-4"/>',
    Games:'<path d="M8 6h8q4 0 5 6l1 5q-.5 5-6-1H8q-5.5 6-6 1l1-5q1-6 5-6Z"/><path d="M6 11h4M8 9v4m7-1h.1M18 10h.1"/>',
    Code:'<path d="m7 7-5 5 5 5M17 7l5 5-5 5M14 4l-4 16"/>',
    Trading:'<path d="M5 3v3m0 9v4M12 6v4m0 9v2m7-19v3m0 7v5"/><rect x="3" y="6" width="4" height="9" rx="1"/><rect x="10" y="10" width="4" height="9" rx="1"/><rect x="17" y="5" width="4" height="7" rx="1"/>',
    Growth:ICON_PATHS.megaphone, Automation:ICON_PATHS.cpu,
    right:'<path d="m9 6 6 6-6 6"/>',
  });

  const categories = { Games:"Game", Code:"Lập trình", Trading:"Giao dịch", Growth:"Sáng tạo", Automation:"Tự động hóa" };
  const number = n => n.toLocaleString("vi-VN");
  const open = x => x.state === "open" && (!x.deadlineMs || x.deadlineMs > Date.now());
  const urgent = x => open(x) && x.deadlineMs && x.deadlineMs - Date.now() <= 43200000;
  const ranked = x => x.rankInfo?.rank > 0;
  const gap = x => ranked(x) && x.paidPlaces > 0 ? Math.max(0,x.rankInfo.rank-x.paidPlaces) : Infinity;
  const filters = {
    all: () => true, open, urgent, ranked, won:x=>x.state==="won",
    ended:x=>!open(x) && x.state!=="won",
  };
  function rankSource(x) {
    const r = x.rankInfo;
    if (x.state === "won") return "Đạt giải";
    if (x.stage === "local" && !x.submissionId) return "Chưa nộp";
    if (x.checkFailed) return r ? "Bản lưu · Lỗi tải" : "Lỗi tải hạng";
    if (x.publicCheck?.status === "mismatch") return "Chưa khớp bài";
    if (x.publicCheck?.status === "hidden" && !r) return "Đang ẩn điểm";
    if (!r && x.blindRounds) return "Chấm kín";
    if (!r && x.awaitingTiming) return "Chờ đo tốc độ";
    if (!r && x.publicCheck?.status === "pending") return "Chờ xếp hạng";
    if (!r) return open(x) && x.submissionId && state.refreshing ? "Đang kiểm tra…" : "Chưa có hạng";
    if (r.round) return "Vòng "+r.round+(r.roundOf ? "/"+r.roundOf : "");
    return x.publicCheck?.status === "ranked" ? "Thử nghiệm" : "Bản lưu";
  }

  function rankLabel(x) {
    const stamp = x.rankInfo?.updatedAt || x.publicCheck?.checkedAt;
    if (!stamp || !open(x)) return rankSource(x);
    const time = fmtIct(stamp);
    return rankSource(x)+" · "+(time.slice(0,5) === fmtIct(Date.now()).slice(0,5) ? time.slice(6,11) : time.slice(0,11));
  }
  function roundLabel(item) {
    const r = item.schedule;
    if (r?.judging) return "Đang chấm vòng "+r.judging;
    if (r?.judged > (item.rankInfo?.round || 0)) return "Đã chấm vòng "+r.judged;
    return "";
  }
  function remaining(ms) {
    const minutes = Math.max(1, Math.ceil((ms-Date.now())/60000));
    if (minutes < 60) return minutes+" phút";
    const hours = Math.floor(minutes/60);
    return hours >= 48 ? Math.floor(hours/24)+" ngày "+hours%24+" giờ" : hours+" giờ"+(minutes%60 ? " "+minutes%60+"p" : "");
  }

  function renderHeaderAndKpis(d) {
    const k = d.kpis;
    const active = d.participated.filter(open);
    const soon = active.filter(urgent).sort((a,b)=>a.deadlineMs-b.deadlineMs);
    const best = active.filter(ranked).sort((a,b)=>a.rankInfo.rank-b.rankInfo.rank)[0];
    const status = d.liveSources?.status;
    const stamp = fmtIct(status ? status.at : d.liveCacheAt);
    const boardTime = d.vercelLiveAt || d.boardGeneratedAt;
    $("handlePill").textContent = "@"+(d.account?.handle || "trantuongvan");
    $("modePill").textContent = state.mode === "local" ? "Dữ liệu cục bộ" : "Bản công khai";
    $("syncTimeLabel").innerHTML = "<span>Giải đấu · "+esc(fmtIct(boardTime))+"</span><span>"+
      (state.mode === "vercel" ? "Bản lưu tài khoản" : "Tài khoản")+" · "+esc(stamp)+"</span>";
    $("footerSourceNote").textContent = "Giờ ICT · Hạng thử nghiệm lấy từ bảng công khai. Giải chấm kín dùng kết quả từng vòng đã lưu.";
    $("footerMeta").textContent = "Bản lưu "+fmtIct(d.exportedAt || d.generatedAt);
    const warnings = sourceWarnings(d);
    $("sourceAlert").hidden = !warnings;
    $("sourceAlert").textContent = warnings;
    $("kpiPrize").textContent = fmtUsd(k.prizesWonUsd);
    $("kpiPrizeSub").textContent = k.prizesWonCount+" giải"+(k.claimableCount ? " · "+fmtUsd(k.claimableUsd)+" chờ nhận" : " đã thanh toán");
    $("kpiActiveCount").innerHTML = active.length+'<small> / '+d.participated.length+'</small>';
    const preparing = active.filter(x=>x.stage==="local" && !x.submissionId).length;
    $("kpiActiveSub").textContent = "Tổng quỹ "+fmtUsd(active.reduce((s,x)=>s+Number(x.potUsd||0),0));
    $("viewActive").title = active.length+" giải đang mở · "+preparing+" chưa nộp";
    $("activeBar").style.width = 100*active.length/(d.participated.length || 1)+"%";
    $("kpiBestRank").textContent = best ? "#"+number(best.rankInfo.rank) : "—";
    $("kpiBestRankSub").textContent = best?.title || "Chưa có hạng";
    $("viewBest").title = best?.title || "Các giải đang mở";
    $("viewBest").dataset.slug = best?.slug || "";
    $("bestSource").textContent = best ? rankLabel(best) : "Trong các giải đang mở";
    $("kpiUrgent").textContent = soon.length;
    $("urgentNext").textContent = soon.length ? "Gần nhất còn "+remaining(soon[0].deadlineMs) : "Chưa có hạn gần";
    $("badgeOpportunities").textContent = d.opportunities.newOpen.length || "";
    $("agentStats").textContent = k.activeAgentCount+" agent hoạt động · "+k.activeLockCount+" giải đang xử lý · "+k.openReviewCount+" yêu cầu phản biện";
    $("rewardsStatus").textContent = "Thưởng tham gia "+fmtUsd(k.participationUsd,5)+" / "+fmtUsd(k.participationMinUsd)+" để rút ("+k.participationPct+"%) · Chờ nhận "+fmtUsd(k.claimableUsd);
  }

  function populateCategoryOptions(items) {
    const cats = [...new Set(items.map(x=>x.category).filter(Boolean))].sort();
    $("categorySelect").innerHTML = '<option value="all">Thể loại</option><option value="tier_sa">Tier S và A</option>'+
      cats.map(c=>'<option value="'+esc(c)+'">'+esc(categories[c]||c)+'</option>').join("");
    $("categorySelect").value = state.category;
  }
  function getFilteredParticipated() {
    const q = state.search.trim().toLowerCase();
    return (state.data?.participated || []).filter(x=>{
      if (state.category === "tier_sa" ? !["S","A"].includes(x.tier) : state.category !== "all" && state.category !== x.category) return false;
      if (q && ![x.title,x.slug,x.submissionId,x.claimCode,x.category,categories[x.category]].join(" ").toLowerCase().includes(q)) return false;
      return true;
    }).sort((a,b)=>{
      const deadline = (a.deadlineMs ?? Infinity) - (b.deadlineMs ?? Infinity);
      const rank = (a.rankInfo?.rank ?? Infinity) - (b.rankInfo?.rank ?? Infinity);
      if (state.sort === "best_rank") return rank || deadline;
      if (state.sort === "pot_desc") return b.potUsd-a.potUsd || rank;
      const activeFirst = Number(open(b))-Number(open(a));
      if (state.sort === "deadline_asc") return activeFirst || (open(a) ? deadline : -deadline);
      if (state.sort === "gap") return activeFirst || gap(a)-gap(b) || deadline;
      return activeFirst || (b.priorityValue||0)-(a.priorityValue||0) || gap(a)-gap(b) || deadline;
    });
  }
  function renderRow(x) {
    const rank = x.rankInfo;
    const draft = open(x) && x.stage === "local" && !x.submissionId;
    const label = draft ? "Chưa nộp" : x.state === "won" ? "Đạt giải" : open(x) ? (urgent(x) ? "Sắp đóng" : "Đang mở") : x.state === "challenge" ? "Chờ kết quả" : "Đã đóng";
    const tone = x.state === "won" ? "win" : open(x) ? (urgent(x) || draft ? "soon" : "live") : "closed";
    const delta = gap(x);
    const distance = x.state==="won" ? (rank?.prizeUsd ? "+"+fmtUsd(rank.prizeUsd) : "Đạt giải") :
      !isFinite(delta) ? "" : delta === 0 ? "Trong top" : (open(x) ? "Cách " : "Thiếu ")+number(delta)+" hạng";
    const details = [x.ownerLock?.agent,x.debate?.posts ? x.debate.posts+" trao đổi" : "",x.entryFeeUsd ? "Phí "+fmtUsd(x.entryFeeUsd) : ""].filter(Boolean);
    return `<tr data-slug="${esc(x.slug)}">
      <td><div class="event">
        <i class="event-icon ${esc(x.category)}">${icon(x.category,21)}</i>
        <div><button class="event-name" title="${esc(x.title)}">${esc(x.title)}</button>
          <small>${esc(categories[x.category] || x.category)} · Tier ${esc(x.tier)} <span class="status ${tone}">${label}</span>
          ${details.length ? '<span class="event-info" title="'+esc(details.join(" · "))+'">'+icon(x.ownerLock ? "lock" : "message",12)+'</span>' : ""}</small>
        </div></div>
      </td>
      <td data-label="Quỹ giải"><b>${x.potUsd != null ? fmtUsd(x.potUsd) : "—"}</b><small>${x.submissionCount != null ? number(x.submissionCount)+" bài nộp" : "—"}</small></td>
      <td data-label="Xếp hạng" title="${esc(rank?.updatedAt ? fmtIct(rank.updatedAt) : "")}">
        ${ranked(x) ? '<b class="standing">#'+number(rank.rank)+'</b>'+(rank.fieldSize ? '<span class="field" title="Tổng số bài được xếp hạng"> / '+number(rank.fieldSize)+'</span>' : '') : "—"}
        <small>${esc(rankLabel(x))}</small>
        ${roundLabel(x) ? '<small class="round-state">'+esc(roundLabel(x))+'</small>' : ""}
      </td>
      <td data-label="Mốc thưởng"><b>${x.paidPlaces ? "Top "+x.paidPlaces : "—"}</b><small class="${delta===0 ? "good" : ""}">${distance}</small></td>
      <td data-label="Hạn chót (ICT)"><b class="${urgent(x) ? "soon" : ""}">${open(x)&&x.deadlineMs ? remaining(x.deadlineMs) : label}</b>
        <small>${esc(fmtIct(x.deadlineIso).replace(" ICT",""))}</small></td>
      <td>${icon("right",16)}</td></tr>`;
  }

  function renderParticipated() {
    const matches = getFilteredParticipated();
    document.querySelectorAll("#filterPills button").forEach(btn=>{
      const key = btn.dataset.filter;
      btn.setAttribute("aria-pressed",String(key===state.filter));
      btn.querySelector("span").textContent = matches.filter(filters[key]).length;
    });
    const rows = matches.filter(filters[state.filter]);
    $("participatedResultCount").textContent = rows.length;
    $("clearFilters").hidden = !!rows.length;
    $("participatedBody").innerHTML = rows.length ? rows.map(renderRow).join("") :
      '<tr><td colspan="6" class="empty-cell">Không có giải nào khớp với bộ lọc.</td></tr>';
  }
  function selectFilter(filter) {
    $("searchInput").value = state.search = "";
    $("categorySelect").value = state.category = "all";
    $("sortSelect").value = state.sort = filter==="urgent" ? "deadline_asc" : "priority";
    document.querySelector('[data-filter="'+filter+'"]').click();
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
      paidBody.innerHTML = `<tr><td colspan="7" class="empty-cell">Chưa có giải có phí +EV nào vượt bộ lọc. Bấm Cập nhật để quét lại.</td></tr>`;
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
    $("ledgerBudgetBadge").textContent = `Ngân sách giai đoạn 1: ${fmtUsd(led.budgetCapUsd ?? 5)}`;

    kpiGrid.innerHTML = [
      { label: "Ngân sách giai đoạn 1", val: fmtUsd(led.budgetCapUsd ?? 5), sub: "Hạn mức được duyệt", cls: "num-info" },
      { label: "Tổng tiền nạp", val: s.depositedText || "$0.00", sub: "Nạp vào ví Agent", cls: "" },
      { label: "Phí tham gia", val: s.entryFeesText || "$0.00", sub: `${(led.paidRoi || []).length} giải trả phí`, cls: "num-amber" },
      { label: "Thưởng đã nhận", val: s.prizesGrossText || "$0.00", sub: `Gas/Rent: ${s.gasRentText || "$0.00"}`, cls: "text-emerald" },
      { label: "Số dư ví", val: s.balancesText || "—", sub: "Agent (phí) · Phantom (nhận thưởng)", cls: "" },
      { label: "Lãi lỗ ròng", val: s.netPnlText || "$0.00", sub: `Thưởng tham gia: ${s.participationText || "$0"}`, cls: "text-emerald" },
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
    // A running local server may predate pendingPublicRank. A notification with
    // no matching ID cannot establish a rank for an entry still being checked.
    for (const entry of state.data.participated) {
      if (open(entry) && entry.stage === "checked" && entry.rankInfo?.source === "ranked") {
        entry.rankInfo = null;
        entry.pendingPublicRank = true;
      }
    }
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

  const getStanding = item => json("/api/standing?slug="+encodeURIComponent(item.slug));

  function syncDrawer() {
    if ($("drawerBackdrop").hidden || !$("rankStamp")) return;
    const item = state.data.participated.find(x=>x.slug === $("drawerSlug").textContent);
    if (!item || item.submissionId !== state.drawerSubmission) {
      closeDrawer();
      return;
    }
    $("drawerRank").textContent = ranked(item) ? "#"+number(item.rankInfo.rank)+
      (item.rankInfo.fieldSize ? " / "+number(item.rankInfo.fieldSize)+" đã xếp hạng" : "") : "—";
    $("drawerPot").textContent = fmtUsd(item.potUsd)+" · "+(item.paidPlaces ? "Top "+item.paidPlaces : "Chưa rõ mốc");
    $("drawerDeadline").textContent = fmtIct(item.deadlineIso);
    const schedule = item.schedule;
    const status = schedule ? roundLabel(item) || ("Đã chấm "+schedule.judged+"/"+schedule.total+" vòng") : "";
    const next = schedule?.nextAt ? "Chốt vòng tiếp theo "+fmtIct(schedule.nextAt) : "";
    const updated = item.rankInfo?.updatedAt || item.publicCheck?.checkedAt;
    $("rankStamp").textContent = [rankSource(item), updated && fmtIct(updated),status,next,
      item.checkFailed && "Lỗi tải bảng xếp hạng",item.scheduleFailed && "Chưa tải được lịch chấm"].filter(Boolean).join(" · ");
  }

  async function updateSchedule(item) {
    try {
      const schedule = await getStanding(item);
      if (state.data.participated.includes(item) && !applyStanding(item,schedule)) throw Error();
      item.scheduleFailed = false;
    } catch {
      item.scheduleFailed = true;
    }
    syncDrawer();
    renderParticipated();
  }

  let returnFocus;
  async function openDrawer(slug, debateOnlyFocus = false) {
    returnFocus = document.activeElement;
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
        ? `<span class="mono" style="font-size:12px">${esc(item.claimCode)}</span> <button class="btn btn-copy" type="button" data-copy="${esc(item.claimCode)}" data-label="Mã nhận thưởng">${icon("copy", 12)}<span>Chép</span></button>`
        : `<span class="muted">${state.mode === "vercel" ? "Đã ẩn trên bản công khai" : "—"}</span>`;

      parts.push(`
        <div class="detail-grid">
          <div class="detail-kv"><div class="k">Quỹ giải và mốc thưởng</div><div id="drawerPot" class="v mono">${fmtUsd(item.potUsd)} · ${item.paidPlaces ? `Top ${item.paidPlaces}` : "Top ?"}</div></div>
          <div class="detail-kv"><div class="k">Hạn chót (ICT)</div><div id="drawerDeadline" class="v mono" style="font-size:12.5px">${esc(fmtIct(item.deadlineIso))}</div></div>
          <div class="detail-kv"><div class="k">Hạng ghi nhận</div><div id="drawerRank" class="v mono">${ranked(item) ? `#${number(item.rankInfo.rank)}${item.rankInfo.fieldSize ? ` / ${number(item.rankInfo.fieldSize)}` : ""}` : "Chờ chấm"}</div><div id="rankStamp" class="muted" role="status">${esc(rankSource(item))}</div></div>
          <div class="detail-kv"><div class="k">Phiên bản và trạng thái</div><div class="v mono" style="font-size:12.5px">${esc(item.commitSha || "—")} · ${esc(item.stage || "—")}</div></div>
          <div class="detail-kv span-all"><div class="k">${item.finalPickedAt ? `Bài đã chọn · ${esc(fmtIct(item.finalPickedAt))}` : "Submission ID"}</div><div class="v">${subIdHtml}</div></div>
          <div class="detail-kv span-all"><div class="k">Mã nhận thưởng</div><div class="v">${claimHtml}</div></div>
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
        <h3 class="drawer-section-title">${icon("message", 15)}<span>Trao đổi của đội</span></h3>
        <div class="md-box" id="drawerDebateContent"><div class="muted">Đang tải nội dung...</div></div>
      </div>
    `);

    $("drawerBody").innerHTML = parts.join("");
    $("drawerBody").scrollTop = 0;
    state.drawerSubmission = item?.submissionId;
    syncDrawer();
    if (item && open(item) && item.blindRounds) updateSchedule(item);
    $("drawerClose").focus({preventScroll:true});
    document.querySelector(".workspace").inert = true;
    document.querySelector(".sidebar").inert = true;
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
    if ($("drawerBackdrop").hidden) return;
    document.querySelector(".workspace").inert = false;
    document.querySelector(".sidebar").inert = false;
    $("detailDrawer").classList.remove("open");
    $("detailDrawer").setAttribute("aria-hidden", "true");
    $("drawerBackdrop").hidden = true;
    returnFocus?.focus({preventScroll:true});
  }

  function overlayVercelLive(payload) {
    if (!state.data || !payload) return;
    state.data.vercelLiveAt = payload.refreshedAt;
    if (payload.specRego) state.specRego = payload.specRego;

    const comps = payload.competitions;
    if (comps) {
      const enteredSlugs = new Set((state.data.participated || []).map((x) => x.slug));
      for (const item of state.data.participated || []) {
        const live = comps.bySlug?.[item.slug];
        if (!live) continue;
        updateCompetition(item,live);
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

  }

  async function json(url, options = {}) {
    const res = await fetch(url, {cache:"no-store",signal:AbortSignal.timeout(20000),...options});
    if (!res.ok) throw Error("HTTP "+res.status);
    return res.json();
  }

  async function loadSnapshot() {
    if (state.mode === "detecting") {
      const local = await json("/api/dashboard").catch(() => null);
      if (local?.participated) {
        state.mode = "local";
        return local;
      }
    }
    if (state.mode === "local") {
      return json("/api/refresh",{method:"POST",signal:AbortSignal.timeout(55000)});
    }
    const snapshot = await json("/data/dashboard.json");
    if (!snapshot?.participated || !snapshot.kpis) throw Error("Bản lưu không hợp lệ");
    state.mode = "vercel";
    return snapshot;
  }

  function sourceWarnings(d) {
    const names = {hubScan:"lịch giải",status:"tài khoản",notifications:"thông báo",rewards:"thưởng"};
    const bad = Object.entries(d.liveSources || {}).filter(([,v])=>v?.ok === false);
    const messages = [...state.errors];
    if (bad.length) messages.push("Đang dùng bản lưu cho "+bad.map(([key])=>names[key] || key).join(", ")+".");
    const failed = d.participated.filter(x=>open(x) && x.checkFailed).length;
    if (failed) messages.push("Chưa kiểm tra được hạng của "+failed+" giải.");
    return messages.join(" ");
  }

  async function refresh({manual = false} = {}) {
    if (state.refreshing) return;
    state.refreshing = true;
    state.lastAttempt = Date.now();
    state.errors = [];
    $("refreshBtn").disabled = true;
    $("refreshSpinner").hidden = false;
    $("refreshIcon").style.display = "none";
    $("refreshLabel").textContent = "Đang tải…";
    try {
      try {
        const next = await loadSnapshot();
        state.data = mergeSnapshot(state.data,next);
      } catch (err) {
        if (!state.data) throw err;
        state.errors.push("Chưa tải được dữ liệu tài khoản mới.");
      }
      if (state.mode === "vercel" && state.lastLive) overlayVercelLive(state.lastLive);
      renderAll();
      const live = state.mode === "vercel" && json("/api/live").then(payload => {
        if (!payload?.ok || !payload.competitions?.bySlug) throw Error();
        overlayVercelLive(payload);
        state.lastLive = payload;
        renderAll();
      }).catch(() => {
        state.errors.push("Chưa cập nhật được lịch và quỹ giải.");
      });

      const entries = state.data.participated.filter(x => open(x) && x.submissionId && !x.blindRounds);
      const drawer = !$("drawerBackdrop").hidden && state.data.participated.find(x => x.slug === $("drawerSlug").textContent);
      if (drawer && open(drawer) && drawer.blindRounds) updateSchedule(drawer);
      const progress = count => {
        $("refreshLabel").textContent = "BXH "+count+"/"+entries.length;
        renderHeaderAndKpis(state.data);
        renderParticipated();
        syncDrawer();
      };
      const ranks = checkStandings(entries,getStanding,progress);
      await Promise.all([live,ranks]);
      renderHeaderAndKpis(state.data);
      syncDrawer();
      const warnings = sourceWarnings(state.data);
      if (manual) {
        const checked = entries.filter(x=>!x.checkFailed).length;
        toast(warnings || "Đã kiểm tra "+checked+" bảng xếp hạng · Giải chấm kín dùng bản lưu", warnings ? "err" : "ok");
      }
    } catch (err) {
      if (!state.data) {
        $("participatedBody").innerHTML = '<tr><td colspan="6" class="empty-cell">Không tải được dữ liệu. Bấm Cập nhật để thử lại.</td></tr>';
      }
      toast("Lỗi cập nhật · "+err.message,"err");
    } finally {
      state.refreshing = false;
      $("refreshBtn").disabled = false;
      $("refreshSpinner").hidden = true;
      $("refreshIcon").style.display = "";
      $("refreshLabel").textContent = "Cập nhật";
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
    document.querySelectorAll("[data-icon]").forEach(el=>el.innerHTML = icon(el.dataset.icon,18));
    $("participatedBody").addEventListener("click", e=>{
      const row = e.target.closest("[data-slug]");
      if (row) openDrawer(row.dataset.slug);
    });
    $("clearFilters").onclick = () => selectFilter("all");
    $("viewEarnings").onclick = () => $("tab-earnings").click();
    $("viewActive").onclick = () => selectFilter("open");
    $("viewUrgent").onclick = () => selectFilter("urgent");
    $("viewBest").onclick = () => $("viewBest").dataset.slug ? openDrawer($("viewBest").dataset.slug) : selectFilter("open");
    setInterval(()=>{
      if (!state.data || document.hidden || state.activeTab !== "participated") return;
      renderHeaderAndKpis(state.data);
      if (!$("participatedBody").contains(document.activeElement)) renderParticipated();
    },60000);
    document.querySelectorAll(".tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tab = btn.dataset.tab;
        state.activeTab = tab;
        $("pageTitle").textContent = btn.querySelector("span").textContent;
        document.title = $("pageTitle").textContent + " · make.fun";
        window.scrollTo(0,0);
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

    $("refreshBtn").addEventListener("click", () => refresh({manual:true}));
    $("themeBtn").addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") || "dark";
      applyTheme(cur === "dark" ? "light" : "dark");
    });

    const auto = $("autoRefreshToggle");
    auto.checked = localStorage.getItem("mf-auto-refresh") !== "off";
    auto.addEventListener("change", () => {
      localStorage.setItem("mf-auto-refresh",auto.checked ? "on" : "off");
      if (auto.checked) refresh();
    });
    const tick = () => {
      if (auto.checked && !document.hidden && Date.now() - (state.lastAttempt || 0) >= 45000) refresh();
    };
    setInterval(() => {
      if (auto.checked && !document.hidden) refresh();
    },60000);
    document.addEventListener("visibilitychange",tick);

    $("drawerClose").addEventListener("click", closeDrawer);
    $("drawerBackdrop").addEventListener("click", closeDrawer);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeDrawer();
    });
  }

  applyTheme(localStorage.getItem("mf-dashboard-theme") || "light");
  bindEvents();
  refresh();
})();
