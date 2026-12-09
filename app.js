/* 학습 알림톡 시제품
 * - 실제 발송 기능 없음, 서버 통신 없음
 * - 데이터는 이 브라우저의 localStorage에만 저장
 */
(() => {
  'use strict';

  const STORAGE_KEY = 'alimtalk-prototype-v1';
  const DAY = ['일', '월', '화', '수', '목', '금', '토'];

  /* ---------- 예시 템플릿 (#{변수} 형식) ---------- */
  const TEMPLATE = {
    title: '#{학생명} 학생 일일학습 보고서',
    body:
`안녕하세요, #{학원명}입니다.
#{학생명} 학생의 오늘 수업 내용을 보내드립니다.

📅 수업일 : #{수업일}
🏫 반 : #{반}

📘 오늘의 학습
#{학습현황}

📝 과제
#{과제}

✅ 테스트 결과
#{테스트}

💬 선생님 한마디
#{특이사항}

가정에서도 과제를 확인하고 격려해 주시면 아이에게 큰 힘이 됩니다.
궁금하신 점은 언제든 학원으로 연락 주세요.
감사합니다.`,
    footer: '☎ 문의 #{학원전화}'
  };

  const VARS = [
    { key: '학생명', desc: '선택한 학생의 이름', from: '학생 목록' },
    { key: '반', desc: '학생의 반 이름', from: '학생 목록' },
    { key: '수업일', desc: '수업 날짜 (예: 2026년 12월 9일 (수))', from: '학습 입력 › 수업일' },
    { key: '학습현황', desc: '수업에서 학습한 내용', from: '학습 입력 › 학습현황' },
    { key: '과제', desc: '다음 수업까지의 과제', from: '학습 입력 › 과제' },
    { key: '테스트', desc: '테스트 종류와 결과', from: '학습 입력 › 테스트' },
    { key: '특이사항', desc: '수업 태도·칭찬·출결 등 (보고서의 "선생님 한마디")', from: '학습 입력 › 특이사항' },
    { key: '학원명', desc: '학원(채널) 이름', from: '학원 정보 설정' },
    { key: '학원전화', desc: '학원 연락처', from: '학원 정보 설정' }
  ];

  /* ---------- 도구 ---------- */
  const $ = (sel) => document.querySelector(sel);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pad = (n) => String(n).padStart(2, '0');

  function todayStr() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function formatDate(str) {
    if (!str) return '';
    const [y, m, d] = str.split('-').map(Number);
    if (!y || !m || !d) return '';
    const dt = new Date(y, m - 1, d);
    return `${y}년 ${m}월 ${d}일 (${DAY[dt.getDay()]})`;
  }

  function formatDateTime(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function nowClock() {
    const d = new Date();
    const h = d.getHours();
    return `${h < 12 ? '오전' : '오후'} ${h % 12 === 0 ? 12 : h % 12}:${pad(d.getMinutes())}`;
  }

  /* ---------- 저장소 (localStorage) ---------- */
  function checkStorage() {
    try {
      const k = '__alimtalk_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch (e) {
      return false;
    }
  }

  function seed() {
    const a = { id: uid(), name: '예시학생 A', className: '챕터북반' };
    const b = { id: uid(), name: '예시학생 B', className: '중등문법및독해반' };
    return {
      settings: { academyName: '터치잉글리시 영어학원 옥동원', academyPhone: '000-0000-0000' },
      students: [a, b],
      records: [],
      selectedId: a.id
    };
  }

  function loadState() {
    let raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
    if (!raw) return null;
    try {
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.students) || !Array.isArray(data.records)) return null;
      data.settings = Object.assign({ academyName: '', academyPhone: '' }, data.settings || {});
      return data;
    } catch (e) {
      return null;
    }
  }

  let storageAvailable = checkStorage();
  let saveFailed = false;

  function persist() {
    if (!storageAvailable) return false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      saveFailed = false;
      return true;
    } catch (e) {
      saveFailed = true;
      renderStorageNotice();
      return false;
    }
  }

  /* ---------- 상태 ---------- */
  let state = (storageAvailable && loadState()) || seed();
  if (!state.students.some((s) => s.id === state.selectedId)) {
    state.selectedId = state.students[0] ? state.students[0].id : null;
  }
  const emptyDraft = () => ({ date: todayStr(), status: '', homework: '', test: '', note: '' });
  let draft = emptyDraft();
  const filter = { date: '', student: 'all' };
  persist();

  const selected = () => state.students.find((s) => s.id === state.selectedId) || null;

  function values() {
    const s = selected();
    return {
      '학생명': s ? s.name : '',
      '반': s ? (s.className || '') : '',
      '수업일': formatDate(draft.date),
      '학습현황': draft.status.trim(),
      '과제': draft.homework.trim(),
      '테스트': draft.test.trim(),
      '특이사항': draft.note.trim(),
      '학원명': state.settings.academyName.trim(),
      '학원전화': state.settings.academyPhone.trim()
    };
  }

  /* 변수 치환: 화면용(HTML) / 복사용(텍스트) */
  function fillHTML(tpl, v) {
    return tpl.split(/(#\{[^}]+\})/g).map((part) => {
      const m = part.match(/^#\{([^}]+)\}$/);
      if (!m) return esc(part);
      const val = v[m[1]];
      return val ? esc(val) : `<span class="missing" title="아직 값이 없는 변수">${esc(part)}</span>`;
    }).join('');
  }
  const fillText = (tpl, v) => tpl.replace(/#\{([^}]+)\}/g, (_, k) => v[k] || '-');
  const highlightVars = (tpl) => esc(tpl).replace(/#\{([^}]+)\}/g, '<span class="var">#{$1}</span>');

  /* ---------- 화면 그리기 ---------- */
  function renderStorageNotice() {
    const el = $('#storageNotice');
    if (!storageAvailable) {
      el.className = 'warn';
      el.textContent = '⚠ 이 브라우저에서는 저장 공간(localStorage)을 쓸 수 없습니다. 입력한 내용은 새로고침하거나 창을 닫으면 사라집니다.';
    } else if (saveFailed) {
      el.className = 'warn';
      el.textContent = '⚠ 마지막 저장에 실패했습니다. 브라우저 저장 공간이 가득 찼거나 차단되었을 수 있습니다.';
    } else {
      el.className = '';
      el.textContent = '💾 학생·학습기록은 이 기기의 이 브라우저(localStorage)에만 저장됩니다. 서버로 전송되지 않으며, 다른 기기나 다른 브라우저에서는 보이지 않습니다. 브라우저의 사이트 데이터를 지우면 함께 삭제됩니다.';
    }
  }

  function renderSettings() {
    $('#academyName').value = state.settings.academyName;
    $('#academyPhone').value = state.settings.academyPhone;
  }

  function renderStudents() {
    const ul = $('#studentList');
    if (!state.students.length) {
      ul.innerHTML = '<li class="empty">등록된 학생이 없습니다. 위에서 가상 학생을 등록하세요.</li>';
      return;
    }
    ul.innerHTML = state.students.map((s) => {
      const n = state.records.filter((r) => r.studentId === s.id).length;
      const sel = s.id === state.selectedId;
      return `<li class="student-item${sel ? ' is-selected' : ''}">
        <button type="button" class="student-select" data-id="${s.id}" aria-pressed="${sel}">
          <span class="stu-name">${esc(s.name)}</span>
          <span class="stu-meta">${esc(s.className || '반 미지정')} · 기록 ${n}건</span>
        </button>
        <button type="button" class="icon-btn" data-del="${s.id}" aria-label="${esc(s.name)} 삭제" title="학생 삭제">✕</button>
      </li>`;
    }).join('');
  }

  function renderSelectedInfo() {
    const el = $('#selectedInfo');
    const s = selected();
    if (s) {
      el.className = 'selected-info';
      el.textContent = `선택한 학생: ${s.name}${s.className ? ' (' + s.className + ')' : ''}`;
    } else {
      el.className = 'selected-info none';
      el.textContent = '먼저 학생 목록에서 학생을 선택하세요.';
    }
  }

  function renderForm() {
    $('#fDate').value = draft.date;
    $('#fStatus').value = draft.status;
    $('#fHomework').value = draft.homework;
    $('#fTest').value = draft.test;
    $('#fNote').value = draft.note;
    renderDateHint();
  }

  function renderDateHint() {
    const el = $('#dateHint');
    const s = selected();
    const exists = s && state.records.some((r) => r.studentId === s.id && r.date === draft.date);
    el.hidden = !exists;
    if (exists) el.textContent = '이 학생은 이 날짜에 저장된 기록이 있습니다. 저장하면 기존 기록을 바꿀지 묻습니다.';
  }

  function renderPreview() {
    const v = values();
    $('#pvChannel').textContent = v['학원명'] || '학원명 미입력';
    $('#pvAcademy').textContent = v['학원명'] || '학원명 미입력';
    $('#pvTitle').innerHTML = fillHTML(TEMPLATE.title, v);
    $('#pvBody').innerHTML = fillHTML(TEMPLATE.body, v);
    $('#pvFooter').innerHTML = fillHTML(TEMPLATE.footer, v);
    $('#pvTime').textContent = nowClock();

    const bodyText = fillText(TEMPLATE.body, v);
    $('#pvMeta').textContent = `본문 글자 수 약 ${[...bodyText].length}자 (공백·줄바꿈 포함, 참고용)`;

    const missing = VARS.filter((x) => !v[x.key]).map((x) => `#{${x.key}}`);
    const mEl = $('#pvMissing');
    if (missing.length) {
      mEl.className = 'hint warn';
      mEl.textContent = `아직 값이 없는 변수 ${missing.length}개: ${missing.join(', ')} (빨간색 표시)`;
    } else {
      mEl.className = 'hint ok';
      mEl.textContent = '모든 변수에 값이 들어갔습니다.';
    }
  }

  function renderTemplate() {
    $('#tplTitle').innerHTML = highlightVars(TEMPLATE.title);
    $('#tplBody').innerHTML = highlightVars(TEMPLATE.body);
    $('#tplFooter').innerHTML = highlightVars(TEMPLATE.footer);
    const v = values();
    $('#varTable').innerHTML = VARS.map((x) => `<tr>
      <td><span class="var">#{${esc(x.key)}}</span></td>
      <td>${esc(x.desc)}</td>
      <td>${esc(x.from)}</td>
      <td class="value">${v[x.key] ? esc(v[x.key]) : '<span class="state-missing">미입력</span>'}</td>
    </tr>`).join('');
  }

  function renderRecords() {
    $('#recordCount').textContent = state.records.length;

    // 학생 필터
    const sel = $('#filterStudent');
    if (filter.student !== 'all' && !state.students.some((s) => s.id === filter.student)) filter.student = 'all';
    sel.innerHTML = '<option value="all">전체 학생</option>' +
      state.students.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
    sel.value = filter.student;
    $('#filterDate').value = filter.date;

    const byStudent = state.records.filter((r) => filter.student === 'all' || r.studentId === filter.student);

    // 날짜 버튼
    const counts = {};
    byStudent.forEach((r) => { counts[r.date] = (counts[r.date] || 0) + 1; });
    const dates = Object.keys(counts).sort().reverse();
    $('#dateChips').innerHTML = dates.map((d) =>
      `<button type="button" class="chip" data-date="${d}" aria-pressed="${filter.date === d}">${esc(formatDate(d))} · ${counts[d]}건</button>`
    ).join('');

    // 목록
    const list = byStudent
      .filter((r) => !filter.date || r.date === filter.date)
      .sort((a, b) => (b.date.localeCompare(a.date)) || (b.savedAt || '').localeCompare(a.savedAt || ''));

    const box = $('#recordList');
    if (!list.length) {
      box.innerHTML = `<p class="empty">${state.records.length ? '조건에 맞는 기록이 없습니다.' : "저장된 기록이 없습니다. '학습 입력'에서 내용을 쓰고 '기록 저장'을 누르세요."}</p>`;
      return;
    }

    const groups = {};
    list.forEach((r) => { (groups[r.date] = groups[r.date] || []).push(r); });
    const fields = [['학습현황', 'status'], ['과제', 'homework'], ['테스트', 'test'], ['특이사항', 'note']];

    box.innerHTML = Object.keys(groups).map((d) => `<section class="date-group">
      <h3>${esc(formatDate(d))} · ${groups[d].length}건</h3>
      ${groups[d].map((r) => `<article class="record">
        <div class="record-head">
          <strong>${esc(r.studentName)}</strong>
          <span class="meta">${esc(r.className || '반 미지정')} · 저장 ${esc(formatDateTime(r.savedAt))}</span>
        </div>
        <dl>${fields.filter(([, k]) => r[k]).map(([label, k]) =>
          `<div><dt>${label}</dt><dd>${esc(r[k])}</dd></div>`).join('') || '<div><dt>내용</dt><dd>-</dd></div>'}</dl>
        <div class="record-actions">
          <button type="button" class="btn small" data-load="${r.id}">불러와서 미리보기</button>
          <button type="button" class="btn small danger" data-remove="${r.id}">삭제</button>
        </div>
      </article>`).join('')}
    </section>`).join('');
  }

  function renderAll() {
    renderStorageNotice();
    renderSettings();
    renderStudents();
    renderSelectedInfo();
    renderForm();
    renderPreview();
    renderTemplate();
    renderRecords();
  }

  /* ---------- 알림 메시지 ---------- */
  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  /* ---------- 탭 ---------- */
  function showTab(name) {
    document.querySelectorAll('.tabs [role="tab"]').forEach((b) => {
      const on = b.dataset.tab === name;
      b.setAttribute('aria-selected', String(on));
      $('#tab-' + b.dataset.tab).hidden = !on;
    });
  }
  document.querySelector('.tabs').addEventListener('click', (e) => {
    const b = e.target.closest('[role="tab"]');
    if (b) showTab(b.dataset.tab);
  });

  /* ---------- 학원 정보 ---------- */
  ['academyName', 'academyPhone'].forEach((id) => {
    $('#' + id).addEventListener('input', (e) => {
      state.settings[id] = e.target.value;
      persist();
      renderPreview();
      renderTemplate();
    });
  });

  /* ---------- 학생 등록 · 선택 · 삭제 ---------- */
  $('#studentForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#stuName').value.trim();
    const className = $('#stuClass').value.trim();
    if (!name) { toast('학생 이름을 입력하세요.'); return; }
    if (state.students.some((s) => s.name === name)) { toast('같은 이름의 학생이 이미 있습니다.'); return; }
    const s = { id: uid(), name, className };
    state.students.push(s);
    state.selectedId = s.id;
    persist();
    $('#stuName').value = '';
    $('#stuClass').value = '';
    renderAll();
    toast(`'${name}' 학생을 등록하고 선택했습니다.`);
  });

  $('#studentList').addEventListener('click', (e) => {
    const selBtn = e.target.closest('[data-id]');
    const delBtn = e.target.closest('[data-del]');
    if (selBtn) {
      state.selectedId = selBtn.dataset.id;
      persist();
      renderStudents();
      renderSelectedInfo();
      renderDateHint();
      renderPreview();
      renderTemplate();
    } else if (delBtn) {
      const s = state.students.find((x) => x.id === delBtn.dataset.del);
      if (!s) return;
      const n = state.records.filter((r) => r.studentId === s.id).length;
      const msg = `'${s.name}' 학생을 삭제할까요?` + (n ? `\n이 학생의 학습기록 ${n}건도 함께 삭제됩니다.` : '') + '\n삭제하면 되돌릴 수 없습니다.';
      if (!confirm(msg)) return;
      state.students = state.students.filter((x) => x.id !== s.id);
      state.records = state.records.filter((r) => r.studentId !== s.id);
      if (state.selectedId === s.id) state.selectedId = state.students[0] ? state.students[0].id : null;
      persist();
      renderAll();
      toast('학생을 삭제했습니다.');
    }
  });

  /* ---------- 학습 입력 (입력 즉시 미리보기 반영) ---------- */
  const fieldMap = { fDate: 'date', fStatus: 'status', fHomework: 'homework', fTest: 'test', fNote: 'note' };
  Object.keys(fieldMap).forEach((id) => {
    $('#' + id).addEventListener('input', (e) => {
      draft[fieldMap[id]] = e.target.value;
      if (id === 'fDate') renderDateHint();
      renderPreview();
      renderTemplate();
    });
  });

  $('#lessonForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const s = selected();
    if (!s) { toast('먼저 학생을 선택하세요.'); return; }
    if (!draft.date) { toast('수업일을 입력하세요.'); return; }
    const content = ['status', 'homework', 'test', 'note'].some((k) => draft[k].trim());
    if (!content) { toast('학습현황·과제·테스트·특이사항 중 하나 이상 입력하세요.'); return; }

    const existing = state.records.find((r) => r.studentId === s.id && r.date === draft.date);
    if (existing && !confirm(`${s.name} 학생의 ${formatDate(draft.date)} 기록이 이미 있습니다.\n새 내용으로 바꿀까요?`)) return;

    const rec = {
      id: existing ? existing.id : uid(),
      studentId: s.id,
      studentName: s.name,
      className: s.className || '',
      date: draft.date,
      status: draft.status.trim(),
      homework: draft.homework.trim(),
      test: draft.test.trim(),
      note: draft.note.trim(),
      savedAt: new Date().toISOString()
    };
    if (existing) state.records = state.records.map((r) => (r.id === existing.id ? rec : r));
    else state.records.push(rec);

    const ok = persist();
    renderStudents();
    renderDateHint();
    renderRecords();
    toast(ok ? '이 브라우저에 기록을 저장했습니다. (발송되지 않음)' : '저장 공간을 쓸 수 없어 새로고침하면 이 기록은 사라집니다.');
  });

  $('#clearBtn').addEventListener('click', () => {
    draft = emptyDraft();
    renderForm();
    renderPreview();
    renderTemplate();
    toast('입력 칸을 비웠습니다. 저장된 기록은 그대로입니다.');
  });

  /* ---------- 문구 복사 (발송 아님) ---------- */
  $('#copyBtn').addEventListener('click', async () => {
    const v = values();
    const text = [fillText(TEMPLATE.title, v), '', fillText(TEMPLATE.body, v), '', fillText(TEMPLATE.footer, v)].join('\n');
    let done = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        done = true;
      }
    } catch (e) { done = false; }
    if (!done) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { done = document.execCommand('copy'); } catch (e) { done = false; }
      document.body.removeChild(ta);
    }
    toast(done ? '미리보기 문구를 복사했습니다. (발송되지 않음)' : '이 브라우저에서는 복사가 지원되지 않습니다.');
  });

  /* ---------- 학습 기록: 날짜별 확인 · 불러오기 · 삭제 ---------- */
  $('#filterDate').addEventListener('input', (e) => { filter.date = e.target.value; renderRecords(); });
  $('#filterStudent').addEventListener('change', (e) => { filter.student = e.target.value; renderRecords(); });
  $('#filterReset').addEventListener('click', () => { filter.date = ''; filter.student = 'all'; renderRecords(); });

  $('#dateChips').addEventListener('click', (e) => {
    const c = e.target.closest('[data-date]');
    if (!c) return;
    filter.date = filter.date === c.dataset.date ? '' : c.dataset.date;
    renderRecords();
  });

  $('#recordList').addEventListener('click', (e) => {
    const loadBtn = e.target.closest('[data-load]');
    const rmBtn = e.target.closest('[data-remove]');
    if (loadBtn) {
      const r = state.records.find((x) => x.id === loadBtn.dataset.load);
      if (!r) return;
      if (state.students.some((s) => s.id === r.studentId)) state.selectedId = r.studentId;
      draft = { date: r.date, status: r.status, homework: r.homework, test: r.test, note: r.note };
      persist();
      showTab('input');
      renderAll();
      toast(`${r.studentName} · ${formatDate(r.date)} 기록을 불러왔습니다.`);
    } else if (rmBtn) {
      const r = state.records.find((x) => x.id === rmBtn.dataset.remove);
      if (!r) return;
      if (!confirm(`${r.studentName} 학생의 ${formatDate(r.date)} 기록을 삭제할까요?\n삭제하면 되돌릴 수 없습니다.`)) return;
      state.records = state.records.filter((x) => x.id !== r.id);
      persist();
      renderStudents();
      renderDateHint();
      renderRecords();
      toast('기록을 삭제했습니다.');
    }
  });

  $('#resetAll').addEventListener('click', () => {
    if (!confirm('이 브라우저에 저장된 시제품 데이터(학생·학습기록·학원 정보)를 모두 지우고 처음 상태로 돌릴까요?\n되돌릴 수 없습니다.')) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* 저장소 사용 불가 */ }
    state = seed();
    draft = emptyDraft();
    filter.date = '';
    filter.student = 'all';
    persist();
    renderAll();
    toast('처음 상태로 초기화했습니다.');
  });

  /* ---------- 시작 ---------- */
  renderAll();
  setInterval(() => { $('#pvTime').textContent = nowClock(); }, 30000);
})();
