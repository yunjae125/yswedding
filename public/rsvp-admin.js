// The couple's RSVP list. The password only lives in this tab (sessionStorage) and is
// sent to the Worker, which compares it with its RSVP_ADMIN_KEY secret.
const $ = (id) => document.getElementById(id);
const apiOrigin =
  location.hostname === "yunjae125.github.io"
    ? "https://yswedding-guestbook.ghkddbswo127.workers.dev"
    : "";
const keyStorage = "yswedding-rsvp-admin";
const sideName = { groom: "신랑 측", bride: "신부 측" };
const timeFormat = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
let rows = [];
let filter = "all";

function setStatus(text, isError = false) {
  $("status").textContent = text;
  $("status").classList.toggle("error", isError);
}
function people(row) {
  return row.attend ? 1 + row.companions : 0;
}
function mealText(row) {
  if (!row.attend) return "";
  return row.meal === 1 ? "식사 함" : row.meal === 0 ? "식사 안 함" : "식사 미정";
}
function sum(list, pick) {
  return list.reduce((total, row) => total + pick(row), 0);
}

async function load() {
  const key = sessionStorage.getItem(keyStorage);
  if (!key) return;
  $("unlock-button").disabled = true;
  $("refresh").disabled = true;
  setStatus("불러오는 중…");
  try {
    const res = await fetch(apiOrigin + "/api/rsvp", {
      headers: { Authorization: "Bearer " + key },
      cache: "no-store",
    });
    const data = await res.json();
    if (res.status === 401) sessionStorage.removeItem(keyStorage);
    if (!res.ok) throw new Error(data.error || "잠시 후 다시 시도해 주세요.");
    rows = data.rsvps;
    $("unlock").hidden = true;
    $("results").hidden = false;
    setStatus(`응답 ${rows.length}건 · ${timeFormat.format(new Date())} 기준`);
    render();
  } catch (error) {
    setStatus(
      error instanceof TypeError || error instanceof SyntaxError
        ? "연결을 확인하고 다시 시도해 주세요." : error.message,
      true,
    );
  } finally {
    $("unlock-button").disabled = false;
    $("refresh").disabled = false;
  }
}

function render() {
  const attending = rows.filter((row) => row.attend);
  $("total-people").textContent = sum(attending, people);
  $("meal-people").textContent = sum(
    attending.filter((row) => row.meal === 1),
    people,
  );
  $("absent-count").textContent = rows.length - attending.length;
  $("sides").textContent = ["groom", "bride"]
    .map((side) => {
      const mine = attending.filter((row) => row.side === side);
      return `${sideName[side]} ${sum(mine, people)}명`;
    })
    .join(" · ") + ` · 식사 미정 ${sum(attending.filter((row) => row.meal === null), people)}명`;

  const list = $("list");
  list.replaceChildren();
  const shown = rows.filter((row) => filter === "all" || row.side === filter);
  if (!shown.length) {
    const empty = document.createElement("li");
    empty.className = "empty";
    empty.textContent = "아직 응답이 없습니다.";
    list.append(empty);
    return;
  }
  for (const row of shown) {
    const card = document.createElement("li");
    card.className = row.attend ? "card" : "card absent";
    const head = document.createElement("div");
    head.className = "card-head";
    const name = document.createElement("strong");
    name.textContent = row.name;
    head.append(name);
    for (const [text, className] of [
      [row.attend ? "참석" : "불참", row.attend ? "badge yes" : "badge"],
      [sideName[row.side], "badge"],
      [row.attend ? `동행 ${row.companions}명` : "", "badge"],
      [mealText(row), "badge"],
    ]) {
      if (!text) continue;
      const badge = document.createElement("span");
      badge.className = className;
      badge.textContent = text;
      head.append(badge);
    }
    const meta = document.createElement("p");
    meta.className = "card-meta";
    if (row.phone) {
      const phone = document.createElement("a");
      phone.href = "tel:" + row.phone.replace(/[^0-9+]/g, "");
      phone.textContent = row.phone;
      meta.append(phone, " · ");
    }
    meta.append(
      timeFormat.format(new Date(row.updated)) +
        (row.updated !== row.created ? " 수정" : " 등록"),
    );
    card.append(head, meta);
    if (row.note) {
      const note = document.createElement("p");
      note.className = "card-note";
      note.textContent = row.note;
      card.append(note);
    }
    list.append(card);
  }
}

// Spreadsheet apps run cells that start with = + - @ as formulas, so those get a leading '.
function csvCell(value) {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@]/.test(text)) text = "'" + text;
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
function download() {
  const header = ["등록", "수정", "참석", "분류", "이름", "연락처", "동행 인원", "인원 합계", "식사", "전달 메시지"];
  const lines = rows.map((row) =>
    [
      timeFormat.format(new Date(row.created)),
      timeFormat.format(new Date(row.updated)),
      row.attend ? "참석" : "불참",
      sideName[row.side],
      row.name,
      row.phone,
      row.attend ? row.companions : "",
      people(row),
      mealText(row),
      row.note,
    ]
      .map(csvCell)
      .join(","),
  );
  const blob = new Blob(["﻿" + [header.join(","), ...lines].join("\r\n")], {
    type: "text/csv;charset=utf-8",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "참석정보.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

$("unlock").addEventListener("submit", (event) => {
  event.preventDefault();
  sessionStorage.setItem(keyStorage, $("admin-key").value);
  $("admin-key").value = "";
  load();
});
$("refresh").onclick = load;
$("download").onclick = download;
$("lock").onclick = () => {
  sessionStorage.removeItem(keyStorage);
  rows = [];
  $("list").replaceChildren();
  $("results").hidden = true;
  $("unlock").hidden = false;
  setStatus("");
};
for (const button of document.querySelectorAll("[data-filter]")) {
  button.onclick = () => {
    filter = button.dataset.filter;
    for (const other of document.querySelectorAll("[data-filter]"))
      other.setAttribute("aria-pressed", String(other === button));
    render();
  };
}
load();
