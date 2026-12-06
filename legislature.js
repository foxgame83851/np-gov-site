// legislature.js

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getDatabase, ref, set, get, update, push, onValue, remove } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-database.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";

// Инициализация Firebase (чтобы модуль работал независимо)
// Внимание: мы берем конфиг из глобальной области, если он там есть, иначе дублируем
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

const app = initializeApp(firebaseConfig, "legislatureApp");
const db = getDatabase(app);
const auth = getAuth(app);

let currentUser = null;
let legisChairmanData = {};
let legisDeputiesData = {};
let legisCommitteesData = {};
let legisSessionsData = {};

// Слушатель авторизации (чтобы знать, кто зашел)
auth.onAuthStateChanged(user => {
  if (user) {
    get(ref(db, 'users/' + user.uid)).then(snap => {
      if (snap.exists()) {
        currentUser = { uid: user.uid, ...snap.val() };
      }
    });
  } else {
    currentUser = null;
  }
});

// Проверка прав: Админ или руководство Заксобрания
function canManageLegislature() {
  if (!currentUser) return false;
  if (currentUser.role === 'admin') return true;
  if (currentUser.department === 'Законодательное Собрание Нижегородской области' && 
     (currentUser.position === 'Председатель' || currentUser.position === 'Заместитель председателя')) {
    return true;
  }
  return false;
}

// Инициализация и загрузка данных
export function renderLegislature() {
  const container = document.getElementById('page-legislature');
  if (!container) return;

  // Отрисовываем каркас один раз
  if (container.dataset.rendered !== 'true') {
    container.innerHTML = `
      <h2 class="section-title">Законодательное Собрание Нижегородской области</h2>
      
      <div class="card" style="border-top-color: var(--primary-blue); padding: 20px;">
        <div class="tabs" style="margin-bottom: 25px; flex-wrap: wrap;">
          <button class="tab-btn active" id="tabLegisChairman" onclick="window.switchLegisTab('chairman')">Председатель</button>
          <button class="tab-btn" id="tabLegisDeputies" onclick="window.switchLegisTab('deputies')">Депутаты</button>
          <button class="tab-btn" id="tabLegisCommittees" onclick="window.switchLegisTab('committees')">Комитеты</button>
          <button class="tab-btn" id="tabLegisSessions" onclick="window.switchLegisTab('sessions')">Заседания</button>
          <button class="tab-btn" id="tabLegisManage" style="display: none; color: var(--danger);" onclick="window.switchLegisTab('manage')">⚙ Управление</button>
        </div>

        <div id="legisSection-chairman" class="legis-section"></div>
        <div id="legisSection-deputies" class="legis-section" style="display: none;"></div>
        <div id="legisSection-committees" class="legis-section" style="display: none;"></div>
        <div id="legisSection-sessions" class="legis-section" style="display: none;"></div>
        <div id="legisSection-manage" class="legis-section" style="display: none;"></div>
      </div>
    `;
    container.dataset.rendered = 'true';

    // Слушатели Firebase для этого модуля
    onValue(ref(db, 'legislature/chairman'), snap => {
      legisChairmanData = snap.exists() ? snap.val() : { name: 'Не назначен', position: 'Председатель ЗС', initials: 'ЗС', bio: 'Информация отсутствует', awards: '' };
      renderLegisChairman();
    });

    onValue(ref(db, 'legislature/deputies'), snap => {
      legisDeputiesData = snap.exists() ? snap.val() : {};
      renderLegisDeputies();
      renderManagePanel();
    });

    onValue(ref(db, 'legislature/committees'), snap => {
      legisCommitteesData = snap.exists() ? snap.val() : {};
      renderLegisCommittees();
      renderManagePanel();
    });

    onValue(ref(db, 'legislature/sessions'), snap => {
      legisSessionsData = snap.exists() ? snap.val() : {};
      renderLegisSessions();
      renderManagePanel();
    });
  }

  // Проверяем права при каждом открытии
  if (canManageLegislature()) {
    document.getElementById('tabLegisManage').style.display = 'inline-block';
    if (document.getElementById('legisSection-manage').classList.contains('active-section')) {
      renderManagePanel();
    }
  } else {
    document.getElementById('tabLegisManage').style.display = 'none';
  }
}

// --- РЕНДЕР ВКЛАДОК ---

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
  
  for (const id in legisDeputiesData) {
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
  html += '</div>';
  el.innerHTML = html;
}

function renderLegisCommittees() {
  const el = document.getElementById('legisSection-committees');
  if (!el) return;
  let html = '<p style="color: var(--text-gray); margin-bottom: 20px;">Список комитетов и их состав.</p>';
  
  for (const id in legisCommitteesData) {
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

// --- ПАНЕЛЬ УПРАВЛЕНИЯ ---

function renderManagePanel() {
  const el = document.getElementById('legisSection-manage');
  if (!el) return;

  let depOptions = '';
  for (const id in legisDeputiesData) {
    depOptions += `<option value="${id}">${legisDeputiesData[id].name}</option>`;
  }

  el.innerHTML = `
    <div class="grid-3">
      <!-- Управление Председателем -->
      <div class="card" style="border-top-color: var(--danger);">
        <h3>Редактировать Председателя</h3>
        <div class="form-group"><label>ФИО</label><input type="text" id="mgChairName" value="${legisChairmanData.name || ''}"></div>
        <div class="form-group"><label>Инициалы (2 буквы)</label><input type="text" id="mgChairInit" maxlength="2" value="${legisChairmanData.initials || ''}"></div>
        <div class="form-group"><label>Должность</label><input type="text" id="mgChairPos" value="${legisChairmanData.position || ''}"></div>
        <div class="form-group"><label>Биография</label><textarea id="mgChairBio" rows="3">${legisChairmanData.bio || ''}</textarea></div>
        <div class="form-group"><label>Награды (с новой строки)</label><textarea id="mgChairAwards" rows="3">${legisChairmanData.awards || ''}</textarea></div>
        <button class="auth-submit" onclick="window.saveMgChair()">Сохранить</button>
      </div>

      <!-- Управление Депутатами -->
      <div class="card" style="border-top-color: var(--primary-blue);">
        <h3>Добавить депутата</h3>
        <div class="form-group"><label>ФИО</label><input type="text" id="mgDepName" placeholder="Иванов И.И."></div>
        <div class="form-group"><label>Округ</label><input type="number" id="mgDepDist" placeholder="1"></div>
        <div class="form-group"><label>Краткая биография</label><input type="text" id="mgDepBio" placeholder="Партия, фракция..."></div>
        <button class="auth-submit" onclick="window.saveMgDep()">Добавить</button>
        
        <div style="margin-top: 15px; border-top: 1px dashed #ccc; padding-top: 10px;">
          <select id="mgDepDelSelect" style="margin-bottom: 10px;">
            <option value="">-- Удалить депутата --</option>
            ${depOptions}
          </select>
          <button class="auth-btn" style="background: var(--danger); width: 100%;" onclick="window.deleteMgDep()">Удалить</button>
        </div>
      </div>

      <!-- Управление Комитетами -->
      <div class="card" style="border-top-color: var(--success);">
        <h3>Добавить Комитет</h3>
        <div class="form-group"><label>Название комитета</label><input type="text" id="mgCommName" placeholder="Комитет по бюджету"></div>
        <div class="form-group"><label>Состав (каждый с новой строки)</label><textarea id="mgCommMembers" rows="3" placeholder="Иванов И.И. (Председатель)&#10;Петров П.П."></textarea></div>
        <button class="auth-submit" onclick="window.saveMgComm()">Добавить</button>
      </div>

      <!-- Управление Заседаниями -->
      <div class="card" style="border-top-color: var(--gold); grid-column: 1 / -1;">
        <h3>Добавить Заседание</h3>
        <div class="fouo-grid">
          <div class="form-group"><label>Дата</label><input type="date" id="mgSessDate"></div>
          <div class="form-group" style="grid-column: 1 / -1;"><label>Тема заседания</label><input type="text" id="mgSessTopic" placeholder="Об утверждении бюджета..."></div>
        </div>
        <button class="auth-submit" onclick="window.saveMgSess()" style="width: 200px;">Опубликовать (и добавить в календарь)</button>
      </div>
    </div>
  `;
}

// --- СОХРАНЕНИЕ ДАННЫХ ---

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
  } catch(e) { alert(e.message); }
};

window.deleteMgDep = async function() {
  const id = document.getElementById('mgDepDelSelect').value;
  if (!id) return;
  if (!confirm('Удалить депутата?')) return;
  try { await remove(ref(db, 'legislature/deputies/' + id)); } catch(e) { alert(e.message); }
};

window.saveMgComm = async function() {
  const name = document.getElementById('mgCommName').value.trim();
  const members = document.getElementById('mgCommMembers').value;
  if (!name) { alert('Введите название'); return; }
  
  try {
    await push(ref(db, 'legislature/committees'), { name, members });
    document.getElementById('mgCommName').value = '';
    document.getElementById('mgCommMembers').value = '';
    alert('Комитет добавлен!');
  } catch(e) { alert(e.message); }
};

window.saveMgSess = async function() {
  const date = document.getElementById('mgSessDate').value;
  const topic = document.getElementById('mgSessTopic').value.trim();
  if (!date || !topic) { alert('Заполните дату и тему'); return; }
  
  try {
    // 1. Сохраняем в Заксобрание
    const newRef = push(ref(db, 'legislature/sessions'));
    const sessId = newRef.key;
    await set(newRef, { date, topic, status: 'Запланировано' });

    // 2. Синхронизируем с общим календарем мероприятий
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

// Переключение вкладок
window.switchLegisTab = function(tab) {
  document.querySelectorAll('.legis-section').forEach(el => el.style.display = 'none');
  document.querySelectorAll('#page-legislature .tab-btn').forEach(el => el.classList.remove('active'));

  const section = document.getElementById(`legisSection-${tab}`);
  const button = document.getElementById(`tabLegis${tab.charAt(0).toUpperCase() + tab.slice(1)}`);
  
  if (section) section.style.display = 'block';
  if (button) button.classList.add('active');
};
