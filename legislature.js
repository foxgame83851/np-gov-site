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
let legisChairmanData = {};
let legisDeputiesData = {};
let legisCommitteesData = {};
let legisSessionsData = {};
let legisDocumentsData = {};
let legisHistoryData = {};

// Данные текущего заседания
let meetingData = { 
  status: 'idle', // idle, active, voting
  topic: '', 
  attendance: {}, 
  agenda: {}, // Повестка { id: { text: '...', done: false } }
  currentBill: '', // Текущий вопрос на голосовании
  votes: {}, 
  processedBills: {} // Завершенные голосования { id: { bill: '...', result: 'Принят', for: 10, against: 2 } }
};

let editingCommitteeId = null;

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
          <button class="tab-btn" id="tabLegisDeputies" onclick="window.switchLegisTab('deputies')">Депутаты</button>
          <button class="tab-btn" id="tabLegisCommittees" onclick="window.switchLegisTab('committees')">Комитеты</button>
          <button class="tab-btn" id="tabLegisSessions" onclick="window.switchLegisTab('sessions')">Заседания</button>
          
          <button class="tab-btn" id="tabLegisCabinet" style="display: none; color: var(--success); font-weight: bold;" onclick="window.switchLegisTab('cabinet')">📂 ЛК Депутата</button>
          <button class="tab-btn" id="tabLegisMeeting" style="display: none; color: #8e44ad; font-weight: bold;" onclick="window.switchLegisTab('meeting')">🗳 Заседание ЗСНО</button>
          
          <button class="tab-btn" id="tabLegisManage" style="display: none; color: var(--danger); font-weight: bold;" onclick="window.switchLegisTab('manage')">⚙ Управление</button>
        </div>

        <div id="legisSection-chairman" class="legis-section"></div>
        <div id="legisSection-deputies" class="legis-section" style="display: none;"></div>
        <div id="legisSection-committees" class="legis-section" style="display: none;"></div>
        <div id="legisSection-sessions" class="legis-section" style="display: none;"></div>
        <div id="legisSection-cabinet" class="legis-section" style="display: none;"></div>
        <div id="legisSection-meeting" class="legis-section" style="display: none;"></div>
        <div id="legisSection-manage" class="legis-section" style="display: none;"></div>
      </div>
    `;
    container.dataset.rendered = 'true';

    // Слушатели Firebase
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
    });

    onValue(ref(db, 'legislature/history'), snap => {
      legisHistoryData = snap.exists() ? snap.val() : {};
      renderLegisCabinet();
    });

    onValue(ref(db, 'legislature/meeting'), snap => {
      if (snap.exists()) {
        const data = snap.val();
        meetingData = { 
          status: data.status || 'idle', 
          topic: data.topic || '', 
          attendance: data.attendance || {}, 
          agenda: data.agenda || {}, 
          currentBill: data.currentBill || '', 
          votes: data.votes || {}, 
          processedBills: data.processedBills || {} 
        };
      } else {
        meetingData = { status: 'idle', topic: '', attendance: {}, agenda: {}, currentBill: '', votes: {}, processedBills: {} };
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
      html += `
        <tr>
          <td>${new Date(s.date).toLocaleDateString('ru-RU')}</td>
          <td>${s.topic}</td>
          <td><span style="color:var(--primary-blue); font-weight:bold;">${s.status || 'Запланировано'}</span></td>
        </tr>
      `;
    });
  }
  html += '</tbody></table></div>';
  el.innerHTML = html;
}

// --- ЛК ДЕПУТАТА ---

function renderLegisCabinet() {
  const el = document.getElementById('legisSection-cabinet');
  if (!el) return;

  // Фильтруем документы (только текущего пользователя)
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
            <p>${doc.type} • от ${dateStr}</p>
          </div>
          <div class="file-actions">
            <button class="btn-view" onclick="window.openLegisDocModal('${id}')">Смотреть</button>
          </div>
        </div>
      `;
    });
  } else {
    docsHtml = '<p style="color: var(--text-gray);">Вы еще не создавали документов.</p>';
  }

  // Фильтруем историю заседаний (только где присутствовал currentUser)
  let historyHtml = '';
  const myHistory = Object.entries(legisHistoryData)
    .filter(([id, meet]) => meet.attendance && meet.attendance[currentUser.uid])
    .sort((a,b) => b[1].date - a[1].date);

  if (myHistory.length > 0) {
    historyHtml = `
      <table class="admin-table">
        <thead><tr><th>Дата</th><th>Тема заседания</th><th>Рассмотрено вопросов</th></tr></thead>
        <tbody>
    `;
    myHistory.forEach(([id, meet]) => {
      const dateStr = new Date(meet.date).toLocaleDateString('ru-RU');
      const billsCount = Object.keys(meet.processedBills || {}).length;
      historyHtml += `
        <tr>
          <td>${dateStr}</td>
          <td>${meet.topic}</td>
          <td>${billsCount}</td>
        </tr>
      `;
    });
    historyHtml += `</tbody></table>`;
  } else {
    historyHtml = '<p style="color: var(--text-gray);">Вы пока не участвовали в заседаниях.</p>';
  }

  el.innerHTML = `
    <div class="personnel-layout">
      <!-- Левая колонка: Создание документа -->
      <div class="card" style="border-top-color: var(--success);">
        <h3>Создать документ</h3>
        <div class="form-group" style="margin-top: 15px;">
          <label>Тип документа</label>
          <select id="legisDocType">
            <option value="Письмо (запрос)">Письмо (запрос)</option>
            <option value="Предложение">Предложение</option>
            <option value="Законопроект">Законопроект</option>
          </select>
        </div>
        <div class="form-group">
          <label>Кому адресовано (для писем/запросов)</label>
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
          <label>Заголовок (кратко о чем)</label>
          <input type="text" id="legisDocTitle" placeholder="О предоставлении информации...">
        </div>
        <div class="form-group">
          <label>Текст документа</label>
          <textarea id="legisDocBody" rows="8" placeholder="Правительством Нижегородской области в июле 2022 года..."></textarea>
        </div>
        <button class="auth-submit" onclick="window.previewLegisDoc()" style="margin-bottom: 10px;">Сформировать бланк</button>
        <button class="auth-submit" id="btnPublishLegisDoc" onclick="window.publishLegisDoc()" style="background: var(--success); display: none;">Опубликовать</button>
      </div>

      <!-- Правая колонка: Предпросмотр, Документы, История -->
      <div>
        <div class="a4-wrapper" style="margin-bottom: 20px;">
          <div class="a4-page" id="legisDocPreview" style="font-family: 'Times New Roman', Times, serif; padding: 20mm; font-size: 14pt; color: #000; background: white;">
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

window.previewLegisDoc = function() {
  const type = document.getElementById('legisDocType').value;
  const recipient = document.getElementById('legisDocRecipient').value;
  const dateInput = document.getElementById('legisDocDate').value;
  const number = document.getElementById('legisDocNumber').value || '___';
  const title = document.getElementById('legisDocTitle').value;
  const body = document.getElementById('legisDocBody').value;

  if (!title || !body) { alert('Заполните заголовок и текст'); return; }

  let nameHtml = currentUser.name.trim();
  const parts = nameHtml.split(/\s+/);
  if (parts.length >= 3) nameHtml = `${parts[0]} ${parts[1][0]}.${parts[2][0]}.`;
  else if (parts.length === 2) nameHtml = `${parts[0]} ${parts[1][0]}.`;

  const bodyHtml = body.split('\n').map(p => `<p style="text-indent: 1.25cm; text-align: justify; margin-bottom: 10px;">${p.trim()}</p>`).join('');

  let recipientHtml = recipient ? `<div style="text-align: right; width: 50%; font-size: 12pt;">${recipient.replace(/\n/g, '<br>')}</div>` : '<div></div>';
  let metaHtml = '';
  
  if (type === 'Письмо (запрос)') {
     metaHtml = `<div style="display:flex; justify-content:space-between; margin: 20px 0; font-size: 12pt;"><div>${dateInput} № ${number}</div><div>На № _______ от _________</div></div>`;
  } else {
     metaHtml = `<div style="margin: 20px 0; font-size: 12pt;"><strong>${type}:</strong> ${title}</div>`;
  }

  const html = `
    <div style="text-align: center; margin-bottom: 20px;">
      <img src="coat.png" style="height: 80px; margin-bottom: 10px;"><br>
      <div style="font-size: 12pt; font-weight: bold;">ЗАКОНОДАТЕЛЬНОЕ СОБРАНИЕ НИЖЕГОРОДСКОЙ ОБЛАСТИ</div>
      <div style="font-size: 10pt; font-weight: bold; margin-bottom: 15px;">СЕДЬМОГО СОЗЫВА</div>
      <div style="font-size: 16pt; font-weight: bold; margin-bottom: 5px;">ДЕПУТАТ<br>ЗАКОНОДАТЕЛЬНОГО СОБРАНИЯ</div>
      <div style="font-size: 14pt; font-weight: bold;">${currentUser.name}</div>
    </div>
    <hr style="border-top: 2px solid #000; margin-bottom: 15px;">
    <div style="display: flex; justify-content: space-between; font-size: 10pt; margin-bottom: 20px;">
      <div>Кремль, корп. 2, Нижний Новгород, 603082<br>тел.: (831) 419-60-60, 419-38-25 (факс)</div>
      ${recipientHtml}
    </div>
    ${metaHtml}
    <div style="font-size: 14pt; line-height: 1.5;">${bodyHtml}</div>
    <div style="margin-top: 40px; display: flex; justify-content: space-between; align-items: flex-end;">
      <div style="font-size: 12pt; line-height: 1.2;">С уважением,<br>Депутат Законодательного Собрания<br>Нижегородской области</div>
      <div style="font-size: 12pt; font-weight: bold;">${nameHtml}</div>
    </div>
    <div style="position: absolute; bottom: 10mm; left: 0; width: 100%; text-align: center; font-size: 9pt; color: #999; font-family: Arial, sans-serif;">Отношения к реальной жизни не имеет.</div>
  `;

  document.getElementById('legisDocPreview').innerHTML = html;
  document.getElementById('btnPublishLegisDoc').style.display = 'block';
};

window.publishLegisDoc = async function() {
  const type = document.getElementById('legisDocType').value;
  const title = document.getElementById('legisDocTitle').value;
  const htmlContent = document.getElementById('legisDocPreview').innerHTML;

  try {
    await push(ref(db, 'legislature/documents'), {
      title: title,
      type: type,
      html: htmlContent,
      date: Date.now(),
      author: currentUser.name,
      authorUid: currentUser.uid
    });
    alert('Документ успешно опубликован!');
    document.getElementById('btnPublishLegisDoc').style.display = 'none';
    document.getElementById('legisDocTitle').value = '';
    document.getElementById('legisDocBody').value = '';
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
    modal.innerHTML = `
      <div class="doc-modal-content">
        <button class="btn-close-modal" onclick="document.getElementById('legisDocModal').style.display='none'">✖</button>
        <div class="a4-page" id="legisDocModalContent"></div>
        <button class="btn-download-modal" onclick="window.downloadLegisDoc()">Скачать в JPG</button>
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
  const isPresent = meetingData.attendance && meetingData.attendance[currentUser.uid];
  const myVote = meetingData.votes && meetingData.votes[currentUser.uid];
  
  let presentCount = meetingData.attendance ? Object.keys(meetingData.attendance).length : 0;
  let totalDeputies = Object.keys(legisDeputiesData).length;

  if (meetingData.status === 'idle') {
    el.innerHTML = `
      <div class="card" style="text-align: center; padding: 50px;">
        <h3 style="color: var(--text-gray); margin-bottom: 20px;">Заседание не начато</h3>
        ${isChairman ? `
          <div class="form-group" style="max-width: 400px; margin: 0 auto 20px;">
            <input type="text" id="meetTopicInput" placeholder="Тема заседания..." style="text-align:center;">
          </div>
          <button class="auth-submit" onclick="window.startMeeting()" style="width: auto; padding: 12px 40px;">Начать заседание</button>
        ` : '<p>Ожидайте начала заседания Председателем.</p>'}
      </div>
    `;
    return;
  }

  // --- АКТИВНОЕ ЗАСЕДАНИЕ ---
  let html = `
    <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 20px;">
      <div>
        <h3 style="color: var(--primary-blue); margin: 0;">Тема: ${meetingData.topic}</h3>
        <p style="margin: 5px 0 0 0; color: var(--text-gray);">Присутствует: <strong>${presentCount} из ${totalDeputies}</strong> депутатов</p>
      </div>
      ${isChairman ? `<button class="auth-btn" style="background: var(--danger);" onclick="window.endMeeting()">Завершить заседание</button>` : ''}
    </div>
  `;

  // Повестка дня (Agenda)
  let agendaHtml = '';
  if (Object.keys(meetingData.agenda || {}).length > 0) {
    agendaHtml += '<div class="card" style="margin-bottom: 20px; border-left: 4px solid var(--primary-blue);"><h4>Повестка дня:</h4><ul style="list-style:none; padding-left:0; margin-top:10px;">';
    for (const [id, item] of Object.entries(meetingData.agenda)) {
      const isChecked = item.done ? 'checked' : '';
      const textStyle = item.done ? 'text-decoration: line-through; color: #999;' : '';
      // Если Председатель - разрешаем ставить галочки
      const checkbox = isChairman 
          ? `<input type="checkbox" ${isChecked} onchange="window.toggleAgendaItem('${id}', this.checked)" style="margin-right:10px; transform: scale(1.3); cursor:pointer;">`
          : (item.done ? '✅ ' : '⏳ ');
      
      agendaHtml += `<li style="padding: 5px 0; ${textStyle} display:flex; align-items:center;">${checkbox} ${item.text}</li>`;
    }
    agendaHtml += '</ul></div>';
  }

  // Блок присутствия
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

  // Блок текущего голосования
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

  // Блок рассмотренных вопросов
  let processedHtml = '';
  if (Object.keys(meetingData.processedBills || {}).length > 0) {
    processedHtml += '<div class="card" style="margin-top: 20px;"><h4>Рассмотренные вопросы:</h4><div class="admin-table-wrapper" style="margin-top:10px;"><table class="admin-table"><thead><tr><th>Вопрос</th><th>За</th><th>Против</th><th>Воздерж.</th><th>Результат</th></tr></thead><tbody>';
    for (const [id, bill] of Object.entries(meetingData.processedBills)) {
      const resColor = bill.result === 'Принят' ? 'var(--success)' : 'var(--danger)';
      processedHtml += `
        <tr>
          <td><strong>${bill.text}</strong></td>
          <td>${bill.for}</td>
          <td>${bill.against}</td>
          <td>${bill.abstain}</td>
          <td style="color: ${resColor}; font-weight: bold;">${bill.result}</td>
        </tr>
      `;
    }
    processedHtml += '</tbody></table></div></div>';
  }

  // Панель управления Председателя (включая повестку)
  let chairmanPanel = '';
  if (isChairman) {
    chairmanPanel = `
      <div class="grid-3" style="margin-top: 30px;">
        <!-- Добавление в повестку -->
        <div class="card" style="border-top: 3px solid var(--primary-blue);">
          <h4>Добавить в повестку</h4>
          <div class="form-group" style="margin-top:15px;">
            <input type="text" id="meetAgendaInput" placeholder="Вопрос для обсуждения...">
          </div>
          <button class="auth-btn" onclick="window.addAgendaItem()" style="width:100%;">Добавить вопрос</button>
        </div>

        <!-- Управление голосованием -->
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
      </div>
    `;
  }

  el.innerHTML = html + agendaHtml + attendanceHtml + votingHtml + processedHtml + chairmanPanel;
}

window.startMeeting = async function() {
  const topic = document.getElementById('meetTopicInput').value.trim();
  if (!topic) { alert('Введите тему заседания'); return; }
  try {
    await set(ref(db, 'legislature/meeting'), { 
      status: 'active', 
      topic: topic, 
      attendance: {}, 
      agenda: {}, 
      currentBill: '', 
      votes: {}, 
      processedBills: {} 
    });
  } catch(e) { alert('Ошибка БД: ' + e.message); }
};

window.endMeeting = async function() {
  if (!confirm('Завершить заседание? Оно переместится в историю.')) return;
  
  try {
    // Сохраняем в историю
    const meetHistory = { 
      topic: meetingData.topic, 
      date: Date.now(), 
      attendance: meetingData.attendance || {},
      processedBills: meetingData.processedBills || {}
    };
    await push(ref(db, 'legislature/history'), meetHistory);
    
    // Очищаем текущее
    await set(ref(db, 'legislature/meeting'), { status: 'idle', topic: '', attendance: {}, agenda: {}, currentBill: '', votes: {}, processedBills: {} });
    alert('Заседание завершено и сохранено в историю.');
  } catch(e) { alert(e.message); }
};

window.toggleAttendance = async function() {
  const isPresent = meetingData.attendance && meetingData.attendance[currentUser.uid];
  try {
    if (isPresent) {
      await remove(ref(db, 'legislature/meeting/attendance/' + currentUser.uid));
    } else {
      await set(ref(db, 'legislature/meeting/attendance/' + currentUser.uid), true);
    }
  } catch(e) { alert(e.message); }
};

window.addAgendaItem = async function() {
  const text = document.getElementById('meetAgendaInput').value.trim();
  if (!text) return;
  try {
    await push(ref(db, 'legislature/meeting/agenda'), { text: text, done: false });
    document.getElementById('meetAgendaInput').value = '';
  } catch(e) { alert(e.message); }
};

window.toggleAgendaItem = async function(id, isChecked) {
  try {
    await update(ref(db, 'legislature/meeting/agenda/' + id), { done: isChecked });
  } catch(e) { alert(e.message); }
};

window.startVoting = async function() {
  const bill = document.getElementById('meetBillInput').value.trim();
  if (!bill) { alert('Введите вопрос на голосование'); return; }
  try {
    await update(ref(db, 'legislature/meeting'), { status: 'voting', currentBill: bill, votes: {} });
  } catch(e) { alert(e.message); }
};

window.castVote = async function(voteType) {
  try {
    await set(ref(db, 'legislature/meeting/votes/' + currentUser.uid), voteType);
  } catch(e) { alert(e.message); }
};

window.finishVoting = async function() {
  try {
    // Подсчет голосов
    const votes = Object.values(meetingData.votes || {});
    const forVotes = votes.filter(v => v === 'for').length;
    const againstVotes = votes.filter(v => v === 'against').length;
    const abstainVotes = votes.filter(v => v === 'abstain').length;
    
    // Результат (простое большинство)
    const result = forVotes > againstVotes ? 'Принят' : 'Не принят';
    
    // Сохраняем в обработанные
    const processed = meetingData.processedBills || {};
    const newBillRef = push(ref(db, 'legislature/meeting/processedBills'));
    
    const updates = {
      status: 'active',
      currentBill: '',
      votes: {},
      ['processedBills/' + newBillRef.key]: {
        text: meetingData.currentBill,
        for: forVotes,
        against: againstVotes,
        abstain: abstainVotes,
        result: result
      }
    };
    
    await update(ref(db, 'legislature/meeting'), updates);
  } catch(e) { alert(e.message); }
};


// --- ПАНЕЛЬ УПРАВЛЕНИЯ (ГЛАВНАЯ) ---

function renderManagePanel() {
  const el = document.getElementById('legisSection-manage');
  if (!el) return;

  let depOptions = '';
  for (const id in legisDeputiesData) {
    depOptions += `<option value="${id}">${legisDeputiesData[id].name}</option>`;
  }

  let commListHtml = '';
  for (const id in legisCommitteesData) {
    const comm = legisCommitteesData[id];
    commListHtml += `
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #ddd; padding: 8px 0;">
        <span style="font-size: 14px; font-weight: bold;">${comm.name}</span>
        <div>
          <button class="btn-edit-row" onclick="window.editMgComm('${id}')" title="Редактировать" style="color:var(--primary-blue); font-size:16px; background:none; border:none; cursor:pointer;">✎</button>
          <button class="btn-del-row" onclick="window.deleteMgComm('${id}')" title="Удалить" style="color:var(--danger); font-size:18px; background:none; border:none; cursor:pointer; font-weight:bold;">×</button>
        </div>
      </div>
    `;
  }

  el.innerHTML = `
    <div class="grid-3">
      <div class="card" style="border-top-color: var(--danger);">
        <h3>Редактировать Председателя</h3>
        <div class="form-group"><label>ФИО</label><input type="text" id="mgChairName" value="${legisChairmanData.name || ''}"></div>
        <div class="form-group"><label>Инициалы (2 буквы)</label><input type="text" id="mgChairInit" maxlength="2" value="${legisChairmanData.initials || ''}"></div>
        <div class="form-group"><label>Должность</label><input type="text" id="mgChairPos" value="${legisChairmanData.position || ''}"></div>
        <div class="form-group"><label>Биография</label><textarea id="mgChairBio" rows="3">${legisChairmanData.bio || ''}</textarea></div>
        <div class="form-group"><label>Награды (с новой строки)</label><textarea id="mgChairAwards" rows="3">${legisChairmanData.awards || ''}</textarea></div>
        <button class="auth-submit" onclick="window.saveMgChair()">Сохранить</button>
      </div>

      <div class="card" style="border-top-color: var(--primary-blue);">
        <h3>Добавить депутата</h3>
        <div class="form-group"><label>ФИО</label><input type="text" id="mgDepName" placeholder="Иванов И.И."></div>
        <div class="form-group"><label>Округ</label><input type="number" id="mgDepDist" placeholder="1"></div>
        <div class="form-group"><label>Краткая биография</label><input type="text" id="mgDepBio" placeholder="Партия, фракция..."></div>
        <button class="auth-submit" onclick="window.saveMgDep()">Добавить</button>
        
        <div style="margin-top: 15px; border-top: 1px dashed #ccc; padding-top: 10px;">
          <select id="mgDepDelSelect" style="margin-bottom: 10px; width:100%; padding:8px; border:1px solid #ccc; border-radius:4px;">
            <option value="">-- Удалить депутата --</option>
            ${depOptions}
          </select>
          <button class="auth-btn" style="background: var(--danger); width: 100%;" onclick="window.deleteMgDep()">Удалить</button>
        </div>
      </div>

      <div class="card" style="border-top-color: var(--success);">
        <h3 id="mgCommTitle">Добавить Комитет</h3>
        <div class="form-group"><label>Название комитета</label><input type="text" id="mgCommName" placeholder="Комитет по бюджету"></div>
        <div class="form-group"><label>Состав (каждый с новой строки)</label><textarea id="mgCommMembers" rows="3" placeholder="Иванов И.И. (Председатель)&#10;Петров П.П."></textarea></div>
        
        <button class="auth-submit" id="mgCommSaveBtn" onclick="window.saveMgComm()">Добавить</button>
        <button class="auth-btn" id="mgCommCancelBtn" style="display:none; background:#ccc; color:#333; margin-top:10px;" onclick="window.cancelMgCommEdit()">Отмена</button>

        <div style="margin-top: 15px; border-top: 1px dashed #ccc; padding-top: 10px; max-height: 200px; overflow-y: auto;">
          <h4 style="margin-bottom: 10px; font-size: 14px; color: var(--text-dark);">Существующие комитеты:</h4>
          ${commListHtml || '<span style="color:gray; font-size:13px;">Комитетов пока нет</span>'}
        </div>
      </div>

      <div class="card" style="border-top-color: var(--gold); grid-column: 1 / -1;">
        <h3>Добавить Заседание (в расписание)</h3>
        <div class="fouo-grid">
          <div class="form-group"><label>Дата</label><input type="date" id="mgSessDate"></div>
          <div class="form-group" style="grid-column: 1 / -1;"><label>Тема заседания</label><input type="text" id="mgSessTopic" placeholder="Об утверждении бюджета..."></div>
        </div>
        <button class="auth-submit" onclick="window.saveMgSess()" style="width: 250px;">Опубликовать (и добавить в календарь)</button>
      </div>
    </div>
  `;
}

window.saveMgChair = async function() {
  const data = {
    name: document.getElementById('mgChairName').value,
    initials: document.getElementById('mgChairInit').value.toUpperCase(),
    position: document.getElementById('mgChairPos').value,
    bio: document.getElementById('mgChairBio').value,
    awards: document.getElementById('mgChairAwards').value
  };
  try { await set(ref(db, 'legislature/chairman'), data); alert('Сохранено!'); } catch(e) { alert(e.message); }
};

window.saveMgDep = async function() {
  const name = document.getElementById('mgDepName').value.trim();
  const district = document.getElementById('mgDepDist').value.trim();
  const bio = document.getElementById('mgDepBio').value.trim();
  if (!name || !district) { alert('Заполните ФИО и Округ'); return; }
  
  try {
    await push(ref(db, 'legislature/deputies'), { name, district, bio });
    document.getElementById('mgDepName').value = '';
    document.getElementById('mgDepDist').value = '';
    document.getElementById('mgDepBio').value = '';
    alert('Депутат добавлен!');
    renderManagePanel();
  } catch(e) { alert(e.message); }
};

window.deleteMgDep = async function() {
  const id = document.getElementById('mgDepDelSelect').value;
  if (!id) return;
  if (!confirm('Удалить депутата?')) return;
  try { 
    await remove(ref(db, 'legislature/deputies/' + id)); 
    renderManagePanel();
  } catch(e) { alert(e.message); }
};

window.saveMgComm = async function() {
  const name = document.getElementById('mgCommName').value.trim();
  const members = document.getElementById('mgCommMembers').value;
  if (!name) { alert('Введите название комитета'); return; }
  
  try {
    if (editingCommitteeId) {
      await update(ref(db, 'legislature/committees/' + editingCommitteeId), { name, members });
      alert('Комитет обновлен!');
    } else {
      await push(ref(db, 'legislature/committees'), { name, members });
      alert('Комитет добавлен!');
    }
    window.cancelMgCommEdit();
    renderManagePanel();
  } catch(e) { alert(e.message); }
};

window.editMgComm = function(id) {
  const comm = legisCommitteesData[id];
  if (!comm) return;
  editingCommitteeId = id;
  document.getElementById('mgCommName').value = comm.name;
  document.getElementById('mgCommMembers').value = comm.members || '';
  document.getElementById('mgCommTitle').textContent = 'Редактировать Комитет';
  document.getElementById('mgCommSaveBtn').textContent = 'Сохранить изменения';
  document.getElementById('mgCommCancelBtn').style.display = 'block';
  document.getElementById('mgCommTitle').scrollIntoView({ behavior: 'smooth' });
};

window.cancelMgCommEdit = function() {
  editingCommitteeId = null;
  document.getElementById('mgCommName').value = '';
  document.getElementById('mgCommMembers').value = '';
  document.getElementById('mgCommTitle').textContent = 'Добавить Комитет';
  document.getElementById('mgCommSaveBtn').textContent = 'Добавить';
  document.getElementById('mgCommCancelBtn').style.display = 'none';
};

window.deleteMgComm = async function(id) {
  if (!confirm('Вы уверены, что хотите удалить этот комитет?')) return;
  try { 
    await remove(ref(db, 'legislature/committees/' + id)); 
    renderManagePanel();
  } catch(e) { alert(e.message); }
};

window.saveMgSess = async function() {
  const date = document.getElementById('mgSessDate').value;
  const topic = document.getElementById('mgSessTopic').value.trim();
  if (!date || !topic) { alert('Заполните дату и тему'); return; }
  
  try {
    const newRef = push(ref(db, 'legislature/sessions'));
    const sessId = newRef.key;
    await set(newRef, { date, topic, status: 'Запланировано' });

    await set(ref(db, 'fouo/events/' + sessId), {
      date: date,
      dept: 'Законодательное Собрание',
      organizerUid: currentUser.uid,
      coOrganizerUid: '',
      info: 'Заседание ЗС: ' + topic,
      shortInfo: 'Создано автоматически из модуля Заксобрания.',
      participants: {}
    });

    document.getElementById('mgSessDate').value = '';
    document.getElementById('mgSessTopic').value = '';
    alert('Заседание добавлено и синхронизировано с календарем!');
  } catch(e) { alert(e.message); }
};

window.switchLegisTab = function(tab) {
  document.querySelectorAll('.legis-section').forEach(el => el.style.display = 'none');
  document.querySelectorAll('#page-legislature .tab-btn').forEach(el => el.classList.remove('active'));

  const section = document.getElementById(`legisSection-${tab}`);
  const button = document.getElementById(`tabLegis${tab.charAt(0).toUpperCase() + tab.slice(1)}`);
  
  if (section) section.style.display = 'block';
  if (button) button.classList.add('active');

  if (tab === 'manage') renderManagePanel();
  if (tab === 'cabinet') renderLegisCabinet();
  if (tab === 'meeting') renderLegisMeeting();
};
