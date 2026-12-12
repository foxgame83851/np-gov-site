// legislature.js

import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getDatabase, ref, set, update, push, onValue, remove } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyCDJv6kjyTqpPjJ8eTjiPN1VFDeDPZ-_RM",
  authDomain: "mnp-gov-project.firebaseapp.com",
  databaseURL: "https://mnp-gov-project-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "mnp-gov-project",
  storageBucket: "mnp-gov-project.firebasestorage.app",
  messagingSenderId: "219231877119",
  appId: "1:219231877119:web:b4be1c0a535d7f847cd9ca",
  measurementId: "G-BWQY4XZ012"
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
const db = getDatabase(app);

let currentUser = null;
let allUsersData = {};
let legisChairmanData = {};
let legisDeputiesData = {};
let legisCommitteesData = {};
let legisSessionsData = {};
let legisDocumentsData = {};
let legisHistoryData = {};

let meetingData = { 
  status: 'idle', topic: '', protocol: '', attendance: {}, agenda: {}, currentBill: '', votes: {}, processedBills: {} 
};

let editingCommitteeId = null;
let viewingArchiveMode = false;
let editingArchiveId = null;
let currentDocTypeUI = 'letter'; // 'letter', 'bill', 'resolution', 'order'
let currentBillParts = { text: '', note: '', fin: '' }; // Для хранения 3 частей законопроекта

function canManageLegislature() {
  if (!currentUser) return false;
  if (currentUser.role === 'admin') return true;
  if (currentUser.department === 'Законодательное Собрание Нижегородской области' && 
     (currentUser.position === 'Председатель' || currentUser.position === 'Заместитель председателя')) {
    return true;
  }
  return false;
}

function isDeputy() {
  if (!currentUser) return false;
  if (currentUser.role === 'admin') return true;
  if (currentUser.department === 'Законодательное Собрание Нижегородской области') return true;
  return false;
}

export function renderLegislature(user) {
  if (user) currentUser = user;
  const container = document.getElementById('page-legislature');
  if (!container) return;

  if (!container.dataset.rendered) {
    container.innerHTML = `
      <h2 class="section-title">Законодательное Собрание Нижегородской области</h2>
      
      <div class="card" style="border-top-color: var(--primary-blue); padding: 20px;">
        <div class="tabs" style="margin-bottom: 25px; flex-wrap: wrap;">
          <button class="tab-btn active" id="tabLegisChairman" onclick="window.switchLegisTab('chairman')">Председатель</button>
          <button class="tab-btn" id="tabLegisBills" onclick="window.switchLegisTab('bills')">Законопроекты</button>
          <button class="tab-btn" id="tabLegisDeputies" onclick="window.switchLegisTab('deputies')">Депутаты</button>
          <button class="tab-btn" id="tabLegisCommittees" onclick="window.switchLegisTab('committees')">Комитеты</button>
          <button class="tab-btn" id="tabLegisSessions" onclick="window.switchLegisTab('sessions')">Заседания</button>
          
          <button class="tab-btn" id="tabLegisCabinet" style="display: none; color: var(--success); font-weight: bold;" onclick="window.switchLegisTab('cabinet')">📂 ЛК Депутата</button>
          <button class="tab-btn" id="tabLegisMeeting" style="display: none; color: #8e44ad; font-weight: bold;" onclick="window.switchLegisTab('meeting')">🗳 Заседание ЗСНО</button>
          
          <button class="tab-btn" id="tabLegisManage" style="display: none; color: var(--danger); font-weight: bold;" onclick="window.switchLegisTab('manage')">⚙ Управление</button>
        </div>

        <div id="legisSection-chairman" class="legis-section"></div>
        <div id="legisSection-bills" class="legis-section" style="display: none;"></div>
        <div id="legisSection-deputies" class="legis-section" style="display: none;"></div>
        <div id="legisSection-committees" class="legis-section" style="display: none;"></div>
        <div id="legisSection-sessions" class="legis-section" style="display: none;"></div>
        <div id="legisSection-cabinet" class="legis-section" style="display: none;"></div>
        <div id="legisSection-meeting" class="legis-section" style="display: none;"></div>
        <div id="legisSection-manage" class="legis-section" style="display: none;"></div>
      </div>
    `;
    container.dataset.rendered = 'true';

    onValue(ref(db, 'users'), snap => { allUsersData = snap.exists() ? snap.val() : {}; });

    onValue(ref(db, 'legislature/chairman'), snap => {
      legisChairmanData = snap.exists() ? snap.val() : { name: 'Не назначен', position: 'Председатель ЗС', initials: 'ЗС', bio: 'Информация отсутствует', awards: '' };
      renderLegisChairman();
    });

    onValue(ref(db, 'legislature/deputies'), snap => {
      legisDeputiesData = snap.exists() ? snap.val() : {};
      renderLegisDeputies();
    });

    onValue(ref(db, 'legislature/committees'), snap => {
      legisCommitteesData = snap.exists() ? snap.val() : {};
      renderLegisCommittees();
    });

    onValue(ref(db, 'legislature/sessions'), snap => {
      legisSessionsData = snap.exists() ? snap.val() : {};
      renderLegisSessions();
    });

    onValue(ref(db, 'legislature/documents'), snap => {
      legisDocumentsData = snap.exists() ? snap.val() : {};
      renderLegisCabinet();
      renderLegisBills(); // Обновляем вкладку законопроектов
    });

    onValue(ref(db, 'legislature/history'), snap => {
      legisHistoryData = snap.exists() ? snap.val() : {};
      renderLegisCabinet();
      if (viewingArchiveMode) renderMeetingArchive();
    });

    onValue(ref(db, 'legislature/meeting'), snap => {
      if (snap.exists()) {
        const data = snap.val();
        meetingData = { 
          status: data.status || 'idle', topic: data.topic || '', protocol: data.protocol || '',
          attendance: data.attendance || {}, agenda: data.agenda || {}, 
          currentBill: data.currentBill || '', votes: data.votes || {}, processedBills: data.processedBills || {} 
        };
      } else {
        meetingData = { status: 'idle', topic: '', protocol: '', attendance: {}, agenda: {}, currentBill: '', votes: {}, processedBills: {} };
      }
      renderLegisMeeting();
    });
  }

  const manageBtn = document.getElementById('tabLegisManage');
  const cabinetBtn = document.getElementById('tabLegisCabinet');
  const meetingBtn = document.getElementById('tabLegisMeeting');

  if (canManageLegislature()) manageBtn.style.display = 'inline-block';
  else manageBtn.style.display = 'none';

  if (isDeputy()) {
    cabinetBtn.style.display = 'inline-block';
    meetingBtn.style.display = 'inline-block';
  } else {
    cabinetBtn.style.display = 'none';
    meetingBtn.style.display = 'none';
  }
}

// --- СТАНДАРТНЫЕ ВКЛАДКИ ---
function renderLegisChairman() {
  const el = document.getElementById('legisSection-chairman');
  if (!el) return;
  const awardsArr = (legisChairmanData.awards || '').split('\n').filter(a => a.trim());
  const awardsHtml = awardsArr.map(a => `<li>${a}</li>`).join('');

  el.innerHTML = `
    <div class="governor-block" style="border-left-color: #0d47a1; margin-bottom: 20px;">
      <div class="avatar-circle" style="background: #e3f2fd; color: #0d47a1; border-color: #90caf9;">${legisChairmanData.initials || 'ЗС'}</div>
      <div class="governor-info">
        <h2>${legisChairmanData.name}</h2>
        <p>${legisChairmanData.position}</p>
      </div>
    </div>
    <div class="grid-3">
      <div class="card" style="grid-column: 1 / -1;">
        <h3>Биография</h3>
        <p>${(legisChairmanData.bio || '').replace(/\n/g, '<br>')}</p>
      </div>
      <div class="card" style="grid-column: 1 / -1;">
        <h3>Ведомственные награды</h3>
        <ul class="awards-list">${awardsHtml || '<li>Наград нет</li>'}</ul>
      </div>
    </div>
  `;
}

function renderLegisDeputies() {
  const el = document.getElementById('legisSection-deputies');
  if (!el) return;
  let html = '<p style="color: var(--text-gray); margin-bottom: 20px;">Список депутатов Законодательного Собрания.</p><div class="staff-grid">';
  let hasData = false;
  for (const id in legisDeputiesData) {
    hasData = true;
    const dep = legisDeputiesData[id];
    html += `
      <div class="staff-card">
        <div class="staff-avatar">${dep.name.substring(0,2).toUpperCase()}</div>
        <div class="staff-info">
          <span class="staff-role">Округ №${dep.district} • ${dep.bio || 'Биография не указана'}</span>
          <span class="staff-name">${dep.name}</span>
        </div>
      </div>
    `;
  }
  if (!hasData) html += '<p style="color: var(--text-gray);">Депутаты пока не добавлены.</p>';
  html += '</div>';
  el.innerHTML = html;
}

function renderLegisCommittees() {
  const el = document.getElementById('legisSection-committees');
  if (!el) return;
  let html = '<p style="color: var(--text-gray); margin-bottom: 20px;">Список комитетов и их состав.</p>';
  let hasData = false;
  for (const id in legisCommitteesData) {
    hasData = true;
    const comm = legisCommitteesData[id];
    html += `
      <div class="structure-list">
        <h3>${comm.name}</h3>
        <ul class="deputy-list">
          ${(comm.members || '').split('\n').filter(m => m.trim()).map(m => `<li><span>■</span> ${m}</li>`).join('')}
        </ul>
      </div>
    `;
  }
  if (!hasData) html += '<p style="color: var(--text-gray);">Комитеты пока не добавлены.</p>';
  el.innerHTML = html;
}

function renderLegisSessions() {
  const el = document.getElementById('legisSection-sessions');
  if (!el) return;
  let html = `
    <p style="color: var(--text-gray); margin-bottom: 20px;">График ближайших заседаний. (Автоматически дублируется в общий календарь)</p>
    <div class="admin-table-wrapper">
      <table class="admin-table">
        <thead><tr><th>Дата</th><th>Тема заседания</th><th>Статус</th></tr></thead>
        <tbody>
  `;
  const sorted = Object.entries(legisSessionsData).sort((a,b) => new Date(a[1].date) - new Date(b[1].date));
  if (sorted.length === 0) {
    html += '<tr><td colspan="3" style="text-align:center;">Заседаний нет</td></tr>';
  } else {
    sorted.forEach(([id, s]) => {
      html += `<tr><td>${new Date(s.date).toLocaleDateString('ru-RU')}</td><td>${s.topic}</td><td><span style="color:var(--primary-blue); font-weight:bold;">${s.status || 'Запланировано'}</span></td></tr>`;
    });
  }
  html += '</tbody></table></div>';
  el.innerHTML = html;
}

// --- ВКЛАДКА ЗАКОНОПРОЕКТЫ ---

let currentBillFilter = 'all';
let currentBillSearch = '';

function renderLegisBills() {
  const el = document.getElementById('legisSection-bills');
  if (!el) return;

  // Собираем только законопроекты
  const bills = Object.entries(legisDocumentsData)
    .filter(([id, doc]) => doc.type === 'Законопроект')
    .map(([id, doc]) => ({ ...doc, id }))
    .sort((a,b) => b.date - a.date);

  // Фильтрация
  let filtered = bills;
  if (currentBillFilter !== 'all') {
    filtered = filtered.filter(b => b.status === currentBillFilter);
  }
  if (currentBillSearch) {
    const lower = currentBillSearch.toLowerCase();
    filtered = filtered.filter(b => b.title.toLowerCase().includes(lower) || b.author.toLowerCase().includes(lower));
  }

  let html = `
    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 20px; flex-wrap: wrap; gap: 15px;">
      <div class="tabs" style="margin:0; gap:8px;">
        <button class="tab-btn ${currentBillFilter==='all'?'active':''}" onclick="window.setBillFilter('all')">Все</button>
        <button class="tab-btn ${currentBillFilter==='Внесение'?'active':''}" onclick="window.setBillFilter('Внесение')">Рассмотрение</button>
        <button class="tab-btn ${currentBillFilter==='1 чтение'?'active':''}" onclick="window.setBillFilter('1 чтение')">1 чтение</button>
        <button class="tab-btn ${currentBillFilter==='2 чтение'?'active':''}" onclick="window.setBillFilter('2 чтение')">2 чтение</button>
        <button class="tab-btn ${currentBillFilter==='На подписи губернатора'?'active':''}" onclick="window.setBillFilter('На подписи губернатора')">На подписи</button>
        <button class="tab-btn ${currentBillFilter==='Принят закон'?'active':''}" onclick="window.setBillFilter('Принят закон')">Принятые</button>
      </div>
      <div>
        <input type="text" id="billSearchInput" placeholder="+ Поиск" value="${currentBillSearch}" oninput="window.setBillSearch(this.value)" style="padding: 10px 15px; border: 1px solid var(--border-color); border-radius: 20px; width: 250px; font-size: 14px;">
      </div>
    </div>

    <div style="display:flex; flex-direction:column; gap: 15px;">
  `;

  if (filtered.length === 0) {
    html += '<p style="color:var(--text-gray); text-align:center; padding: 30px;">Законопроекты не найдены.</p>';
  } else {
    filtered.forEach(b => {
      const dateStr = new Date(b.date).toLocaleDateString('ru-RU');
      const statusColor = b.status === 'Принят закон' ? 'var(--success)' : (b.status === 'Внесение' ? 'var(--primary-blue)' : 'var(--gold)');
      
      let initiator = 'Депутат Законодательного Собрания';
      if (b.initiator) initiator = b.initiator;

      html += `
        <div class="card" style="margin-bottom:0; border-left: 4px solid ${statusColor}; cursor:pointer;" onclick="window.openBillDetails('${b.id}')">
          <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 10px;">
            <h4 style="margin:0; font-size:16px; font-weight:700; color:var(--text-dark); flex:1; padding-right: 20px;">${b.title}</h4>
            <span class="status-badge" style="background:${statusColor}22; color:${statusColor}; margin:0;">${b.status || 'Внесение'}</span>
          </div>
          <div style="font-size:13px; color:var(--text-gray); margin-bottom: 8px;">
            Законопроект № ${b.billNumber || '___'} от ${dateStr}
          </div>
          <div style="font-size:13px; color:var(--text-gray); margin-bottom: 4px;">
            <strong>Субъект права:</strong> ${initiator}
          </div>
          <div style="font-size:13px; color:var(--text-gray);">
            <strong>Профильный комитет:</strong> ${b.mainCommittee || 'Не указан'} <br>
            <strong>Комитеты-соисполнители:</strong> ${b.coCommittees || 'Не указаны'}
          </div>
        </div>
      `;
    });
  }
  html += '</div>';
  el.innerHTML = html;
}

window.setBillFilter = function(filter) {
  currentBillFilter = filter;
  renderLegisBills();
};

window.setBillSearch = function(val) {
  currentBillSearch = val;
  clearTimeout(window._billSearchTimer);
  window._billSearchTimer = setTimeout(() => {
    renderLegisBills();
  }, 300);
};

window.openBillDetails = function(id) {
  const bill = legisDocumentsData[id];
  if (!bill) return;

  const dateStr = new Date(bill.date).toLocaleDateString('ru-RU');
  const isMgmt = canManageLegislature();

  const stages = ['Внесение', '1 чтение', '2 чтение', 'На подписи губернатора', 'Принят закон'];
  let currentStageIdx = stages.indexOf(bill.status) !== -1 ? stages.indexOf(bill.status) : 0;
  
  let timelineHtml = '<div style="display:flex; border:1px solid var(--border-color); border-radius:4px; overflow:hidden; margin-bottom: 20px; margin-top: 20px;">';
  stages.forEach((stage, idx) => {
    const isActive = idx <= currentStageIdx;
    const bg = isActive ? '#90caf9' : '#f4f6f9';
    const color = isActive ? '#000' : '#777';
    timelineHtml += `<div style="flex:1; text-align:center; padding:10px; background:${bg}; color:${color}; font-size: 13px; border-right: 1px solid var(--border-color);">${stage}</div>`;
  });
  timelineHtml += '</div>';

  let statusSelect = '';
  let deleteBtn = '';
  if ((isMgmt && bill.status !== 'Принят закон') || currentUser?.role === 'admin') {
    statusSelect = `
      <div style="margin-top: 15px; background: var(--light-blue); padding: 15px; border-radius: 4px; display: flex; align-items: center; gap: 15px;">
        <strong style="font-size: 14px;">Изменить статус:</strong>
        <select onchange="window.changeBillStatus('${id}', this.value)" style="padding: 8px; border-radius: 4px; border: 1px solid #ccc;">
          <option value="Внесение" ${bill.status === 'Внесение' ? 'selected' : ''}>Внесение (Рассмотрение)</option>
          <option value="1 чтение" ${bill.status === '1 чтение' ? 'selected' : ''}>1 чтение</option>
          <option value="2 чтение" ${bill.status === '2 чтение' ? 'selected' : ''}>2 чтение</option>
          <option value="На подписи губернатора" ${bill.status === 'На подписи губернатора' ? 'selected' : ''}>Направить Губернатору на подпись</option>
        </select>
      </div>
    `;
    deleteBtn = `<button class="auth-btn" style="background: var(--danger); margin-top: 15px; width: 100%;" onclick="window.deleteBill('${id}')">Удалить законопроект</button>`;
  }

  let modal = document.getElementById('legisBillModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'legisBillModal';
    modal.className = 'doc-modal-overlay';
    modal.style.display = 'none';
    modal.style.cssText = 'display:none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); z-index: 9999; justify-content: center; align-items: flex-start; padding: 40px 20px; overflow-y: auto;';
    modal.innerHTML = `<div class="doc-modal-content" style="background: white; width: 800px; max-width: 95vw; padding: 30px; align-items: stretch; position:relative; border-radius:8px;"><button class="btn-close-modal" style="position:absolute; top:-15px; right:-15px; background:var(--danger); color:#fff; border:none; width:40px; height:40px; border-radius:50%; font-size:20px; cursor:pointer; font-weight:bold;" onclick="document.getElementById('legisBillModal').style.display='none'">✖</button><div id="billDetailBody"></div></div>`;
    document.body.appendChild(modal);
  }

  document.getElementById('billDetailBody').innerHTML = `
    <h2 style="color: var(--primary-blue); margin-bottom: 10px; font-size: 20px;">Законопроект № ${bill.billNumber || '___'} от ${dateStr}</h2>
    <div class="card" style="box-shadow: none; border: 1px solid var(--border-color); padding: 20px;">
      <h3 style="font-size: 16px; margin-bottom: 15px;">${bill.title}</h3>
      
      <div style="font-size: 13px; color: var(--text-gray); margin-bottom: 5px;">Субъект права: <strong>${bill.initiator || 'Депутат'}</strong></div>
      <div style="font-size: 13px; color: var(--text-gray); margin-bottom: 5px;">Профильный комитет: <strong>${bill.mainCommittee || 'Не указан'}</strong></div>
      <div style="font-size: 13px; color: var(--text-gray);">Комитеты-соисполнители: <strong>${bill.coCommittees || 'Не указаны'}</strong></div>

      ${timelineHtml}
      
      <h4 style="margin-bottom: 15px;">Документы проекта по стадиям</h4>
      <div style="border: 1px solid var(--border-color); border-radius: 4px;">
        <div style="padding: 15px; border-bottom: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center;">
          <span>Текст законопроекта</span>
          <button class="btn-view" onclick="window.viewBillPart('${id}', 'text')">Посмотреть</button>
        </div>
        <div style="padding: 15px; border-bottom: 1px solid var(--border-color); display: flex; justify-content: space-between; align-items: center;">
          <span>Пояснительная записка</span>
          <button class="btn-view" onclick="window.viewBillPart('${id}', 'note')">Посмотреть</button>
        </div>
        <div style="padding: 15px; display: flex; justify-content: space-between; align-items: center;">
          <span>Финансово-экономическое обоснование</span>
          <button class="btn-view" onclick="window.viewBillPart('${id}', 'fin')">Посмотреть</button>
        </div>
      </div>

      ${statusSelect}
      ${deleteBtn}
    </div>
  `;

  modal.style.display = 'flex';
};

window.deleteBill = async function(id) {
  const bill = legisDocumentsData[id];
  const isAdmin = currentUser && currentUser.role === 'admin';
  if (!bill || (!isAdmin && (!canManageLegislature() || bill.status === 'Принят закон'))) {
    alert('Удалять законопроекты может администратор. Принятые законы доступны для удаления только администратору.');
    return;
  }
  if (!confirm('Вы уверены, что хотите полностью удалить этот законопроект?')) return;
  try {
    await remove(ref(db, 'legislature/documents/' + id));
    document.getElementById('legisBillModal').style.display = 'none';
    renderLegisBills();
    renderLegisCabinet();
  } catch(e) { alert(e.message); }
};

window.changeBillStatus = async function(id, newStatus) {
  if (!canManageLegislature()) { alert('Изменять этапы законопроекта могут только Председатель или Заместитель председателя Законодательного Собрания.'); return; }
  const existingBill = legisDocumentsData[id];
  if (existingBill && existingBill.status === 'Принят закон') { alert('Подписанный Губернатором законопроект нельзя вернуть на предыдущую стадию.'); return; }
  const allowedStages = ['Внесение', '1 чтение', '2 чтение', 'На подписи губернатора'];
  if (!allowedStages.includes(newStatus)) { alert('Окончательный статус присваивается после подписи Губернатора.'); return; }
  try {
    const changes = { status: newStatus, statusUpdatedAt: Date.now(), statusUpdatedBy: currentUser.uid };
    if (newStatus === 'На подписи губернатора') {
      changes.submittedToGovernorAt = Date.now();
      changes.submittedToGovernorBy = currentUser.uid;
      changes.submittedToGovernorName = currentUser.name;
    }
    await update(ref(db, 'legislature/documents/' + id), changes);
    openBillDetails(id);
    renderLegisBills();
  } catch(e) { alert(e.message); }
};

window.viewBillPart = function(id, part) {
  const doc = legisDocumentsData[id];
  if (!doc) return;
  
  let html = '';
  if (part === 'text') html = doc.htmlText || (doc.html ? 'Документ сохранен в старом формате' : '');
  if (part === 'note') html = doc.htmlNote || '';
  if (part === 'fin') html = doc.htmlFin || '';

  if (!html) { alert('Этот раздел не был сохранен (возможно, законопроект создан в старом формате).'); return; }

  document.getElementById('legisBillModal').style.display = 'none';
  
  let modal = document.getElementById('legisDocModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'legisDocModal';
    modal.className = 'doc-modal-overlay';
    modal.style.display = 'none';
    modal.style.cssText = 'display:none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); z-index: 9999; justify-content: center; align-items: flex-start; padding: 40px 20px; overflow-y: auto;';
    
    modal.innerHTML = `
      <div class="doc-modal-content" style="position:relative; background:#ccc; padding:20px; border-radius:8px; display:flex; flex-direction:column; align-items:center;">
        <button class="btn-close-modal" style="position:absolute; top:-15px; right:-15px; background:var(--danger); color:#fff; border:none; width:40px; height:40px; border-radius:50%; font-size:20px; cursor:pointer; font-weight:bold; box-shadow:0 2px 5px rgba(0,0,0,0.3); z-index:10000;" onclick="document.getElementById('legisDocModal').style.display='none'; document.getElementById('legisBillModal').style.display='flex';">✖</button>
        <div class="a4-page" id="legisDocModalContent" style="background:white; padding:20mm; font-family:'Times New Roman', serif; font-size:14pt; color:#000; box-shadow:0 5px 15px rgba(0,0,0,0.3);"></div>
        <button class="btn-download-modal" style="margin-top:15px; background:var(--accent-blue); color:#fff; border:none; padding:10px 20px; border-radius:4px; font-size:15px; font-weight:bold; cursor:pointer;" onclick="window.downloadLegisDoc()">Скачать в JPG</button>
      </div>
    `;
    document.body.appendChild(modal);
  }
  
  document.getElementById('legisDocModalContent').innerHTML = html;
  modal.style.display = 'flex';
};

// --- ЛК ДЕПУТАТА ---
function renderLegisCabinet() {
  const el = document.getElementById('legisSection-cabinet');
  if (!el) return;

  // Динамические опции для селекта
  let typeOptions = `
    <option value="letter">✉ Письмо (запрос)</option>
    <option value="bill">⚖ Законопроект</option>
  `;
  if (canManageLegislature()) {
    typeOptions += `
      <option value="resolution">📜 Постановление</option>
      <option value="order">📋 Распоряжение</option>
    `;
  }

  // Генерация опций для комитетов
  let commOptions = '';
  for (const id in legisCommitteesData) {
    commOptions += `<option value="${legisCommitteesData[id].name}">${legisCommitteesData[id].name}</option>`;
  }

  // Мои документы
  let docsHtml = '';
  const myDocs = Object.entries(legisDocumentsData)
    .filter(([id, doc]) => doc.authorUid === currentUser.uid)
    .sort((a,b) => b[1].date - a[1].date);
    
  if (myDocs.length > 0) {
    myDocs.forEach(([id, doc]) => {
      const dateStr = new Date(doc.date).toLocaleDateString('ru-RU');
      docsHtml += `
        <div class="file-card" style="margin-bottom: 10px;">
          <div class="file-card-info">
            <h4>${doc.title}</h4>
            <p>${doc.type} • от ${dateStr} • Статус: <strong>${doc.status || 'Нет'}</strong></p>
          </div>
          <div class="file-actions">
            <button class="btn-view" onclick="${doc.type === 'Законопроект' ? `window.openBillDetails('${id}')` : `window.openLegisDocModal('${id}')`}">Смотреть</button>
          </div>
        </div>
      `;
    });
  } else {
    docsHtml = '<p style="color: var(--text-gray);">Вы еще не создавали документов.</p>';
  }

  // История заседаний
  let historyHtml = '';
  const myHistory = Object.entries(legisHistoryData)
    .filter(([id, meet]) => meet.attendance && meet.attendance[currentUser.uid])
    .sort((a,b) => b[1].date - a[1].date);
  if (myHistory.length > 0) {
    historyHtml = `<table class="admin-table"><thead><tr><th>Дата</th><th>Тема заседания</th></tr></thead><tbody>`;
    myHistory.forEach(([id, meet]) => {
      historyHtml += `<tr><td>${new Date(meet.date).toLocaleDateString('ru-RU')}</td><td>${meet.topic}</td></tr>`;
    });
    historyHtml += `</tbody></table>`;
  } else {
    historyHtml = '<p style="color: var(--text-gray);">Вы пока не участвовали в заседаниях.</p>';
  }

  el.innerHTML = `
    <div class="personnel-layout">
      <!-- Форма создания -->
      <div class="card" style="border-top-color: var(--success);">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
          <h3 style="margin:0;">Создать документ</h3>
          <select id="docTypeSwitcher" onchange="window.switchDocTypeUI(this.value)" style="width:auto; padding:8px;">
            ${typeOptions}
          </select>
        </div>

        <!-- Форма Письма -->
        <div id="form-letter" style="display: block;">
          <div class="form-group">
            <label>Кому адресовано</label>
            <input type="text" id="legisDocRecipient" placeholder="В Правительство Нижегородской области">
          </div>
          <div class="form-group">
            <label>Дата</label>
            <input type="text" id="legisDocDate" value="${new Date().toLocaleDateString('ru-RU')}">
          </div>
          <div class="form-group">
            <label>Исходящий номер</label>
            <input type="text" id="legisDocNumber" placeholder="105">
          </div>
          <div class="form-group">
            <label>Заголовок</label>
            <input type="text" id="legisDocTitle" placeholder="О предоставлении информации...">
          </div>
          <div class="form-group">
            <label>Текст</label>
            <textarea id="legisDocBody" rows="6" placeholder="Правительством Нижегородской области..."></textarea>
          </div>
        </div>

        <!-- Форма Законопроекта -->
        <div id="form-bill" style="display: none;">
          <div class="form-group">
            <label>Название законопроекта (Заголовок)</label>
            <input type="text" id="billTitle" placeholder="О внесении изменений в Закон Нижегородской области...">
          </div>
          <div class="form-group">
            <label>Номер законопроекта</label>
            <input type="text" id="billNumber" placeholder="105-8">
          </div>
          <div class="form-group">
            <label>Профильный комитет</label>
            <select id="billMainCommittee">
              <option value="">-- Выберите --</option>
              ${commOptions}
            </select>
          </div>
          <div class="form-group">
            <label>Комитеты-соисполнители (Удерживайте Ctrl/Cmd для выбора нескольких)</label>
            <select id="billCoCommittees" multiple style="height: 100px; padding: 5px;">
              ${commOptions}
            </select>
          </div>
          <div class="form-group">
            <label>Текст Закона (Статьи)</label>
            <textarea id="billText" rows="6" placeholder="Статья 1. Внести в Закон...&#10;Статья 2. Настоящий Закон вступает в силу..."></textarea>
          </div>
          <div class="form-group">
            <label>Пояснительная записка</label>
            <textarea id="billNote" rows="5" placeholder="Подготовка проекта закона обусловлена необходимостью..."></textarea>
          </div>
          <div class="form-group">
            <label>Финансово-экономическое обоснование</label>
            <textarea id="billFin" rows="5" placeholder="Реализация проекта закона не потребует дополнительных расходов..."></textarea>
          </div>
        </div>

        <!-- Форма Постановления / Распоряжения -->
        <div id="form-decree" style="display: none;">
          <div class="form-group">
            <label>Заголовок (О чем документ)</label>
            <input type="text" id="decreeTitle" placeholder="Об объявлении дополнительных выборов...">
          </div>
          <div class="form-group">
            <label>Текст документа</label>
            <textarea id="decreeBody" rows="10" placeholder="В соответствии со статьей 10 Федерального закона..."></textarea>
          </div>
          <div class="form-group">
            <label>Дата</label>
            <input type="text" id="decreeDate" value="${new Date().toLocaleDateString('ru-RU')}">
          </div>
          <div class="form-group">
            <label>Номер документа</label>
            <input type="text" id="decreeNumber" placeholder="27/10п">
          </div>
        </div>

        <button class="auth-submit" onclick="window.previewLegisDoc()" style="margin-bottom: 10px;">Сформировать бланк</button>
        <button class="auth-submit" id="btnPublishLegisDoc" onclick="window.publishLegisDoc()" style="background: var(--success); display: none;">Опубликовать</button>
      </div>

      <!-- Правая колонка: Предпросмотр и списки -->
      <div>
        <div class="a4-wrapper" style="margin-bottom: 20px; background: #555; overflow-x: auto;">
          <div class="a4-page" id="legisDocPreview" style="font-family: 'Times New Roman', Times, serif; padding: 20mm; font-size: 14pt; color: #000; background: white; min-width: 210mm;">
            <div style="text-align: center; color: #999; margin-top: 100px; font-family: sans-serif; font-size: 12pt;">
              Заполните форму и нажмите «Сформировать бланк»
            </div>
          </div>
        </div>
        
        <h3 style="margin-bottom: 15px; color: var(--primary-blue);">Мои документы</h3>
        ${docsHtml}

        <h3 style="margin: 30px 0 15px 0; color: var(--primary-blue);">История заседаний (где я был)</h3>
        <div class="admin-table-wrapper">${historyHtml}</div>
      </div>
    </div>
  `;
}

window.switchDocTypeUI = function(type) {
  currentDocTypeUI = type;
  document.getElementById('form-letter').style.display = type === 'letter' ? 'block' : 'none';
  document.getElementById('form-bill').style.display = type === 'bill' ? 'block' : 'none';
  document.getElementById('form-decree').style.display = (type === 'resolution' || type === 'order') ? 'block' : 'none';
  document.getElementById('legisDocPreview').innerHTML = '<div style="text-align: center; color: #999; margin-top: 100px; font-family: sans-serif; font-size: 12pt;">Заполните форму и нажмите «Сформировать бланк»</div>';
  document.getElementById('btnPublishLegisDoc').style.display = 'none';
};

// Генерация бланка
window.previewLegisDoc = function() {
  // Компактный блок ЭП
  const epBlock = currentUser.signature ? `
    <div class="ep-block" style="border: 2px solid #000; border-radius: 4px; padding: 6px 10px; font-family: Arial, sans-serif; font-size: 7pt; background: #fff; color: #000; display: inline-block; text-align: left; width: 320px;">
      <div class="ep-header" style="display:flex; align-items:center; gap:5px; margin-bottom: 2px;">
        <div class="ep-icon" style="width:24px; height:24px; display:flex; align-items:center; justify-content:center;"><img src="logo.png" style="max-height:100%; max-width:100%; filter: grayscale(100%) contrast(200%);"></div>
        <div class="ep-text-top" style="font-size: 6pt; line-height: 1.1;">Подлинник электронного документа,<br>подписанного ЭП, хранится в системе ЭДО</div>
      </div>
      <div class="ep-black-bar" style="background: #000; color: #fff; text-align: center; padding: 1px; font-weight: bold; font-size: 6.5pt; letter-spacing: 1px; margin: 2px 0;">СВЕДЕНИЯ О СЕРТИФИКАТЕ ЭП</div>
      <div class="ep-details" style="font-size: 6pt; line-height: 1.2;">
        <strong>Сертификат:</strong> ${currentUser.signature.certId}<br>
        <strong>Кому выдан:</strong> ${currentUser.signature.owner}<br>
        <strong>Действителен:</strong> с ${currentUser.signature.validFrom} до ${currentUser.signature.validTo}
      </div>
    </div>
  ` : '<p style="font-size:8pt; color:red;">(ЭП не создана)</p>';

  if (currentDocTypeUI === 'letter') {
    const recipient = document.getElementById('legisDocRecipient').value;
    const dateInput = document.getElementById('legisDocDate').value;
    const number = document.getElementById('legisDocNumber').value || '___';
    const title = document.getElementById('legisDocTitle').value;
    const body = document.getElementById('legisDocBody').value;

    if (!title || !body) { alert('Заполните заголовок и текст'); return; }

    let sigTitle = "Депутат";
    if (currentUser.position === 'Председатель') sigTitle = "Председатель";
    else if (currentUser.position === 'Заместитель председателя') sigTitle = "Заместитель Председателя";

    let nameHtml = currentUser.name.trim();
    const parts = nameHtml.split(/\s+/);
    if (parts.length >= 3) nameHtml = `${parts[0]} ${parts[1][0]}.${parts[2][0]}.`;
    else if (parts.length === 2) nameHtml = `${parts[0]} ${parts[1][0]}.`;

    const bodyHtml = body.split('\n').map(p => `<p style="text-indent: 1.25cm; text-align: justify; margin-bottom: 10px; color: #000;">${p.trim()}</p>`).join('');
    let recipientHtml = recipient ? `<div style="text-align: right; width: 50%; font-size: 12pt; color: #000;">${recipient.replace(/\n/g, '<br>')}</div>` : '<div></div>';

    const html = `
      <div style="text-align: center; margin-bottom: 20px; color: #000;">
        <img src="coat.png" style="height: 80px; margin-bottom: 10px;"><br>
        <div style="font-size: 12pt; font-weight: bold;">ЗАКОНОДАТЕЛЬНОЕ СОБРАНИЕ НИЖЕГОРОДСКОЙ ОБЛАСТИ</div>
        <div style="font-size: 10pt; font-weight: bold; margin-bottom: 15px;">ТРЕТЬЕГО СОЗЫВА</div>
        <div style="font-size: 16pt; font-weight: bold; margin-bottom: 5px;">${sigTitle.toUpperCase()}<br>ЗАКОНОДАТЕЛЬНОГО СОБРАНИЯ</div>
        <div style="font-size: 14pt; font-weight: bold;">${currentUser.name}</div>
      </div>
      <hr style="border-top: 2px solid #000; margin-bottom: 15px;">
      <div style="display: flex; justify-content: space-between; font-size: 10pt; margin-bottom: 20px; color: #000;">
        <div>г. Южный, ул. Карла Маркса, д. 2, 603082<br>тел.: (831) 419-60-60, 419-38-25 (факс)</div>
        ${recipientHtml}
      </div>
      <div style="display:flex; justify-content:space-between; margin: 20px 0; font-size: 12pt; color: #000;">
        <div>${dateInput} № ${number}</div>
        <div>На № _______ от _________</div>
      </div>
      
      <div style="text-align: center; font-weight: bold; font-size: 14pt; margin-bottom: 20px; color: #000;">${title}</div>
      <div style="font-size: 14pt; line-height: 1.5; margin-bottom: 30px; color: #000;">${bodyHtml}</div>
      
      <div style="margin-top: 40px; display: flex; justify-content: space-between; align-items: center; gap: 15px; color: #000;">
        <div style="font-size: 11pt; line-height: 1.3; width: 25%;">
          С уважением,<br>${sigTitle} Заксобрания<br>Нижегородской области
        </div>
        <div style="width: 45%; display: flex; justify-content: center;">${epBlock}</div>
        <div style="font-size: 12pt; font-weight: bold; width: 30%; text-align: right;">${nameHtml}</div>
      </div>
      
      <div style="position: absolute; bottom: 10mm; left: 0; width: 100%; text-align: center; font-size: 9pt; color: #999; font-family: Arial, sans-serif;">Отношения к реальной жизни не имеет.</div>
    `;
    document.getElementById('legisDocPreview').innerHTML = html;
    document.getElementById('btnPublishLegisDoc').style.display = 'block';
  } 
  else if (currentDocTypeUI === 'bill') {
    const title = document.getElementById('billTitle').value;
    const billNumber = document.getElementById('billNumber').value || '___';
    const text = document.getElementById('billText').value;
    const note = document.getElementById('billNote').value;
    const fin = document.getElementById('billFin').value;

    if (!title || !text || !note || !fin) { alert('Заполните все поля законопроекта'); return; }

    let initiativeText = "Внесен депутатом Законодательного Собрания";
    if (currentUser.position === 'Председатель') initiativeText = "Внесен Председателем Законодательного Собрания";
    else if (currentUser.position === 'Заместитель председателя') initiativeText = "Внесен Заместителем Председателя Законодательного Собрания";

    const formattedText = text.split('\n').map(p => `<p style="text-indent: 1.25cm; text-align: justify; margin-bottom: 10px; color: #000;">${p.trim()}</p>`).join('');
    const formattedNote = note.split('\n').map(p => `<p style="text-indent: 1.25cm; text-align: justify; margin-bottom: 10px; color: #000;">${p.trim()}</p>`).join('');
    const formattedFin = fin.split('\n').map(p => `<p style="text-indent: 1.25cm; text-align: justify; margin-bottom: 10px; color: #000;">${p.trim()}</p>`).join('');

    // СОХРАНЯЕМ ЧАСТИ ОТДЕЛЬНО
    currentBillParts.text = `
      <div class="a4-page" style="position: relative; width: 100%; height: 100%; box-sizing: border-box; background: white; color: #000;">
        <div style="text-align: right; font-size: 11pt; line-height: 1.2; margin-bottom: 50px;">
          ${initiativeText}<br>${currentUser.name}<br>Проект № ${billNumber}
        </div>
        <div style="text-align: center; margin-bottom: 20px;">
          <div style="font-size: 14pt; font-weight: bold; letter-spacing: 1px;">НИЖЕГОРОДСКАЯ ОБЛАСТЬ</div>
          <div style="font-size: 24pt; font-weight: bold; letter-spacing: 5px; margin: 15px 0;">З А К О Н</div>
          <div style="font-size: 14pt; font-weight: bold; text-transform: uppercase; margin-bottom: 30px;">${title}</div>
        </div>
        <div style="display:flex; justify-content:space-between; font-size: 12pt; margin-bottom: 40px; padding: 0 10%;">
          <div>Принят Законодательным Собранием</div>
          <div>«___» _________ 2026 года</div>
        </div>
        <div style="font-size: 14pt; line-height: 1.5; text-align: justify; flex-grow: 1;">
          ${formattedText}
        </div>
        <div style="margin-top: 60px; display: flex; justify-content: space-between; align-items: flex-end;">
          <div style="font-size: 12pt; line-height: 1.2;">Губернатор<br>Нижегородской области</div>
          <div style="font-size: 12pt; font-weight: bold;">И.В. Шаповал</div>
        </div>
        <div style="margin-top: 30px; font-size: 12pt;">г. Южный<br>«___» _________ 2026 года<br>№ ____</div>
      </div>
    `;

    currentBillParts.note = `
      <div class="a4-page" style="position: relative; width: 100%; height: 100%; box-sizing: border-box; background: white; color: #000;">
        <div style="text-align: center; margin-bottom: 30px;">
          <div style="font-size: 14pt; font-weight: bold; margin-bottom: 20px;">ПОЯСНИТЕЛЬНАЯ ЗАПИСКА</div>
          <div style="font-size: 12pt;">к проекту закона Нижегородской области «${title}»</div>
        </div>
        <div style="font-size: 14pt; line-height: 1.5; text-align: justify;">
          ${formattedNote}
        </div>
      </div>
    `;

    currentBillParts.fin = `
      <div class="a4-page" style="position: relative; width: 100%; height: 100%; box-sizing: border-box; background: white; color: #000;">
        <div style="text-align: center; margin-bottom: 30px;">
          <div style="font-size: 14pt; font-weight: bold; margin-bottom: 20px;">ФИНАНСОВО-ЭКОНОМИЧЕСКОЕ ОБОСНОВАНИЕ</div>
          <div style="font-size: 12pt;">проекта закона Нижегородской области «${title}»</div>
        </div>
        <div style="font-size: 14pt; line-height: 1.5; text-align: justify;">
          ${formattedFin}
        </div>
      </div>
    `;

    const html = currentBillParts.text + currentBillParts.note + currentBillParts.fin;

    document.getElementById('legisDocPreview').innerHTML = html;
    document.getElementById('btnPublishLegisDoc').style.display = 'block';
  }
  else {
    // ПОСТАНОВЛЕНИЕ / РАСПОРЯЖЕНИЕ
    const title = document.getElementById('decreeTitle').value;
    const body = document.getElementById('decreeBody').value;
    const dateInput = document.getElementById('decreeDate').value;
    const number = document.getElementById('decreeNumber').value || '___';

    if (!title || !body) { alert('Заполните заголовок и текст'); return; }

    let sigTitle = "Председатель<br>Законодательного Собрания";
    let nameHtml = currentUser.name.trim();
    const parts = nameHtml.split(/\s+/);
    if (parts.length >= 3) nameHtml = `${parts[1][0]}.${parts[2][0]}. ${parts[0]}`; // И.О. Фамилия
    else if (parts.length === 2) nameHtml = `${parts[1][0]}. ${parts[0]}`;

    if (currentUser.position === 'Заместитель председателя') {
       sigTitle = "Заместитель Председателя<br>Законодательного Собрания";
    }

    const headerType = currentDocTypeUI === 'resolution' ? 'ПОСТАНОВЛЕНИЕ' : 'РАСПОРЯЖЕНИЕ';
    const bodyHtml = body.split('\n').map(p => `<p style="text-indent: 1.25cm; text-align: justify; margin-bottom: 15px; color: #000;">${p.trim()}</p>`).join('');

    const html = `
      <div style="text-align: center; margin-bottom: 40px; color: #000;">
        <img src="coat.png" style="height: 90px; margin-bottom: 20px;"><br>
        <div style="font-size: 14pt; font-weight: bold; text-transform: uppercase;">ЗАКОНОДАТЕЛЬНОЕ СОБРАНИЕ НИЖЕГОРОДСКОЙ ОБЛАСТИ</div>
      </div>
      
      <div style="text-align: center; font-weight: bold; font-size: 18pt; margin-bottom: 40px; color: #000;">
        ${headerType}
      </div>

      <div style="font-size: 14pt; font-weight: bold; margin-bottom: 30px; padding-left: 40px; color: #000;">
        ${title}
      </div>

      <div style="font-size: 14pt; line-height: 1.6; text-align: justify; color: #000;">
        ${bodyHtml}
      </div>

      <!-- БЛОК ПОДПИСИ (ПО РЕФЕРЕНСУ) -->
      <div style="margin-top: 60px; display: flex; justify-content: space-between; align-items: center; color: #000;">
        <div style="font-size: 12pt; line-height: 1.3; text-align: center; width: 30%;">
          ${sigTitle}
        </div>
        
        <div style="width: 40%; display: flex; justify-content: center;">
          ${epBlock}
        </div>

        <div style="font-size: 12pt; font-weight: bold; width: 30%; text-align: center;">
          ${nameHtml}
        </div>
      </div>

      <div style="margin-top: 60px; font-size: 12pt; color: #000; line-height: 1.5;">
        г. Южный<br>
        ${dateInput}<br>
        № ${number}
      </div>

      <div style="position: absolute; bottom: 10mm; left: 0; width: 100%; text-align: center; font-size: 10pt; color: #999; font-family: Arial, sans-serif;">
        Не является официальным документом игровой сервер Motion Project
      </div>
    `;
    document.getElementById('legisDocPreview').innerHTML = html;
    document.getElementById('btnPublishLegisDoc').style.display = 'block';
  }
};

window.publishLegisDoc = async function() {
  let title = '';
  let type = '';
  
  if (currentDocTypeUI === 'letter') {
    type = 'Письмо (запрос)';
    title = document.getElementById('legisDocTitle').value;
  } else if (currentDocTypeUI === 'bill') {
    type = 'Законопроект';
    title = document.getElementById('billTitle').value;
  } else if (currentDocTypeUI === 'resolution') {
    type = 'Постановление';
    title = document.getElementById('decreeTitle').value;
  } else if (currentDocTypeUI === 'order') {
    type = 'Распоряжение';
    title = document.getElementById('decreeTitle').value;
  }
  
  const htmlContent = document.getElementById('legisDocPreview').innerHTML;

  try {
    if (type === 'Законопроект') {
      const billNumber = document.getElementById('billNumber').value || '___';
      const mainCommittee = document.getElementById('billMainCommittee').value;
      const coCommsSelect = document.getElementById('billCoCommittees');
      const coCommittees = Array.from(coCommsSelect.selectedOptions).map(opt => opt.value).join(', ');

      let initiativeText = "Внесен депутатом Законодательного Собрания";
      if (currentUser.position === 'Председатель') initiativeText = "Внесен Председателем Законодательного Собрания";
      else if (currentUser.position === 'Заместитель председателя') initiativeText = "Внесен Заместителем Председателя Законодательного Собрания";

      await push(ref(db, 'legislature/documents'), {
        title: title,
        type: type,
        html: htmlContent,
        htmlText: currentBillParts.text,
        htmlNote: currentBillParts.note,
        htmlFin: currentBillParts.fin,
        date: Date.now(),
        author: currentUser.name,
        authorUid: currentUser.uid,
        status: 'Внесение',
        billNumber: billNumber,
        initiator: initiativeText,
        mainCommittee: mainCommittee,
        coCommittees: coCommittees
      });
    } else {
      // Письма и Постановления
      await push(ref(db, 'legislature/documents'), {
        title: title,
        type: type,
        html: htmlContent,
        date: Date.now(),
        author: currentUser.name,
        authorUid: currentUser.uid
      });
    }

    alert('Документ успешно опубликован!');
    document.getElementById('btnPublishLegisDoc').style.display = 'none';
    document.getElementById('legisDocPreview').innerHTML = '<div style="text-align: center; color: #999; margin-top: 100px; font-family: sans-serif; font-size: 12pt;">Заполните форму и нажмите «Сформировать бланк»</div>';
  } catch(e) { alert('Ошибка: ' + e.message); }
};

window.openLegisDocModal = function(id) {
  const doc = legisDocumentsData[id];
  if (!doc) return;
  
  let modal = document.getElementById('legisDocModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'legisDocModal';
    modal.className = 'doc-modal-overlay';
    modal.style.display = 'none';
    modal.style.cssText = 'display:none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); z-index: 9999; justify-content: center; align-items: flex-start; padding: 40px 20px; overflow-y: auto;';
    
    modal.innerHTML = `
      <div class="doc-modal-content" style="position:relative; background:#ccc; padding:20px; border-radius:8px; display:flex; flex-direction:column; align-items:center;">
        <button class="btn-close-modal" style="position:absolute; top:-15px; right:-15px; background:var(--danger); color:#fff; border:none; width:40px; height:40px; border-radius:50%; font-size:20px; cursor:pointer; font-weight:bold; box-shadow:0 2px 5px rgba(0,0,0,0.3); z-index:10000;" onclick="document.getElementById('legisDocModal').style.display='none'">✖</button>
        <div class="a4-page" id="legisDocModalContent" style="background:white; padding:20mm; font-family:'Times New Roman', serif; font-size:14pt; color:#000; box-shadow:0 5px 15px rgba(0,0,0,0.3);"></div>
        <button class="btn-download-modal" style="margin-top:15px; background:var(--accent-blue); color:#fff; border:none; padding:10px 20px; border-radius:4px; font-size:15px; font-weight:bold; cursor:pointer;" onclick="window.downloadLegisDoc()">Скачать в JPG</button>
      </div>
    `;
    document.body.appendChild(modal);
  }
  
  document.getElementById('legisDocModalContent').innerHTML = doc.html;
  modal.style.display = 'flex';
};

window.downloadLegisDoc = function() {
  const element = document.getElementById('legisDocModalContent');
  html2canvas(element, { scale: 2, useCORS: true }).then(canvas => {
    const link = document.createElement('a');
    link.download = `Документ_ЗС_${new Date().getTime()}.jpg`;
    link.href = canvas.toDataURL('image/jpeg', 0.9);
    link.click();
  });
};

// --- ЗАСЕДАНИЕ ЗСНО ---
function renderLegisMeeting() {
  const el = document.getElementById('legisSection-meeting');
  if (!el) return;

  const isChairman = canManageLegislature();
  
  if (viewingArchiveMode) {
    renderMeetingArchive();
    return;
  }

  if (editingArchiveId) {
    renderEditArchiveForm();
    return;
  }

  if (meetingData.status === 'idle') {
    el.innerHTML = `
      <div class="grid-3">
        <div class="card" style="text-align: center; padding: 50px;">
          <h3 style="color: var(--text-gray); margin-bottom: 20px;">Заседание не начато</h3>
          ${isChairman ? `
            <div class="form-group" style="max-width: 400px; margin: 0 auto 20px;">
              <input type="text" id="meetTopicInput" placeholder="Тема заседания..." style="text-align:center;">
            </div>
            <button class="auth-submit" onclick="window.startMeeting()" style="width: auto; padding: 12px 40px;">Начать заседание</button>
          ` : '<p>Ожидайте начала заседания Председателем.</p>'}
        </div>

        <div class="card" style="text-align: center; padding: 50px; border-top-color: var(--primary-blue);">
          <h3 style="color: var(--primary-blue); margin-bottom: 20px;">История заседаний</h3>
          <p style="color: var(--text-gray); margin-bottom: 20px;">Просмотр протоколов, результатов голосований и присутствующих.</p>
          <button class="auth-btn" onclick="window.openMeetingArchive()" style="background: var(--primary-blue); padding: 12px 40px;">📁 Открыть архив</button>
        </div>
      </div>
    `;
    return;
  }

  const isPresent = meetingData.attendance && meetingData.attendance[currentUser.uid];
  const myVote = meetingData.votes && meetingData.votes[currentUser.uid];
  
  let presentCount = meetingData.attendance ? Object.keys(meetingData.attendance).length : 0;
  let totalDeputies = Object.keys(legisDeputiesData).length;

  let html = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 20px;">
      <div>
        <h3 style="color: var(--primary-blue); margin: 0;">Тема: ${meetingData.topic}</h3>
        <p style="margin: 5px 0 0 0; color: var(--text-gray);">Присутствует: <strong>${presentCount} из ${totalDeputies}</strong> депутатов</p>
      </div>
      ${isChairman ? `<button class="auth-btn" style="background: var(--danger);" onclick="window.endMeeting()">Завершить заседание</button>` : ''}
    </div>
  `;

  let agendaHtml = '';
  if (Object.keys(meetingData.agenda || {}).length > 0) {
    agendaHtml += '<div class="card" style="margin-bottom: 20px; border-left: 4px solid var(--primary-blue);"><h4>Повестка дня:</h4><ul style="list-style:none; padding-left:0; margin-top:10px;">';
    for (const [id, item] of Object.entries(meetingData.agenda)) {
      const isChecked = item.done ? 'checked' : '';
      const textStyle = item.done ? 'text-decoration: line-through; color: #999;' : '';
      const checkbox = isChairman 
          ? `<input type="checkbox" ${isChecked} onchange="window.toggleAgendaItem('${id}', this.checked)" style="margin-right:10px; transform: scale(1.3); cursor:pointer;">`
          : (item.done ? '✅ ' : '⏳ ');
      
      agendaHtml += `<li style="padding: 5px 0; ${textStyle} display:flex; align-items:center;">${checkbox} ${item.text}</li>`;
    }
    agendaHtml += '</ul></div>';
  }

  let attendanceHtml = '';
  if (meetingData.status === 'active') {
    attendanceHtml = `
      <div class="card" style="border-left: 4px solid var(--primary-blue); margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center;">
        <div>
          <h4 style="margin: 0;">Ваше присутствие</h4>
          <p style="margin: 5px 0 0 0; font-size: 13px; color: var(--text-gray);">Отметьтесь, чтобы участвовать в голосовании.</p>
        </div>
        <button class="auth-btn" style="${isPresent ? 'background: var(--success);' : 'background: #ccc; color: #333;'}" onclick="window.toggleAttendance()">
          ${isPresent ? '✓ Вы присутствуете' : 'Отметиться на заседании'}
        </button>
      </div>
    `;
  }

  let votingHtml = '';
  if (meetingData.status === 'voting') {
    votingHtml = `
      <div class="card" style="border-top: 4px solid #8e44ad; background: #fdfafc; margin-bottom: 20px;">
        <h3 style="color: #8e44ad; text-align: center; margin-bottom: 10px;">ИДЕТ ГОЛОСОВАНИЕ</h3>
        <p style="text-align: center; font-size: 16px; font-weight: bold; margin-bottom: 20px;">Вопрос: ${meetingData.currentBill}</p>
        ${!isPresent ? '<p style="text-align:center; color:var(--danger);">Вы не отметились на заседании и не можете голосовать.</p>' : `
          <div style="display: flex; justify-content: center; gap: 20px; margin-bottom: 30px;">
            <button class="auth-submit" style="background: var(--success); width: 150px; ${myVote === 'for' ? 'border: 3px solid #000;' : ''}" onclick="window.castVote('for')">ЗА</button>
            <button class="auth-submit" style="background: var(--danger); width: 150px; ${myVote === 'against' ? 'border: 3px solid #000;' : ''}" onclick="window.castVote('against')">ПРОТИВ</button>
            <button class="auth-submit" style="background: #7f8c8d; width: 150px; ${myVote === 'abstain' ? 'border: 3px solid #000;' : ''}" onclick="window.castVote('abstain')">ВОЗДЕРЖАЛСЯ</button>
          </div>
        `}
        <div style="display: flex; justify-content: center; gap: 40px; font-size: 18px; font-weight: bold;">
          <div style="color: var(--success);">За: ${Object.values(meetingData.votes || {}).filter(v => v === 'for').length}</div>
          <div style="color: var(--danger);">Против: ${Object.values(meetingData.votes || {}).filter(v => v === 'against').length}</div>
          <div style="color: #7f8c8d;">Воздержались: ${Object.values(meetingData.votes || {}).filter(v => v === 'abstain').length}</div>
        </div>
      </div>
    `;
  }

  let processedHtml = '';
  if (Object.keys(meetingData.processedBills || {}).length > 0) {
    processedHtml += '<div class="card" style="margin-top: 20px;"><h4>Рассмотренные вопросы:</h4><div class="admin-table-wrapper" style="margin-top:10px;"><table class="admin-table"><thead><tr><th>Вопрос</th><th>За</th><th>Против</th><th>Воздерж.</th><th>Результат</th></tr></thead><tbody>';
    for (const [id, bill] of Object.entries(meetingData.processedBills)) {
      const resColor = bill.result === 'Принят' ? 'var(--success)' : 'var(--danger)';
      processedHtml += `<tr><td><strong>${bill.text}</strong></td><td>${bill.for}</td><td>${bill.against}</td><td>${bill.abstain}</td><td style="color: ${resColor}; font-weight: bold;">${bill.result}</td></tr>`;
    }
    processedHtml += '</tbody></table></div></div>';
  }

  let chairmanPanel = '';
  if (isChairman) {
    chairmanPanel = `
      <div class="grid-3" style="margin-top: 30px;">
        <div class="card" style="border-top: 3px solid var(--primary-blue);">
          <h4>Добавить в повестку</h4>
          <div class="form-group" style="margin-top:15px;">
            <input type="text" id="meetAgendaInput" placeholder="Вопрос для обсуждения...">
          </div>
          <button class="auth-btn" onclick="window.addAgendaItem()" style="width:100%;">Добавить вопрос</button>
        </div>

        <div class="card" style="border-top: 3px solid var(--gold);">
          <h4>Голосование</h4>
          ${meetingData.status === 'active' ? `
            <div class="form-group" style="margin-top: 15px;">
              <input type="text" id="meetBillInput" placeholder="Вопрос на голосование...">
            </div>
            <button class="auth-btn" style="background: #8e44ad; color: white; width:100%;" onclick="window.startVoting()">Начать голосование</button>
          ` : `
            <p style="margin: 15px 0; color: var(--text-gray);">Голосование запущено. Ожидайте результатов.</p>
            <button class="auth-btn" style="background: var(--success); width:100%;" onclick="window.finishVoting()">Завершить голосование</button>
          `}
        </div>

        <div class="card" style="border-top: 3px solid #2c3e50; grid-column: 1 / -1;">
          <h4>Протокол заседания</h4>
          <div class="form-group" style="margin-top:15px;">
            <textarea id="meetProtocolInput" rows="4" placeholder="Введите основные решения и текст протокола...">${meetingData.protocol || ''}</textarea>
          </div>
          <button class="auth-btn" onclick="window.saveProtocol()" style="width:200px;">Сохранить протокол</button>
        </div>
      </div>
    `;
  }

  el.innerHTML = html + agendaHtml + attendanceHtml + votingHtml + processedHtml + chairmanPanel;
}

window.openMeetingArchive = function() { viewingArchiveMode = true; editingArchiveId = null; renderMeetingArchive(); };
window.closeMeetingArchive = function() { viewingArchiveMode = false; editingArchiveId = null; renderLegisMeeting(); };

function renderMeetingArchive() {
  const el = document.getElementById('legisSection-meeting');
  if (!el) return;
  const isChairman = canManageLegislature();

  let html = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 20px;">
      <h3 style="color: var(--primary-blue); margin: 0;">Архив заседаний</h3>
      <button class="auth-btn" onclick="window.closeMeetingArchive()">← Назад к заседаниям</button>
    </div>
  `;

  const sorted = Object.entries(legisHistoryData).sort((a,b) => b[1].date - a[1].date);
  if (sorted.length === 0) {
    html += '<p style="color: var(--text-gray); text-align:center; padding: 30px;">Архив пуст.</p>';
  } else {
    html += '<div class="grid-3">';
    sorted.forEach(([id, meet]) => {
      const dateStr = new Date(meet.date).toLocaleDateString('ru-RU');
      const presentCount = Object.keys(meet.attendance || {}).length;
      const mgmtBtns = isChairman ? `
        <div style="display:flex; gap:10px; margin-top: 15px; border-top: 1px solid #eee; padding-top: 10px;">
          <button class="btn-edit" onclick="window.editArchiveMeeting('${id}')" style="flex:1;">✎ Ред.</button>
          <button class="btn-del-row" onclick="window.deleteArchiveMeeting('${id}')" style="flex:1; border: 1px solid var(--danger); border-radius:4px;">Удалить</button>
        </div>
      ` : '';
      html += `
        <div class="card" style="border-top-color: var(--primary-blue); display:flex; flex-direction:column;">
          <h4 style="color: var(--primary-blue); margin-bottom: 5px;">${meet.topic}</h4>
          <p style="font-size: 13px; color: var(--text-gray); margin-bottom: 15px;">${dateStr} • Присутствовало: ${presentCount} чел.</p>
          <div style="flex-grow: 1;">
            <div style="background: var(--light-blue); padding: 10px; border-radius: 4px; font-size: 13px; max-height: 100px; overflow-y: auto;">
              <strong>Протокол:</strong><br>${(meet.protocol || 'Протокол не заполнен').replace(/\n/g, '<br>')}
            </div>
          </div>
          <button class="btn-view" style="width:100%; margin-top: 15px;" onclick="window.viewArchiveDetails('${id}')">Подробнее</button>
          ${mgmtBtns}
        </div>
      `;
    });
    html += '</div>';
  }
  el.innerHTML = html;
}

window.viewArchiveDetails = function(id) {
  const meet = legisHistoryData[id];
  if (!meet) return;

  let attendanceNames = Object.keys(meet.attendance || {}).map(uid => allUsersData[uid] ? allUsersData[uid].name : 'Неизвестный');
  let billsHtml = '';
  if (Object.keys(meet.processedBills || {}).length > 0) {
    billsHtml = `<table class="admin-table" style="margin-top:10px;"><thead><tr><th>Вопрос</th><th>За</th><th>Против</th><th>Воздерж.</th><th>Результат</th></tr></thead><tbody>`;
    for (const [bid, b] of Object.entries(meet.processedBills)) {
      billsHtml += `<tr><td>${b.text}</td><td>${b.for}</td><td>${b.against}</td><td>${b.abstain}</td><td style="font-weight:bold; color:${b.result==='Принят'?'var(--success)':'var(--danger)'}">${b.result}</td></tr>`;
    }
    billsHtml += `</tbody></table>`;
  } else { billsHtml = '<p style="color: var(--text-gray);">Голосований не проводилось.</p>'; }

  let agendaHtml = '';
  if (Object.keys(meet.agenda || {}).length > 0) {
    agendaHtml = '<ul style="padding-left: 20px; margin-top: 5px;">';
    for (const [aid, item] of Object.entries(meet.agenda)) { agendaHtml += `<li style="margin-bottom:5px;">${item.done ? '✅' : '⏳'} ${item.text}</li>`; }
    agendaHtml += '</ul>';
  } else { agendaHtml = '<p style="color: var(--text-gray);">Повестка пуста.</p>'; }

  let modal = document.getElementById('legisArchiveModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'legisArchiveModal';
    modal.className = 'doc-modal-overlay';
    modal.style.display = 'none';
    modal.style.cssText = 'display:none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); z-index: 9999; justify-content: center; align-items: flex-start; padding: 40px 20px; overflow-y: auto;';
    modal.innerHTML = `<div class="doc-modal-content" style="background: white; width: 800px; max-width: 95vw; padding: 30px; align-items: stretch; position:relative; border-radius:8px;"><button class="btn-close-modal" style="position:absolute; top:-15px; right:-15px; background:var(--danger); color:#fff; border:none; width:40px; height:40px; border-radius:50%; font-size:20px; cursor:pointer; font-weight:bold;" onclick="document.getElementById('legisArchiveModal').style.display='none'">✖</button><div id="archDetailBody"></div></div>`;
    document.body.appendChild(modal);
  }
  document.getElementById('archDetailBody').innerHTML = `
    <h2 style="color: var(--primary-blue); margin-bottom: 20px; border-bottom: 2px solid #ccc; padding-bottom: 10px;">Заседание: ${meet.topic}</h2>
    <h4>Присутствовали:</h4>
    <p style="font-size: 14px; color: #444; margin-bottom: 20px;">${attendanceNames.length > 0 ? attendanceNames.join(', ') : 'Никто не отметился'}</p>
    <h4>Повестка дня:</h4>
    ${agendaHtml}
    <h4 style="margin-top: 20px;">Результаты голосования:</h4>
    ${billsHtml}
  `;
  modal.style.display = 'flex';
};

window.deleteArchiveMeeting = async function(id) {
  if (!confirm('Удалить запись о заседании из архива навсегда?')) return;
  try { await remove(ref(db, 'legislature/history/' + id)); renderMeetingArchive(); } catch(e) { alert(e.message); }
};

window.editArchiveMeeting = function(id) { viewingArchiveMode = false; editingArchiveId = id; renderEditArchiveForm(); };

function renderEditArchiveForm() {
  const el = document.getElementById('legisSection-meeting');
  if (!el) return;
  const meet = legisHistoryData[editingArchiveId];
  if (!meet) return;

  let attendanceCheckboxes = '';
  for (const id in allUsersData) {
    const u = allUsersData[id];
    if (u.department === 'Законодательное Собрание Нижегородской области' || u.role === 'admin') {
      const isChecked = meet.attendance && meet.attendance[id] ? 'checked' : '';
      attendanceCheckboxes += `<label style="display:flex; align-items:center; gap:10px; margin-bottom: 8px; cursor:pointer;"><input type="checkbox" class="arch-att-checkbox" value="${id}" ${isChecked} style="width:18px; height:18px;"> ${u.name} (${u.position || 'Депутат'})</label>`;
    }
  }

  el.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 20px;">
      <h3 style="color: var(--danger); margin: 0;">Редактирование заседания</h3>
      <button class="auth-btn" onclick="window.cancelEditArchive()">← Отмена</button>
    </div>
    <div class="card" style="border-top-color: var(--danger);">
      <div class="form-group"><label>Тема заседания</label><input type="text" id="archTopic" value="${meet.topic}"></div>
      <div class="form-group"><label>Протокол</label><textarea id="archProtocol" rows="5">${meet.protocol || ''}</textarea></div>
      <div class="form-group"><label>Отметка о присутствии:</label><div style="background: #f9f9f9; padding: 15px; border-radius: 4px; max-height: 200px; overflow-y: auto; border: 1px solid #ddd;">${attendanceCheckboxes || '<p>Нет зарегистрированных депутатов</p>'}</div></div>
      <button class="auth-submit" onclick="window.saveEditedArchive()">Сохранить изменения</button>
    </div>
  `;
}

window.cancelEditArchive = function() { editingArchiveId = null; viewingArchiveMode = true; renderMeetingArchive(); };

window.saveEditedArchive = async function() {
  if (!editingArchiveId) return;
  const newTopic = document.getElementById('archTopic').value.trim();
  const newProtocol = document.getElementById('archProtocol').value.trim();
  const newAttendance = {};
  document.querySelectorAll('.arch-att-checkbox:checked').forEach(cb => { newAttendance[cb.value] = true; });

  try {
    await update(ref(db, 'legislature/history/' + editingArchiveId), { topic: newTopic, protocol: newProtocol, attendance: newAttendance });
    alert('Заседание обновлено!');
    editingArchiveId = null; viewingArchiveMode = true; renderMeetingArchive();
  } catch(e) { alert(e.message); }
};

// --- УПРАВЛЕНИЕ ТЕКУЩИМ ЗАСЕДАНИЕМ ---
window.startMeeting = async function() {
  const topic = document.getElementById('meetTopicInput').value.trim();
  if (!topic) { alert('Введите тему заседания'); return; }
  try { await set(ref(db, 'legislature/meeting'), { status: 'active', topic: topic, protocol: '', attendance: {}, agenda: {}, currentBill: '', votes: {}, processedBills: {} }); } catch(e) { alert('Ошибка БД: ' + e.message); }
};

window.saveProtocol = async function() {
  const protocol = document.getElementById('meetProtocolInput').value;
  try { await update(ref(db, 'legislature/meeting'), { protocol: protocol }); alert('Протокол сохранен!'); } catch(e) { alert(e.message); }
};

window.endMeeting = async function() {
  if (!confirm('Завершить заседание? Оно переместится в историю.')) return;
  try {
    const meetHistory = { topic: meetingData.topic, protocol: meetingData.protocol || '', date: Date.now(), attendance: meetingData.attendance || {}, agenda: meetingData.agenda || {}, processedBills: meetingData.processedBills || {} };
    await push(ref(db, 'legislature/history'), meetHistory);
    await set(ref(db, 'legislature/meeting'), { status: 'idle', topic: '', protocol: '', attendance: {}, agenda: {}, currentBill: '', votes: {}, processedBills: {} });
    viewingArchiveMode = false; alert('Заседание завершено и сохранено в историю.');
  } catch(e) { alert(e.message); }
};

window.toggleAttendance = async function() {
  const isPresent = meetingData.attendance && meetingData.attendance[currentUser.uid];
  try {
    if (isPresent) await remove(ref(db, 'legislature/meeting/attendance/' + currentUser.uid));
    else await set(ref(db, 'legislature/meeting/attendance/' + currentUser.uid), true);
  } catch(e) { alert(e.message); }
};

window.addAgendaItem = async function() {
  const text = document.getElementById('meetAgendaInput').value.trim();
  if (!text) return;
  try { await push(ref(db, 'legislature/meeting/agenda'), { text: text, done: false }); document.getElementById('meetAgendaInput').value = ''; } catch(e) { alert(e.message); }
};

window.toggleAgendaItem = async function(id, isChecked) {
  try { await update(ref(db, 'legislature/meeting/agenda/' + id), { done: isChecked }); } catch(e) { alert(e.message); }
};

window.startVoting = async function() {
  const bill = document.getElementById('meetBillInput').value.trim();
  if (!bill) { alert('Введите вопрос на голосование'); return; }
  try { await update(ref(db, 'legislature/meeting'), { status: 'voting', currentBill: bill, votes: {} }); } catch(e) { alert(e.message); }
};

window.castVote = async function(voteType) {
  try { await set(ref(db, 'legislature/meeting/votes/' + currentUser.uid), voteType); } catch(e) { alert(e.message); }
};

window.finishVoting = async function() {
  try {
    const votes = Object.values(meetingData.votes || {});
    const forVotes = votes.filter(v => v === 'for').length;
    const againstVotes = votes.filter(v => v === 'against').length;
    const abstainVotes = votes.filter(v => v === 'abstain').length;
    const result = forVotes > againstVotes ? 'Принят' : 'Не принят';
    const newBillRef = push(ref(db, 'legislature/meeting/processedBills'));
    const updates = { status: 'active', currentBill: '', votes: {}, ['processedBills/' + newBillRef.key]: { text: meetingData.currentBill, for: forVotes, against: againstVotes, abstain: abstainVotes, result: result } };
    await update(ref(db, 'legislature/meeting'), updates);
  } catch(e) { alert(e.message); }
};

// --- ПАНЕЛЬ УПРАВЛЕНИЯ ---
function renderManagePanel() {
  const el = document.getElementById('legisSection-manage');
  if (!el) return;

  let depOptions = '';
  for (const id in legisDeputiesData) { depOptions += `<option value="${id}">${legisDeputiesData[id].name}</option>`; }

  let commListHtml = '';
  for (const id in legisCommitteesData) {
    const comm = legisCommitteesData[id];
    commListHtml += `<div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #ddd; padding: 8px 0;"><span style="font-size: 14px; font-weight: bold;">${comm.name}</span><div><button class="btn-edit-row" onclick="window.editMgComm('${id}')" title="Редактировать" style="color:var(--primary-blue); font-size:16px; background:none; border:none; cursor:pointer;">✎</button><button class="btn-del-row" onclick="window.deleteMgComm('${id}')" title="Удалить" style="color:var(--danger); font-size:18px; background:none; border:none; cursor:pointer; font-weight:bold;">×</button></div></div>`;
  }

  el.innerHTML = `
    <div class="grid-3">
      <div class="card" style="border-top-color: var(--danger);">
        <h3>Редактировать Председателя</h3>
        <div class="form-group"><label>ФИО</label><input type="text" id="mgChairName" value="${legisChairmanData.name || ''}"></div>
        <div class="form-group"><label>Инициалы</label><input type="text" id="mgChairInit" maxlength="2" value="${legisChairmanData.initials || ''}"></div>
        <div class="form-group"><label>Должность</label><input type="text" id="mgChairPos" value="${legisChairmanData.position || ''}"></div>
        <div class="form-group"><label>Биография</label><textarea id="mgChairBio" rows="3">${legisChairmanData.bio || ''}</textarea></div>
        <div class="form-group"><label>Награды</label><textarea id="mgChairAwards" rows="3">${legisChairmanData.awards || ''}</textarea></div>
        <button class="auth-submit" onclick="window.saveMgChair()">Сохранить</button>
      </div>

      <div class="card" style="border-top-color: var(--primary-blue);">
        <h3>Добавить депутата</h3>
        <div class="form-group"><label>ФИО</label><input type="text" id="mgDepName" placeholder="Иванов И.И."></div>
        <div class="form-group"><label>Округ</label><input type="number" id="mgDepDist" placeholder="1"></div>
        <div class="form-group"><label>Биография</label><input type="text" id="mgDepBio" placeholder="Партия..."></div>
        <button class="auth-submit" onclick="window.saveMgDep()">Добавить</button>
        <div style="margin-top: 15px; border-top: 1px dashed #ccc; padding-top: 10px;">
          <select id="mgDepDelSelect" style="margin-bottom: 10px; width:100%; padding:8px; border:1px solid #ccc; border-radius:4px;"><option value="">-- Удалить --</option>${depOptions}</select>
          <button class="auth-btn" style="background: var(--danger); width: 100%;" onclick="window.deleteMgDep()">Удалить</button>
        </div>
      </div>

      <div class="card" style="border-top-color: var(--success);">
        <h3 id="mgCommTitle">Добавить Комитет</h3>
        <div class="form-group"><label>Название</label><input type="text" id="mgCommName" placeholder="Комитет по бюджету"></div>
        <div class="form-group"><label>Состав</label><textarea id="mgCommMembers" rows="3" placeholder="Иванов И.И.&#10;Петров П.П."></textarea></div>
        <button class="auth-submit" id="mgCommSaveBtn" onclick="window.saveMgComm()">Добавить</button>
        <button class="auth-btn" id="mgCommCancelBtn" style="display:none; background:#ccc; color:#333; margin-top:10px;" onclick="window.cancelMgCommEdit()">Отмена</button>
        <div style="margin-top: 15px; border-top: 1px dashed #ccc; padding-top: 10px; max-height: 200px; overflow-y: auto;">
          <h4 style="margin-bottom: 10px; font-size: 14px; color: var(--text-dark);">Существующие:</h4>
          ${commListHtml || '<span style="color:gray; font-size:13px;">Комитетов пока нет</span>'}
        </div>
      </div>

      <div class="card" style="border-top-color: var(--gold); grid-column: 1 / -1;">
        <h3>Добавить Заседание (в расписание)</h3>
        <div class="fouo-grid">
          <div class="form-group"><label>Дата</label><input type="date" id="mgSessDate"></div>
          <div class="form-group" style="grid-column: 1 / -1;"><label>Тема</label><input type="text" id="mgSessTopic" placeholder="Об утверждении..."></div>
        </div>
        <button class="auth-submit" onclick="window.saveMgSess()" style="width: 250px;">Опубликовать</button>
      </div>
    </div>
  `;
}

window.saveMgChair = async function() { const data = { name: document.getElementById('mgChairName').value, initials: document.getElementById('mgChairInit').value.toUpperCase(), position: document.getElementById('mgChairPos').value, bio: document.getElementById('mgChairBio').value, awards: document.getElementById('mgChairAwards').value }; try { await set(ref(db, 'legislature/chairman'), data); alert('Сохранено!'); } catch(e) { alert(e.message); } };
window.saveMgDep = async function() { const name = document.getElementById('mgDepName').value.trim(); const district = document.getElementById('mgDepDist').value.trim(); const bio = document.getElementById('mgDepBio').value.trim(); if (!name || !district) { alert('Заполните ФИО и Округ'); return; } try { await push(ref(db, 'legislature/deputies'), { name, district, bio }); document.getElementById('mgDepName').value = ''; document.getElementById('mgDepDist').value = ''; document.getElementById('mgDepBio').value = ''; alert('Депутат добавлен!'); renderManagePanel(); } catch(e) { alert(e.message); } };
window.deleteMgDep = async function() { const id = document.getElementById('mgDepDelSelect').value; if (!id) return; if (!confirm('Удалить депутата?')) return; try { await remove(ref(db, 'legislature/deputies/' + id)); renderManagePanel(); } catch(e) { alert(e.message); } };
window.saveMgComm = async function() { const name = document.getElementById('mgCommName').value.trim(); const members = document.getElementById('mgCommMembers').value; if (!name) { alert('Введите название'); return; } try { if (editingCommitteeId) { await update(ref(db, 'legislature/committees/' + editingCommitteeId), { name, members }); alert('Комитет обновлен!'); } else { await push(ref(db, 'legislature/committees'), { name, members }); alert('Комитет добавлен!'); } window.cancelMgCommEdit(); renderManagePanel(); } catch(e) { alert(e.message); } };
window.editMgComm = function(id) { const comm = legisCommitteesData[id]; if (!comm) return; editingCommitteeId = id; document.getElementById('mgCommName').value = comm.name; document.getElementById('mgCommMembers').value = comm.members || ''; document.getElementById('mgCommTitle').textContent = 'Редактировать'; document.getElementById('mgCommSaveBtn').textContent = 'Сохранить'; document.getElementById('mgCommCancelBtn').style.display = 'block'; document.getElementById('mgCommTitle').scrollIntoView({ behavior: 'smooth' }); };
window.cancelMgCommEdit = function() { editingCommitteeId = null; document.getElementById('mgCommName').value = ''; document.getElementById('mgCommMembers').value = ''; document.getElementById('mgCommTitle').textContent = 'Добавить Комитет'; document.getElementById('mgCommSaveBtn').textContent = 'Добавить'; document.getElementById('mgCommCancelBtn').style.display = 'none'; };
window.deleteMgComm = async function(id) { if (!confirm('Удалить комитет?')) return; try { await remove(ref(db, 'legislature/committees/' + id)); renderManagePanel(); } catch(e) { alert(e.message); } };
window.saveMgSess = async function() { const date = document.getElementById('mgSessDate').value; const topic = document.getElementById('mgSessTopic').value.trim(); if (!date || !topic) { alert('Заполните дату и тему'); return; } try { const newRef = push(ref(db, 'legislature/sessions')); const sessId = newRef.key; await set(newRef, { date, topic, status: 'Запланировано' }); await set(ref(db, 'fouo/events/' + sessId), { date: date, dept: 'Законодательное Собрание', organizerUid: currentUser.uid, coOrganizerUid: '', info: 'Заседание ЗС: ' + topic, shortInfo: 'Создано автоматически.', participants: {} }); document.getElementById('mgSessDate').value = ''; document.getElementById('mgSessTopic').value = ''; alert('Заседание добавлено!'); } catch(e) { alert(e.message); } };

window.switchLegisTab = function(tab) {
  document.querySelectorAll('.legis-section').forEach(el => el.style.display = 'none');
  document.querySelectorAll('#page-legislature .tab-btn').forEach(el => el.classList.remove('active'));

  const section = document.getElementById(`legisSection-${tab}`);
  const button = document.getElementById(`tabLegis${tab.charAt(0).toUpperCase() + tab.slice(1)}`);
  
  if (section) section.style.display = 'block';
  if (button) button.classList.add('active');

  if (tab === 'meeting') {
      viewingArchiveMode = false;
      editingArchiveId = null;
  }

  if (tab === 'manage') renderManagePanel();
  if (tab === 'cabinet') renderLegisCabinet();
  if (tab === 'meeting') renderLegisMeeting();
  if (tab === 'bills') renderLegisBills();
};
