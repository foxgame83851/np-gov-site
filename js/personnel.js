import { db, ref, set, update, remove, onValue } from './firebase-config.js';

window.loadUsersForSelect = function() {
  const select = document.getElementById('persUserSelect');
  const orgSelect = document.getElementById('eventOrganizer');
  const coOrgSelect = document.getElementById('eventCoOrganizer');

  if (select) {
    select.innerHTML = '<option value="">-- Выберите пользователя --</option>';
    for (const uid in allUsersData) {
      const u = allUsersData[uid];
      if (u.status === 'Подтвержден') {
        const opt = document.createElement('option');
        opt.value = uid;
        opt.textContent = `${u.name} (${u.position || 'Без должности'})`;
        select.appendChild(opt);
      }
    }
  }

  if (orgSelect) {
    orgSelect.innerHTML = '<option value="">-- Выберите --</option>';
    for (const uid in allUsersData) {
      const u = allUsersData[uid];
      if (u.status === 'Подтвержден' && u.role !== 'user') {
        const opt = document.createElement('option');
        opt.value = uid;
        opt.textContent = `${u.name} (${u.position || 'Госслужащий'})`;
        orgSelect.appendChild(opt);
      }
    }
  }

  if (coOrgSelect) {
    coOrgSelect.innerHTML = '<option value="">-- Нет --</option>';
    for (const uid in allUsersData) {
      const u = allUsersData[uid];
      if (u.status === 'Подтвержден' && u.role !== 'user') {
        const opt = document.createElement('option');
        opt.value = uid;
        opt.textContent = `${u.name} (${u.position || 'Госслужащий'})`;
        coOrgSelect.appendChild(opt);
      }
    }
  }
};

window.switchPersonnelTab = function(tab) {
  currentPersonnelTab = tab;
  if (tab === 'active') {
    document.getElementById('tabActive').classList.add('active');
    document.getElementById('tabArchive').classList.remove('active');
    document.getElementById('activeListContainer').style.display = 'block';
    document.getElementById('archiveListContainer').style.display = 'none';
  } else {
    document.getElementById('tabActive').classList.remove('active');
    document.getElementById('tabArchive').classList.add('active');
    document.getElementById('activeListContainer').style.display = 'none';
    document.getElementById('archiveListContainer').style.display = 'block';
  }
};

function clearPersonnelForm() {
  document.getElementById('persFullName').value = '';
  document.getElementById('persDob').value = '';
  document.getElementById('persPassport').value = '';
  document.getElementById('persMilitary').checked = false;
  document.getElementById('persEducation').value = '';
  document.getElementById('persPrevJob').value = '';
  document.getElementById('persHireDate').value = '';
  document.getElementById('persPosition').value = '';
  document.getElementById('persAwards').value = '';
  document.getElementById('persNotes').value = '';
  document.getElementById('personnelFormTitle').textContent = 'Создать новое дело';
}

window.fillPersonnelForm = function() {
  const uid = document.getElementById('persUserSelect').value;
  if (!uid) { clearPersonnelForm(); return; }

  const user = allUsersData[uid];
  const file = activePersonnelData[uid] || {};

  document.getElementById('persFullName').value = file.fullName || user.name;
  document.getElementById('persDob').value = file.dob || '';
  document.getElementById('persPassport').value = file.passport || '';
  document.getElementById('persMilitary').checked = (file.military === 'Да');
  document.getElementById('persEducation').value = file.education || '';
  document.getElementById('persPrevJob').value = file.prevJob || '';
  document.getElementById('persHireDate').value = file.hireDate || '';

  let posStr = '';
  if (user.position) posStr += user.position;
  if (user.department) posStr += (posStr ? ' / ' : '') + user.department;
  document.getElementById('persPosition').value = file.position || posStr || '';

  document.getElementById('persAwards').value = file.awards || '';
  document.getElementById('persNotes').value = file.notes || '';

  document.getElementById('personnelFormTitle').textContent = file.fullName ? 'Редактировать дело' : 'Создать новое дело';
};

window.savePersonnelFile = async function() {
  const uid = document.getElementById('persUserSelect').value;
  if (!uid) { alert('Выберите сотрудника!'); return; }

  const data = {
    fullName: document.getElementById('persFullName').value.trim(),
    dob: document.getElementById('persDob').value,
    passport: document.getElementById('persPassport').value.trim(),
    military: document.getElementById('persMilitary').checked ? 'Да' : 'Нет',
    education: document.getElementById('persEducation').value.trim(),
    prevJob: document.getElementById('persPrevJob').value.trim(),
    hireDate: document.getElementById('persHireDate').value,
    position: document.getElementById('persPosition').value.trim(),
    awards: document.getElementById('persAwards').value.trim(),
    notes: document.getElementById('persNotes').value.trim(),
    updatedAt: Date.now()
  };

  if (!data.fullName || !data.position) { alert('Заполните ФИО и Должность!'); return; }

  try {
    await update(ref(db, 'personnel/active/' + uid), data);

    if (data.hireDate) {
       await update(ref(db, 'users/' + uid), { hireDate: data.hireDate });
    }

    alert('Личное дело сохранено!');
    document.getElementById('persUserSelect').value = '';
    clearPersonnelForm();
  } catch (error) { alert('Ошибка при сохранении: ' + error.message); }
};

window.renderPersonnelLists = function() {
  const activeContainer = document.getElementById('activeListContainer');
  if (activeContainer) {
    activeContainer.innerHTML = '';
    let activeCount = 0;
    for (const uid in activePersonnelData) {
      const file = activePersonnelData[uid];
      activeCount++;
      activeContainer.innerHTML += `
        <div class="file-card">
          <div class="file-card-info">
            <h4>${file.fullName}</h4>
            <p>${file.position}</p>
          </div>
          <div class="file-actions">
            <button class="btn-view" onclick="viewPersonnelFile('${uid}', false)">Смотреть</button>
            <button class="btn-edit" onclick="editPersonnelFile('${uid}')">Ред.</button>
          </div>
        </div>
      `;
    }
    if (activeCount === 0) activeContainer.innerHTML = '<p style="color: var(--text-gray);">Активных дел нет.</p>';
  }

  const archiveContainer = document.getElementById('archiveListContainer');
  if (archiveContainer) {
    archiveContainer.innerHTML = '';
    let archiveCount = 0;
    for (const uid in archivePersonnelData) {
      const file = archivePersonnelData[uid];
      archiveCount++;
      archiveContainer.innerHTML += `
        <div class="file-card" style="border-left-color: var(--danger);">
          <div class="file-card-info">
            <h4>${file.fullName}</h4>
            <p style="color: var(--danger);">Уволен: ${file.dismissalDate || ''}</p>
          </div>
          <div class="file-actions">
            <button class="btn-view" style="background: var(--text-gray);" onclick="viewPersonnelFile('${uid}', true)">Смотреть</button>
          </div>
        </div>
      `;
    }
    if (archiveCount === 0) archiveContainer.innerHTML = '<p style="color: var(--text-gray);">Архив пуст.</p>';
  }
};

window.editPersonnelFile = function(uid) {
  if (archivePersonnelData[uid]) {
    alert('Нельзя редактировать дело уволенного сотрудника. Сначала восстановите его.');
    return;
  }
  document.getElementById('persUserSelect').value = uid;
  fillPersonnelForm();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.viewPersonnelFile = function(uid, isArchive) {
  currentViewingUid = uid;
  currentViewingIsArchive = isArchive;

  const file = isArchive ? archivePersonnelData[uid] : activePersonnelData[uid];
  const user = allUsersData[uid] || { name: file.fullName, email: 'Нет данных', department: '', position: '' };

  const dobStr = file.dob ? new Date(file.dob).toLocaleDateString('ru-RU') : 'Не указана';
  const hireStr = file.hireDate ? new Date(file.hireDate).toLocaleDateString('ru-RU') : 'Не указана';

  let actionBtn = '';
  let stampHtml = '';
  if (isArchive) {
    stampHtml = `<div class="stamp-dismissed">УВОЛЕН</div>`;
    actionBtn = `<button class="auth-submit" style="background: var(--success);" onclick="restoreEmployee()">Восстановить на службе</button>`;
  } else {
    actionBtn = `<button class="auth-submit" style="background: var(--danger);" onclick="dismissEmployee()">Уволить сотрудника</button>`;
  }

  document.getElementById('docViewContainer').innerHTML = `
    ${stampHtml}
    <div class="doc-header">
      <div class="doc-title">
        <h2>Личное дело</h2>
        <p>ПРАВИТЕЛЬСТВО НИЖЕГОРОДСКОЙ ОБЛАСТИ</p>
      </div>
      <div class="doc-photo">${file.fullName.split(' ').map(n=>n[0]).join('').substring(0,2)}</div>
    </div>

    <div class="doc-grid">
      <div class="doc-field"><div class="doc-label">ФИО</div><div class="doc-value">${file.fullName}</div></div>
      <div class="doc-field"><div class="doc-label">Дата рождения</div><div class="doc-value">${dobStr}</div></div>
      <div class="doc-field"><div class="doc-label">Серия и номер паспорта</div><div class="doc-value">${file.passport || 'Нет данных'}</div></div>
      <div class="doc-field"><div class="doc-label">Военный билет</div><div class="doc-value">${file.military || 'Нет'}</div></div>
      <div class="doc-field"><div class="doc-label">Образование</div><div class="doc-value">${file.education || 'Нет данных'}</div></div>
      <div class="doc-field"><div class="doc-label">Предыдущее место работы</div><div class="doc-value">${file.prevJob || 'Нет данных'}</div></div>
      <div class="doc-field"><div class="doc-label">Дата приёма на службу</div><div class="doc-value">${hireStr}</div></div>
      <div class="doc-field"><div class="doc-label">Подразделение</div><div class="doc-value">${user.department || 'Не назначено'}</div></div>
      <div class="doc-field"><div class="doc-label">Должность</div><div class="doc-value">${user.position || file.position || 'Не назначена'}</div></div>
      <div class="doc-field"><div class="doc-label">Email (учетная запись)</div><div class="doc-value">${user.email}</div></div>
      <div class="doc-field"><div class="doc-label">Статус в системе</div><div class="doc-value" style="color: ${isArchive ? 'var(--danger)' : 'var(--success)'};">${isArchive ? 'Уволен' : 'Действующий'}</div></div>
    </div>

    <div class="doc-block">
      <div class="doc-block-title">Награды и поощрения</div>
      <div class="doc-text-block">${file.awards || 'Отсутствуют'}</div>
    </div>
    <div class="doc-block">
      <div class="doc-block-title">Дополнительные сведения</div>
      <div class="doc-text-block">${file.notes || 'Нет дополнительных сведений.'}</div>
    </div>

    <div style="margin-top: 30px; border-top: 1px solid var(--border-color); padding-top: 20px;">
      ${actionBtn}
    </div>
  `;

  navigate('personnel-view');
};

window.dismissEmployee = async function() {
  if (!confirm('Вы уверены, что хотите уволить сотрудника? Дело переместится в архив.')) return;

  const uid = currentViewingUid;
  const file = activePersonnelData[uid];
  if (!file) return;

  try {
    const archiveData = { ...file, dismissalDate: new Date().toLocaleDateString('ru-RU') };
    await set(ref(db, 'personnel/archive/' + uid), archiveData);
    await remove(ref(db, 'personnel/active/' + uid));
    await update(ref(db, 'users/' + uid), { status: 'Уволен', role: 'user', department: '', position: '' });

    alert('Сотрудник уволен, дело в архиве.');
    navigate('personnel');
  } catch (error) { alert('Ошибка при увольнении: ' + error.message); }
};

window.restoreEmployee = async function() {
  if (!confirm('Восстановить сотрудника на службе?')) return;

  const uid = currentViewingUid;
  const file = archivePersonnelData[uid];
  if (!file) return;

  try {
    const { dismissalDate, ...restoreData } = file;
    await set(ref(db, 'personnel/active/' + uid), restoreData);
    await remove(ref(db, 'personnel/archive/' + uid));
    await update(ref(db, 'users/' + uid), { status: 'Подтвержден' });

    alert('Сотрудник восстановлен!');
    navigate('personnel');
  } catch (error) { alert('Ошибка при восстановлении: ' + error.message); }
};

onValue(ref(db, 'personnel/active'), (snapshot) => {
  activePersonnelData = snapshot.exists() ? snapshot.val() : {};
  renderPersonnelLists();
});
onValue(ref(db, 'personnel/archive'), (snapshot) => {
  archivePersonnelData = snapshot.exists() ? snapshot.val() : {};
  renderPersonnelLists();
});
