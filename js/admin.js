import { db, ref, update } from './firebase-config.js';
import { DEPARTMENTS, POSITIONS } from './constants.js';
import { calculateRole } from './utils.js';

window.renderAdminPanel = function() {
  const tbody = document.getElementById('adminTableBody');
  if(!tbody) return;
  if(!currentUser) return;
  tbody.innerHTML = '';

  const users = allUsersData;
  let hasUsers = false;

  let deptOptions = `<option value="">-- Нет --</option>` + DEPARTMENTS.map(d => `<option value="${d}">${d}</option>`).join('');
  let posOptions = `<option value="">-- Нет --</option>` + POSITIONS.map(p => `<option value="${p}">${p}</option>`).join('');

  for (const uid in users) {
    const user = users[uid];
    if (uid === currentUser.uid) continue;

    hasUsers = true;
    const isApproved = user.status === 'Подтвержден';

    let userDeptOptions = deptOptions.replace(`value="${user.department}"`, `value="${user.department}" selected`);
    let userPosOptions = posOptions.replace(`value="${user.position}"`, `value="${user.position}" selected`);

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <input type="text" style="width: 100%; min-width: 150px; padding: 8px; border: 1px solid var(--border-color); border-radius: 4px; font-family: var(--font-main); font-size: 13px;"
               value="${user.name}" onchange="changeUserName('${uid}', this)">
      </td>
      <td>${user.email}</td>
      <td><input type="text" style="width: 100px; padding: 8px; border: 1px solid var(--border-color); border-radius: 4px; font-size: 13px;" value="${user.nickname || ''}" onchange="changeUserField('${uid}', 'nickname', this)"></td>
      <td><input type="text" style="width: 100px; padding: 8px; border: 1px solid var(--border-color); border-radius: 4px; font-size: 13px;" value="${user.vk || ''}" onchange="changeUserField('${uid}', 'vk', this)"></td>
      <td><select class="role-select" onchange="changeUserDept('${uid}', this)">${userDeptOptions}</select></td>
      <td><select class="role-select" onchange="changeUserPos('${uid}', this)">${userPosOptions}</select></td>
      <td><span class="status-badge ${isApproved ? 'approved' : ''}" style="margin:0;">${user.status}</span></td>
      <td>${isApproved ? '<button class="btn-approve" disabled>Одобрен</button>' : `<button class="btn-approve" onclick="approveUser('${uid}')">Подтвердить</button>`}</td>
    `;
    tbody.appendChild(tr);
  }
  if (!hasUsers) tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;">Нет других пользователей</td></tr>';
};

window.changeUserName = async function(uid, inputElement) {
  const newName = inputElement.value.trim();
  if (!newName) { alert('ФИО не может быть пустым'); renderAdminPanel(); return; }
  try {
    const userData = allUsersData[uid];
    let updates = { name: newName };
    if (userData && userData.signature) updates['signature/owner'] = newName;
    await update(ref(db, 'users/' + uid), updates);
    inputElement.style.borderColor = 'var(--success)';
    setTimeout(() => inputElement.style.borderColor = 'var(--border-color)', 2000);
  } catch (e) { alert('Ошибка: ' + e.message); }
};

window.changeUserField = async function(uid, field, inputElement) {
  const val = inputElement.value.trim();
  try {
    await update(ref(db, 'users/' + uid), { [field]: val });
    inputElement.style.borderColor = 'var(--success)';
    setTimeout(() => inputElement.style.borderColor = 'var(--border-color)', 2000);
  } catch (e) { alert('Ошибка: ' + e.message); }
};

window.changeUserDept = async function(uid, selectElement) {
  const newDept = selectElement.value;
  try {
    const userData = allUsersData[uid];
    const newRole = calculateRole(newDept, userData.position);
    await update(ref(db, 'users/' + uid), { department: newDept, role: newRole });
    selectElement.style.borderColor = 'var(--success)';
    setTimeout(() => selectElement.style.borderColor = 'var(--border-color)', 2000);
  } catch (e) { alert('Ошибка: ' + e.message); }
};

window.changeUserPos = async function(uid, selectElement) {
  const newPos = selectElement.value;
  try {
    const userData = allUsersData[uid];
    const newRole = calculateRole(userData.department, newPos);
    await update(ref(db, 'users/' + uid), { position: newPos, role: newRole });
    selectElement.style.borderColor = 'var(--success)';
    setTimeout(() => selectElement.style.borderColor = 'var(--border-color)', 2000);
  } catch (e) { alert('Ошибка: ' + e.message); }
};

window.approveUser = async function(uid) {
  try { await update(ref(db, 'users/' + uid), { status: 'Подтвержден' }); } catch (error) { alert(error.message); }
};

window.switchAdminTab = function(tab) {
  if (tab === 'users') {
    document.getElementById('tabAdminUsers').classList.add('active');
    document.getElementById('tabAdminOrg').classList.remove('active');
    document.getElementById('adminUsersSection').style.display = 'block';
    document.getElementById('adminOrgSection').style.display = 'none';
  } else {
    document.getElementById('tabAdminUsers').classList.remove('active');
    document.getElementById('tabAdminOrg').classList.add('active');
    document.getElementById('adminUsersSection').style.display = 'none';
    document.getElementById('adminOrgSection').style.display = 'block';
    loadAdminOrgForm();
  }
};
