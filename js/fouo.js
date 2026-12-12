import { db, ref, set, update, push, remove, onValue } from './firebase-config.js';
import { escapeHtml, getVkUrl, canGiveReprimands, canReceiveReprimand } from './utils.js';
import { DEPARTMENTS, rolesFouoAdmin } from './constants.js';

window.toggleFouoForm = function(formId) {
  const form = document.getElementById(formId);
  if(!form) return;
  form.style.display = form.style.display === 'block' ? 'none' : 'block';
};

const fouoEventsRef = ref(db, 'fouo/events');
const fouoVehiclesRef = ref(db, 'fouo/vehicles');
const fouoKpiRef = ref(db, 'fouo/kpi');
let fouoKpiData = {};

onValue(fouoKpiRef, snapshot => {
  fouoKpiData = snapshot.exists() ? snapshot.val() : {};
  if (document.getElementById('fouoKpiBody')) window.renderFouoKpi();
  if (document.getElementById('cabinetKpiContent')) window.renderCabinetKpi();
});

function isKpiAdmin() {
  return !!(currentUser && currentUser.role === 'admin');
}

window.toggleFouoKpi = function() {
  const panel = document.getElementById('fouoKpiPanel');
  if (!panel) return;
  panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
  if (panel.style.display === 'block') window.renderFouoKpi();
};

window.renderFouoKpi = function() {
  const tbody = document.getElementById('fouoKpiBody');
  if (!tbody) return;
  const admin = isKpiAdmin();
  const controls = document.getElementById('kpiAdminControls');
  if (controls) controls.style.display = admin ? 'block' : 'none';
  document.querySelectorAll('.kpi-admin-column').forEach(el => el.style.display = admin ? '' : 'none');

  const users = allUsersData || {};
  const entries = Object.entries(fouoKpiData || {}).filter(([uid]) => users[uid])
    .map(([uid, stats]) => ({ uid, user: users[uid], s: Math.max(0, Number(stats.s) || 0), e: Math.max(0, Number(stats.e) || 0), p: Math.max(0, Number(stats.p) || 0) }));
  const maxS = Math.max(0, ...entries.map(x => x.s));
  const maxE = Math.max(0, ...entries.map(x => x.e));
  const maxP = Math.max(0, ...entries.map(x => x.p));
  entries.forEach(x => x.kpi = (maxS ? x.s / maxS * 40 : 0) + (maxE ? x.e / maxE * 40 : 0) + (maxP ? x.p / maxP * 20 : 0));
  entries.sort((a,b) => b.kpi - a.kpi || (a.user.name || '').localeCompare(b.user.name || '', 'ru'));

  const select = document.getElementById('kpiAddEmployee');
  if (select && admin) {
    const current = select.value;
    const available = Object.entries(users).filter(([uid,u]) => u.status === 'Подтвержден' && u.role && u.role !== 'user' && u.department && !fouoKpiData[uid]);
    select.innerHTML = '<option value="">Выберите сотрудника</option>' + available.map(([uid,u]) => '<option value="' + escapeHtml(uid) + '">' + escapeHtml(u.name || 'Без имени') + ' — ' + escapeHtml(u.position || u.department || '') + '</option>').join('');
    if (available.some(([uid]) => uid === current)) select.value = current;
  }

  if (!entries.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">В рейтинге пока нет сотрудников.</td></tr>';
    return;
  }
  tbody.innerHTML = entries.map((x,index) => {
    const medal = index === 0 && x.kpi > 0 ? '👑 ' : (index + 1) + '. ';
    const level = x.kpi >= 80 ? '<span class="pos-pill green">Отличник</span>' : x.kpi >= 50 ? '<span class="pos-pill orange">Хорошист</span>' : '<span class="pos-pill red">Отстающий</span>';
    const statCell = (field) => admin
      ? '<div style="display:flex;justify-content:center;align-items:center;gap:5px;"><button class="btn-edit-row" onclick="changeKpiStat(\'' + x.uid + '\',\'' + field + '\',-1)">−</button><input aria-label="KPI ' + field + '" type="number" min="0" value="' + x[field] + '" onchange="setKpiStat(\'' + x.uid + '\',\'' + field + '\',this.value)" style="width:48px;text-align:center;padding:5px;border:1px solid var(--border-color);border-radius:5px;"><button class="btn-edit-row" onclick="changeKpiStat(\'' + x.uid + '\',\'' + field + '\',1)">+</button></div>'
      : '<strong>' + x[field] + '</strong>';
    return '<tr><td><strong>' + medal + escapeHtml(x.user.name || 'Без имени') + '</strong><div style="font-size:12px;color:var(--text-gray);">' + escapeHtml(x.user.position || x.user.department || '') + '</div></td><td style="text-align:center;">' + statCell('s') + '</td><td style="text-align:center;">' + statCell('e') + '</td><td style="text-align:center;">' + statCell('p') + '</td><td style="text-align:center;"><strong style="font-size:18px;color:var(--primary-blue);">' + x.kpi.toFixed(1) + '%</strong><div>' + level + '</div></td><td class="kpi-admin-column" style="text-align:center;' + (admin ? '' : 'display:none;') + '"><button class="btn-del-row" onclick="removeKpiEmployee(\'' + x.uid + '\')" title="Убрать из рейтинга">×</button></td></tr>';
  }).join('');
};

window.addKpiEmployee = async function() {
  if (!isKpiAdmin()) { alert('Добавлять сотрудников в KPI может только администратор.'); return; }
  const uid = document.getElementById('kpiAddEmployee')?.value;
  if (!uid || !allUsersData[uid]) { alert('Выберите сотрудника.'); return; }
  try { await set(ref(db, 'fouo/kpi/' + uid), { s: 0, e: 0, p: 0 }); }
  catch (e) { alert('Не удалось добавить сотрудника: ' + e.message); }
};

window.removeKpiEmployee = async function(uid) {
  if (!isKpiAdmin()) { alert('Удалять показатели может только администратор.'); return; }
  const user = allUsersData[uid];
  if (!confirm('Убрать ' + (user?.name || 'сотрудника') + ' из рейтинга KPI?')) return;
  try { await remove(ref(db, 'fouo/kpi/' + uid)); }
  catch (e) { alert('Не удалось удалить запись KPI: ' + e.message); }
};

window.changeKpiStat = async function(uid, field, amount) {
  if (!isKpiAdmin() || !['s','e','p'].includes(field)) return;
  const current = fouoKpiData[uid] || {s:0,e:0,p:0};
  await window.setKpiStat(uid, field, (Number(current[field]) || 0) + amount);
};

window.setKpiStat = async function(uid, field, value) {
  if (!isKpiAdmin() || !['s','e','p'].includes(field)) return;
  const amount = Math.max(0, Math.floor(Number(value) || 0));
  try { await set(ref(db, 'fouo/kpi/' + uid + '/' + field), amount); }
  catch (e) { alert('Не удалось обновить KPI: ' + e.message); }
};

window.resetKpiWeek = async function() {
  if (!isKpiAdmin()) return;
  if (!confirm('Начать новую неделю? Все показатели S, E и P будут сброшены до нуля.')) return;
  const updates = {};
  Object.keys(fouoKpiData || {}).forEach(uid => updates[uid] = {s:0,e:0,p:0});
  try { await set(fouoKpiRef, updates); }
  catch (e) { alert('Не удалось сбросить KPI: ' + e.message); }
};


// ---------- СЛУШАТЕЛЬ МЕРОПРИЯТИЙ ----------
onValue(fouoEventsRef, (snapshot) => {
  fouoEventsData = snapshot.exists() ? snapshot.val() : {};

  // Обновляем календарь в разделе ДСП и список мероприятий в личном кабинете.
  if (document.getElementById('fouoEventsBody')) {
    window.renderFouoEvents();
  }
  if (document.getElementById('cabinetEventsContent')) {
    window.renderCabinetEvents();
  }
});

window.saveFouoEvent = async function() {
  const editId = document.getElementById('eventEditId').value;
  const date = document.getElementById('eventDate').value;
  const dept = document.getElementById('eventDept').value.trim();
  const orgUid = document.getElementById('eventOrganizer').value;
  const coOrgUid = document.getElementById('eventCoOrganizer').value;
  const info = document.getElementById('eventInfo').value.trim();
  const shortInfo = document.getElementById('eventShortInfo').value.trim();

  if (!date || !info || !orgUid) { alert('Заполните обязательные поля (Дата, Инфо, Организатор)'); return; }

  const data = { date, dept, info, shortInfo, organizerUid: orgUid };
  if (coOrgUid) data.coOrganizerUid = coOrgUid;

  try {
    if (editId) {
        await update(ref(db, 'fouo/events/' + editId), data);
    } else {
        await set(push(fouoEventsRef), data);
    }
    document.getElementById('eventDate').value = '';
    document.getElementById('eventInfo').value = '';
    document.getElementById('eventShortInfo').value = '';
    document.getElementById('eventEditId').value = '';
    document.getElementById('btnCancelEditEvent').style.display = 'none';
    toggleFouoForm('eventForm');
  } catch (e) { alert('Ошибка: ' + e.message); }
};

window.deleteFouoEvent = async function(id) {
  if (confirm('Удалить мероприятие?')) {
    try { await remove(ref(db, 'fouo/events/' + id)); } catch (e) { alert(e.message); }
  }
};

window.cancelEditEvent = function() {
  document.getElementById('eventEditId').value = '';
  document.getElementById('eventDate').value = '';
  document.getElementById('eventInfo').value = '';
  document.getElementById('eventShortInfo').value = '';
  document.getElementById('btnCancelEditEvent').style.display = 'none';
  document.getElementById('btnSaveEvent').textContent = 'Сохранить';
};

window.renderFouoEvents = function() {
  const tbody = document.getElementById('fouoEventsBody');
  if (!tbody) return;
  tbody.innerHTML = '';

  const events = Object.entries(fouoEventsData || {})
    .filter(([, ev]) => ev && ev.date && ev.info)
    .sort((a, b) => new Date(a[1].date) - new Date(b[1].date));

  if (!events.length) {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Мероприятий пока нет</td></tr>';
    return;
  }

  events.forEach(([id, ev]) => {
    const users = allUsersData || {};
    const organizer = users[ev.organizerUid];
    const coOrganizer = ev.coOrganizerUid ? users[ev.coOrganizerUid] : null;
    const orgName = organizer?.name || 'Неизвестно';
    const coOrgHtml = coOrganizer
      ? `<div style="font-size:12px;color:var(--text-gray);margin-top:4px;">Соорганизатор: ${escapeHtml(coOrganizer.name || 'Неизвестно')}</div>`
      : '';
    const isParticipant = !!(currentUser && ev.participants && ev.participants[currentUser.uid]);
    const isStaff = currentUser && currentUser.role && currentUser.role !== 'user';
    let actions = '';

    if (currentUser && isStaff && currentUser.uid !== ev.organizerUid && currentUser.uid !== ev.coOrganizerUid) {
      actions += isParticipant
        ? `<button class="btn-view" style="padding:5px 9px;background:var(--danger);" onclick="leaveFouoEvent('${id}')">Открепиться</button>`
        : `<button class="btn-view" style="padding:5px 9px;" onclick="joinFouoEvent('${id}')">Участвовать</button>`;
    }
    if (currentUser && (currentUser.uid === ev.organizerUid || currentUser.role === 'admin')) {
      actions += ` <button class="btn-del-row" onclick="deleteFouoEvent('${id}')" title="Удалить">×</button>`;
    }

    const participantCount = ev.participants ? Object.keys(ev.participants).length : 0;
    const eventDate = new Date(ev.date);
    const dateLabel = Number.isNaN(eventDate.getTime()) ? escapeHtml(ev.date) : eventDate.toLocaleDateString('ru-RU');

    tbody.innerHTML += `
      <tr>
        <td>${dateLabel}</td>
        <td>${escapeHtml(ev.dept || '—')}</td>
        <td>${escapeHtml(orgName)}${coOrgHtml}</td>
        <td>${escapeHtml(ev.info)}</td>
        <td style="text-align:center;">
          <button class="btn-view" style="padding:4px 8px;" onclick="openParticipantsModal('${id}')">Участники (${participantCount})</button>
        </td>
        <td style="white-space:nowrap;">${actions || '—'}</td>
      </tr>
    `;
  });
};

window.joinFouoEvent = async function(eventId) {
  if (!currentUser || !currentUser.uid || !currentUser.role || currentUser.role === 'user') {
    alert('Для записи на мероприятие необходимо войти в подтверждённую учётную запись сотрудника.');
    return;
  }
  const ev = (fouoEventsData || {})[eventId];
  if (!ev) { alert('Мероприятие не найдено.'); return; }
  if (currentUser.uid === ev.organizerUid || currentUser.uid === ev.coOrganizerUid) {
    alert('Вы уже указаны организатором или соорганизатором этого мероприятия.');
    return;
  }
  try {
    await set(ref(db, 'fouo/events/' + eventId + '/participants/' + currentUser.uid), true);
  } catch (e) {
    alert('Не удалось прикрепиться к мероприятию: ' + e.message);
  }
};

window.leaveFouoEvent = async function(eventId) {
  if (!currentUser || !currentUser.uid) return;
  const ev = (fouoEventsData || {})[eventId];
  if (!ev || !ev.participants || !ev.participants[currentUser.uid]) return;
  try {
    await remove(ref(db, 'fouo/events/' + eventId + '/participants/' + currentUser.uid));
  } catch (e) {
    alert('Не удалось открепиться от мероприятия: ' + e.message);
  }
};

window.openParticipantsModal = function(eventId) {
  const ev = fouoEventsData[eventId];
  if (!ev) return;
  const modal = document.getElementById('participantsModal');
  const list = document.getElementById('participantsModalList');
  list.innerHTML = '';
  if (ev.participants) {
    const pUids = Object.keys(ev.participants);
    if (pUids.length > 0) {
      pUids.forEach(uid => {
        const u = allUsersData[uid];
        if (u) list.innerHTML += `<li style="padding:8px 0; border-bottom:1px solid #eee;">${escapeHtml(u.name || 'Без имени')} (${escapeHtml(u.position || 'Госслужащий')})</li>`;
      });
    } else {
      list.innerHTML = '<li>Пока никто не записался</li>';
    }
  } else {
    list.innerHTML = '<li>Пока никто не записался</li>';
  }
  modal.style.display = 'flex';
};

window.closeParticipantsModal = function() {
  document.getElementById('participantsModal').style.display = 'none';
};

window.openAddVehicleForm = function() {
  editingVehicleId = null;
  document.getElementById('vehDept').value = '';
  document.getElementById('vehPos').value = '';
  document.getElementById('vehModel').value = '';
  document.getElementById('vehPlate').value = '';
  document.getElementById('vehSiren').value = 'Да';
  document.getElementById('vehicleForm').style.display = 'block';
  document.getElementById('vehicleForm').scrollIntoView({ behavior: 'smooth' });
};

window.editFouoVehicle = function(id) {
  const veh = fouoVehiclesData[id];
  if (!veh) return;
  document.getElementById('vehDept').value = veh.dept;
  document.getElementById('vehPos').value = veh.pos;
  document.getElementById('vehModel').value = veh.model;
  document.getElementById('vehPlate').value = veh.plate;
  document.getElementById('vehSiren').value = veh.siren;
  editingVehicleId = id;
  document.getElementById('vehicleForm').style.display = 'block';
  document.getElementById('vehicleForm').scrollIntoView({ behavior: 'smooth' });
};

window.saveFouoVehicle = async function() {
  const dept = document.getElementById('vehDept').value.trim();
  const pos = document.getElementById('vehPos').value.trim();
  const model = document.getElementById('vehModel').value.trim();
  const plate = document.getElementById('vehPlate').value.trim();
  const siren = document.getElementById('vehSiren').value;

  if (!model || !plate) { alert('Заполните Марку и Номер'); return; }

  const data = { dept, pos, model, plate, siren };

  try {
    if (editingVehicleId) {
      await update(ref(db, 'fouo/vehicles/' + editingVehicleId), data);
      editingVehicleId = null;
    } else {
      await set(push(fouoVehiclesRef), data);
    }
    document.getElementById('vehDept').value = '';
    document.getElementById('vehPos').value = '';
    document.getElementById('vehModel').value = '';
    document.getElementById('vehPlate').value = '';
    document.getElementById('vehSiren').value = 'Да';
    document.getElementById('vehicleForm').style.display = 'none';
  } catch (e) { alert('Ошибка: ' + e.message); }
};

window.deleteFouoVehicle = async function(id) {
  if (confirm('Удалить автомобиль?')) {
    try { await remove(ref(db, 'fouo/vehicles/' + id)); } catch (e) { alert(e.message); }
  }
};

window.renderFouoSyncEmployees = function() {
  const container = document.getElementById('fouoSyncEmployeesBody');
  if (!container) return;
  container.innerHTML = '';

  const validUsers = Object.entries(allUsersData)
    .filter(([uid, u]) => u.status === 'Подтвержден' && u.role && u.role !== 'user' && u.department)
    .map(([uid, u]) => ({ ...u, uid }));

  if (validUsers.length === 0) {
    container.innerHTML = '<tr><td colspan="7" style="text-align:center;">Нет сотрудников</td></tr>';
    return;
  }

  const grouped = {};
  DEPARTMENTS.forEach(d => grouped[d] = []);
  validUsers.forEach(u => {
    if (!grouped[u.department]) grouped[u.department] = [];
    grouped[u.department].push(u);
  });

  const posOrder = [
    "Губернатор", "Первый заместитель губернатора", "Заместитель губернатора",
    "Руководитель Аппарата", "Министр", "Председатель", "Глава",
    "Начальник Управления", "Заместитель министра", "Заместитель председателя", "Депутат", "Заместитель главы",
    "Главный специалист", "Ведущий специалист", "Специалист", "Стажёр"
  ];

  const giverCanGive = canGiveReprimands(currentUser);

  for (const dept in grouped) {
    if (grouped[dept].length === 0) continue;

    const headerTr = document.createElement('tr');
    headerTr.className = 'fouo-dept-header';
    headerTr.innerHTML = `<td colspan="7">${dept}</td>`;
    container.appendChild(headerTr);

    grouped[dept].sort((a, b) => {
      let idxA = posOrder.indexOf(a.position);
      let idxB = posOrder.indexOf(b.position);
      if (idxA === -1) idxA = 99;
      if (idxB === -1) idxB = 99;
      return idxA - idxB;
    });

    grouped[dept].forEach(u => {
      let pillClass = 'blue';
      const p = u.position || '';
      if (p.includes('Губернатор') || p.includes('Министр') || p.includes('Руководитель') || p.includes('Председатель') || p.includes('Глава')) {
        pillClass = p.includes('Заместитель') ? 'orange' : 'red';
      } else if (p.includes('Начальник')) {
        pillClass = 'orange';
      }

      const rep = u.reprimands || 0;
      const repClass = rep > 0 ? 'style="color: red; font-weight: bold;"' : '';
      const nick = u.nickname || '-';
      const phone = u.phone || '-';

      const vkRaw = u.vk || '';
      const vkUrl = getVkUrl(vkRaw);
      let vkCell = '-';
      if (vkUrl) {
        vkCell = `<a href="${vkUrl}" target="_blank" rel="noopener noreferrer" title="VK: ${escapeHtml(vkRaw)}" style="display: inline-block; vertical-align: middle; text-decoration: none;">
          <svg width="24" height="24" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
            <rect width="48" height="48" rx="10" fill="#0077FF"/>
            <text x="24" y="33" font-family="Arial, Helvetica, sans-serif" font-size="19" font-weight="900" fill="#ffffff" text-anchor="middle">VK</text>
          </svg>
        </a>`;
      }

      let joinDate = '-';
      if (u.hireDate) {
        joinDate = new Date(u.hireDate).toLocaleDateString('ru-RU');
      } else if (activePersonnelData[u.uid] && activePersonnelData[u.uid].hireDate) {
        joinDate = new Date(activePersonnelData[u.uid].hireDate).toLocaleDateString('ru-RU');
      } else if (u.createdAt) {
        joinDate = new Date(u.createdAt).toLocaleDateString('ru-RU');
      }

      const canManageRep = giverCanGive && canReceiveReprimand(u);

      let repCell = `<span ${repClass}>${rep} / 3</span>`;
      if (canManageRep) {
        repCell += ` <button class="btn-edit-row" onclick="addReprimand('${u.uid}')" title="Добавить выговор" style="font-size:14px; padding:0 4px;">+</button>`;
        if (rep > 0) {
          repCell += ` <button class="btn-del-row" onclick="resetReprimands('${u.uid}')" title="Сбросить выговоры" style="font-size:14px;">↺</button>`;
        }
      }

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td style="text-align: center;"><strong>${u.name}</strong></td>
        <td style="text-align: center;"><span class="pos-pill ${pillClass}">${p || 'Не назначена'}</span></td>
        <td style="text-align: center;">${nick}</td>
        <td style="text-align: center;">${phone}</td>
        <td style="text-align: center;">${repCell}</td>
        <td style="text-align: center;">${vkCell}</td>
        <td style="text-align: center;">${joinDate}</td>
      `;
      container.appendChild(tr);
    });
  }
};

window.addReprimand = async function(uid) {
  if (!canGiveReprimands(currentUser)) {
    alert('У вас нет прав на выдачу выговоров.');
    return;
  }
  const user = allUsersData[uid];
  if (!user) return;
  if (currentUser.uid === uid) {
    alert('Нельзя выдать выговор самому себе.');
    return;
  }
  const newRep = (user.reprimands || 0) + 1;
  if (newRep > 3) { alert('Максимум — 3 выговора.'); return; }
  if (!confirm(`Добавить выговор сотруднику ${user.name}? (${newRep}/3)`)) return;
  try { await update(ref(db, 'users/' + uid), { reprimands: newRep }); }
  catch (e) { alert('Ошибка: ' + e.message); }
};

window.resetReprimands = async function(uid) {
  if (!canGiveReprimands(currentUser)) {
    alert('У вас нет прав на сброс выговоров.');
    return;
  }
  const user = allUsersData[uid];
  if (!user) return;
  if (currentUser.uid === uid) return;
  if (!confirm(`Сбросить все выговоры сотруднику ${user.name}?`)) return;
  try { await update(ref(db, 'users/' + uid), { reprimands: 0 }); }
  catch (e) { alert('Ошибка: ' + e.message); }
};

window.renderFouoPermissions = function() {
  const isAdmin = currentUser && rolesFouoAdmin.includes(currentUser.role);
  const btnVeh = document.getElementById('btnAddVehicle');
  if(btnVeh) btnVeh.style.display = isAdmin ? 'block' : 'none';
};

onValue(fouoVehiclesRef, (snapshot) => {
  const tbody = document.getElementById('fouoVehiclesBody');
  if(!tbody) return;
  tbody.innerHTML = '';
  if (snapshot.exists()) {
    fouoVehiclesData = snapshot.val();
    Object.entries(fouoVehiclesData).forEach(([id, veh]) => {
      const sirenHtml = veh.siren === 'Да' ? '<span style="color:var(--danger); font-weight:bold;">Да</span>' : '—';
      tbody.innerHTML += `
        <tr>
          <td>${veh.dept}</td>
          <td>${veh.pos}</td>
          <td><strong>${veh.model}</strong></td>
          <td><span style="font-family:monospace; font-weight:bold;">${veh.plate}</span></td>
          <td>${sirenHtml}</td>
          <td>
            <button class="btn-edit-row" onclick="editFouoVehicle('${id}')">✎</button>
            <button class="btn-del-row" onclick="deleteFouoVehicle('${id}')">×</button>
          </td>
        </tr>
      `;
    });
  } else {
    tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Автомобилей нет</td></tr>';
  }
});
