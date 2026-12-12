import { db, auth, ref, set, update, get, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from './firebase-config.js';

window.updateAuthUI = function() {
  const btn = document.getElementById('headerAuthBtn');
  const adminNav = document.getElementById('adminNavItem');
  const fouoNav = document.getElementById('fouoNavItem');

  if (currentUser) {
    const surname = currentUser.name ? currentUser.name.split(/\s+/)[0] : 'Гражданин';
    btn.textContent = `Кабинет (${surname})`;
    btn.classList.add('logged-in');

    adminNav.style.display = currentUser.role === 'admin' ? 'block' : 'none';

    if (currentUser.role && currentUser.role !== 'user') {
      fouoNav.style.display = 'block';
    } else {
      fouoNav.style.display = 'none';
    }

    const sigInfo = document.getElementById('cabinetSignatureInfo');
    const btnSig = document.getElementById('btnGenerateSignature');
    if (sigInfo && btnSig) {
      if (currentUser.signature) {
        sigInfo.innerHTML = `<strong>Сертификат:</strong> ${currentUser.signature.certId}<br>
                             <strong>Владелец:</strong> ${currentUser.signature.owner}<br>
                             <strong>Действителен до:</strong> ${currentUser.signature.validTo}`;
        btnSig.textContent = 'Обновить ЭП';
        btnSig.style.background = '#6c757d';
      } else {
        sigInfo.innerHTML = 'У вас еще нет ЭП.';
        btnSig.textContent = 'Создать ЭП';
        btnSig.style.background = 'var(--primary-blue)';
      }
    }
  } else {
    btn.textContent = 'Вход / Регистрация';
    btn.classList.remove('logged-in');
    adminNav.style.display = 'none';
    fouoNav.style.display = 'none';
  }
  if (typeof updateNewsCreatorVisibility === 'function') updateNewsCreatorVisibility();
};

window.handleHeaderAuthClick = function() { if (currentUser) navigate('cabinet'); else navigate('login'); };
window.logout = async function() { await signOut(auth); navigate('home'); };

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = document.getElementById('regName').value.trim();
  const email = document.getElementById('regEmail').value.trim();
  const pass = document.getElementById('regPassword').value;
  const errorEl = document.getElementById('regError');
  errorEl.style.display = 'none';

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
    const user = userCredential.user;
    const role = email === 'admin@nobl.rp' ? 'admin' : 'user';
    const status = role === 'admin' ? 'Подтвержден' : 'Ожидает';

    await set(ref(db, 'users/' + user.uid), {
      name, email, role, status,
      department: '', position: '',
      nickname: '', vk: '', phone: '',
      createdAt: Date.now()
    });
    navigate('cabinet');
    e.target.reset();
  } catch (err) {
    alert('Ошибка: ' + err.message);
    errorEl.textContent = 'Ошибка: ' + err.message;
    errorEl.style.display = 'block';
  }
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPassword').value;
  const errorEl = document.getElementById('loginError');
  errorEl.style.display = 'none';
  try {
    await signInWithEmailAndPassword(auth, email, pass);
    navigate('cabinet');
    e.target.reset();
  } catch (err) {
    alert('Ошибка: ' + err.message);
    errorEl.textContent = 'Неверный Email или пароль.';
    errorEl.style.display = 'block';
  }
});

window.saveCabinetName = async function() {
  if (!currentUser) return;
  const newName = document.getElementById('cabinetEditName').value.trim();
  if (!newName) { alert('Введите ФИО!'); return; }
  if (newName === currentUser.name) { alert('Вы не изменили ФИО.'); return; }

  try {
    let updates = { name: newName };
    if (currentUser.signature) updates['signature/owner'] = newName;
    await update(ref(db, 'users/' + currentUser.uid), updates);
    alert('ФИО успешно изменено!');
  } catch (e) {
    alert('Ошибка при сохранении: ' + e.message);
  }
};

window.saveCabinetContacts = async function() {
  if (!currentUser) return;
  const nickname = document.getElementById('cabinetEditNickname').value.trim();
  const phone    = document.getElementById('cabinetEditPhone').value.trim();
  const vk       = document.getElementById('cabinetEditVk').value.trim();
  try {
    await update(ref(db, 'users/' + currentUser.uid), { nickname, phone, vk });
    alert('Контактные данные сохранены!');
  } catch (e) { alert('Ошибка при сохранении: ' + e.message); }
};

window.generateSignature = async function() {
  if (!currentUser) return;
  if (!confirm('Сгенерировать новую электронную подпись? Старая будет недействительна.')) return;

  const certId = Array.from({length: 16}, () => Math.floor(Math.random()*16).toString(16)).join('').toUpperCase();
  const today = new Date();
  const nextYear = new Date();
  nextYear.setFullYear(today.getFullYear() + 1);
  const validFrom = today.toLocaleDateString('ru-RU');
  const validTo = nextYear.toLocaleDateString('ru-RU');

  const sigData = {
    certId: `MOTION0${certId}PROJECT`,
    owner: currentUser.name,
    validFrom: validFrom,
    validTo: validTo
  };

  try {
    await update(ref(db, 'users/' + currentUser.uid), { signature: sigData });
    alert('Электронная подпись успешно создана!');
  } catch (e) {
    alert('Ошибка при создании ЭП: ' + e.message);
  }
};
