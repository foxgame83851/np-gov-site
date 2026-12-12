window.renderEdoArchive = function() {
  const tbody = document.getElementById('edoArchiveBody');
  if (!tbody) return;
  tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Функция архива в разработке</td></tr>';
};

window.switchEdoTab = function(tab) {
  if(tab === 'create') {
    document.getElementById('tabEdoCreate').classList.add('active');
    document.getElementById('tabEdoArchive').classList.remove('active');
    document.getElementById('edoCreateSection').style.display = 'block';
    document.getElementById('edoArchiveSection').style.display = 'none';
  } else {
    document.getElementById('tabEdoCreate').classList.remove('active');
    document.getElementById('tabEdoArchive').classList.add('active');
    document.getElementById('edoCreateSection').style.display = 'none';
    document.getElementById('edoArchiveSection').style.display = 'block';
    renderEdoArchive();
  }
};

window.updateEdoForm = function() {
  const ministry = document.getElementById('edoMinistry').value;
  const signerSelect = document.getElementById('edoSignerSelect');
  const docTypeSelect = document.getElementById('edoDocType');

  signerSelect.innerHTML = '<option value="">-- Выберите подписанта --</option>';
  docTypeSelect.innerHTML = '<option value="">-- Выберите тип --</option>';

  if(!ministry) return;

  for (const uid in allUsersData) {
    const u = allUsersData[uid];
    let isMatch = false;
    if(ministry === 'apparatus' && u.department === 'Аппарат Правительства') isMatch = true;
    if(ministry === 'min_internal' && u.department === 'Министерство внутренней региональной и муниципальной политики') isMatch = true;
    if(ministry === 'min_finance' && u.department === 'Министерство финансов и налогообложения') isMatch = true;
    if(ministry === 'min_construction' && u.department === 'Министерство строительства и инфраструктуры') isMatch = true;
    if(ministry === 'min_culture' && u.department === 'Министерство культуры и информационной политики') isMatch = true;

    if(isMatch && u.signature) {
      const opt = document.createElement('option');
      opt.value = uid;
      opt.textContent = `${u.name} (${u.position})`;
      signerSelect.appendChild(opt);
    }
  }

  const opts = ['Постановление', 'Распоряжение', 'Приказ', 'Письмо'];
  opts.forEach(o => {
    const opt = document.createElement('option');
    opt.value = o;
    opt.textContent = o;
    docTypeSelect.appendChild(opt);
  });
};

window.updateEdoDocTypeUI = function() {
  const type = document.getElementById('edoDocType').value;
  document.getElementById('edoRecipientGroup').style.display = (type === 'Письмо') ? 'block' : 'none';
};

window.previewEdo = function() {
  alert('Генерация ЭДО временно недоступна.');
};

window.downloadEdoJpg = function() {
  alert('Скачивание временно недоступно.');
};

window.publishEdo = function() {
  alert('Публикация временно недоступна.');
};
