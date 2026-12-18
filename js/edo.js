import { db, ref, set, get, push, remove, onValue } from './firebase-config.js';
import { escapeHtml, canCreateEdo } from './utils.js';

const EDO_TYPES = ['Указ', 'Постановление', 'Распоряжение', 'Приказ', 'Письмо'];
const GAME_NOTICE = 'ИГРОВОЙ ДОКУМЕНТ · НЕ ЯВЛЯЕТСЯ ОФИЦИАЛЬНЫМ НОРМАТИВНЫМ ПРАВОВЫМ АКТОМ';
let edoArchiveUnsubscribe = null;

function getEdoElement(id) {
    return document.getElementById(id);
}

function getEdoSigner(uid) {
    return (typeof allUsersData !== 'undefined' && allUsersData && allUsersData[uid]) || null;
}

function getSignerDepartment(signer) {
    return String(signer?.department || signer?.ministry || signer?.organization || 'Правительство Нижегородской области').trim();
}

function canSignEdo(signer) {
    if (!signer || signer.status !== 'Подтвержден' || !signer.signature) return false;
    const position = String(signer.position || '').toLowerCase();
    const department = getSignerDepartment(signer);
    return signer.role === 'admin'
        || signer.role === 'governor'
        || signer.role === 'deputy_governor'
        || department === 'Аппарат Правительства'
        || position.includes('министр')
        || position.includes('губернатор')
        || position.includes('заместитель губернатора');
}

function getAvailableEdoTypes(signer) {
    if (!signer) return [];
    const position = String(signer.position || '').toLowerCase();
    const isAdminOrGovernor = signer.role === 'admin'
        || signer.role === 'governor'
        || position.includes('губернатор');
    const isDeputyOrApparatus = signer.role === 'deputy_governor'
        || position.includes('заместитель губернатора')
        || getSignerDepartment(signer) === 'Аппарат Правительства';
    const isMinister = position.includes('министр');

    if (isAdminOrGovernor) return EDO_TYPES.slice();
    if (isDeputyOrApparatus) return ['Постановление', 'Распоряжение', 'Письмо'];
    if (isMinister) return ['Приказ', 'Письмо'];
    return [];
}

function appendOption(select, value, label) {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    select.appendChild(option);
}

window.switchEdoTab = function(tab) {
    const createTab = getEdoElement('tabEdoCreate');
    const archiveTab = getEdoElement('tabEdoArchive');
    const createSection = getEdoElement('edoCreateSection');
    const archiveSection = getEdoElement('edoArchiveSection');
    if (!createTab || !archiveTab || !createSection || !archiveSection) return;

    const showCreate = tab === 'create';
    createTab.classList.toggle('active', showCreate);
    archiveTab.classList.toggle('active', !showCreate);
    createSection.style.display = showCreate ? 'block' : 'none';
    archiveSection.style.display = showCreate ? 'none' : 'block';
    if (!showCreate) window.renderEdoArchive();
};

window.updateEdoFormTypes = function() {
    const departmentSelect = getEdoElement('edoDepartmentSelect');
    const signerSelect = getEdoElement('edoSignerSelect');
    if (!departmentSelect || !signerSelect) return;

    const previousDepartment = departmentSelect.value;
    const previousSigner = signerSelect.value;
    const departments = new Set();

    Object.values(typeof allUsersData !== 'undefined' && allUsersData ? allUsersData : {}).forEach(user => {
        if (canSignEdo(user)) departments.add(getSignerDepartment(user));
    });

    departmentSelect.innerHTML = '';
    appendOption(departmentSelect, '', '-- Выберите ведомство --');
    [...departments].sort((a, b) => a.localeCompare(b, 'ru')).forEach(dept => appendOption(departmentSelect, dept, dept));
    departmentSelect.value = departments.has(previousDepartment) ? previousDepartment : '';

    signerSelect.innerHTML = '';
    appendOption(signerSelect, '', '-- Выберите подписанта --');
    Object.entries(typeof allUsersData !== 'undefined' && allUsersData ? allUsersData : {})
        .filter(([, user]) => canSignEdo(user) && (!departmentSelect.value || getSignerDepartment(user) === departmentSelect.value))
        .sort((a, b) => String(a[1].name || '').localeCompare(String(b[1].name || ''), 'ru'))
        .forEach(([uid, user]) => appendOption(
            signerSelect,
            uid,
            `${user.name || 'Без имени'} (${user.position || 'Госслужащий'})`
        ));

    signerSelect.value = [...signerSelect.options].some(option => option.value === previousSigner) ? previousSigner : '';
    window.updateEdoDocTypeOptions();
};

window.updateEdoDocTypeOptions = function() {
    const signerSelect = getEdoElement('edoSignerSelect');
    const typeSelect = getEdoElement('edoDocType');
    if (!signerSelect || !typeSelect) return;

    const previousType = typeSelect.value;
    const signer = getEdoSigner(signerSelect.value);
    const availableTypes = getAvailableEdoTypes(signer);
    typeSelect.innerHTML = '';
    appendOption(typeSelect, '', '-- Выберите тип --');
    availableTypes.forEach(type => appendOption(typeSelect, type, type));
    typeSelect.value = availableTypes.includes(previousType) ? previousType : '';
    window.updateEdoDocTypeUI();
};

window.updateEdoDocTypeUI = function() {
    const typeSelect = getEdoElement('edoDocType');
    if (!typeSelect) return;
    const isLetter = typeSelect.value === 'Письмо';
    const recipient = getEdoElement('edoRecipientGroup');
    const greeting = getEdoElement('edoGreetingGroup');
    if (recipient) recipient.style.display = isLetter ? 'block' : 'none';
    if (greeting) greeting.style.display = isLetter ? 'block' : 'none';
    const titleGroup = getEdoElement('edoTitleGroup');
    if (titleGroup) titleGroup.style.display = isLetter ? 'none' : 'block';
};

function formatSignerShortName(fullName) {
    const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 3) {
        return `${parts[1][0].toLocaleUpperCase('ru-RU')}.${parts[2][0].toLocaleUpperCase('ru-RU')}. ${parts[0]}`;
    }
    if (parts.length === 2) {
        return `${parts[1][0].toLocaleUpperCase('ru-RU')}. ${parts[0]}`;
    }
    return parts[0] || 'Без имени';
}

function getEdoSignatureBlock(signer, documentType = 'Письмо') {
    const signature = signer.signature || {};
    const owner = signature.owner || signer.name || 'Не указан';
    const certificate = signature.certId || 'Не указан';
    const validFrom = signature.validFrom || '—';
    const validTo = signature.validTo || '—';
    // Не подменяем должность подписанта: постановление или распоряжение
    // может подписывать уполномоченный заместитель, а не только губернатор.
    const position = signer.position || (
        signer.role === 'governor' ? 'Губернатор' :
        signer.role === 'deputy_governor' ? 'Заместитель губернатора' :
        documentType === 'Приказ' ? 'Руководитель ведомства' : 'Уполномоченное лицо'
    );

    return `
      <section class="edo-signature-area" aria-label="Подписание документа">
        <div class="edo-signature-position">${escapeHtml(position)}</div>
        <div class="ep-block" role="group" aria-label="Сведения об электронной подписи игрового документа">
          <div class="ep-header">
            <div class="ep-icon">
              <img src="./logo.png" alt="" class="ep-emblem">
            </div>
            <div class="ep-text-top">
              Подлинник электронного документа, подписанного ЭП,<br>
              хранится в системе электронного документооборота
            </div>
          </div>
          <div class="ep-black-bar">СВЕДЕНИЯ О СЕРТИФИКАТЕ ЭП</div>
          <div class="ep-details">
            <strong>Сертификат:</strong> ${escapeHtml(certificate)}<br>
            <strong>Кому выдан:</strong> ${escapeHtml(owner)}<br>
            <strong>Действителен:</strong> с ${escapeHtml(validFrom)} до ${escapeHtml(validTo)}
          </div>
        </div>
        <div class="edo-signature-name">${escapeHtml(formatSignerShortName(signer.name))}</div>
      </section>
    `;
}

function getDocumentHeader(type, department) {
    const titleByType = {
        'Указ': 'У К А З',
        'Постановление': 'П О С Т А Н О В Л Е Н И Е',
        'Распоряжение': 'Р А С П О Р Я Ж Е Н И Е',
        'Приказ': 'П Р И К А З'
    };
    const authorityByType = {
        'Указ': 'ГУБЕРНАТОРА НИЖЕГОРОДСКОЙ ОБЛАСТИ',
        'Постановление': 'ПРАВИТЕЛЬСТВА НИЖЕГОРОДСКОЙ ОБЛАСТИ',
        'Распоряжение': 'ПРАВИТЕЛЬСТВО НИЖЕГОРОДСКОЙ ОБЛАСТИ'
    };
    const isGovernorAct = type === 'Указ';
    const authority = authorityByType[type] || escapeHtml(department).toUpperCase();
    const headerClass = type === 'Постановление'
        ? 'resolution'
        : isGovernorAct
            ? 'governor'
            : type === 'Распоряжение'
                ? 'order'
                : 'department';

    return `
      <header class="edo-document-header edo-document-header--${headerClass}">
        <img class="edo-document-coat" src="./coat.png" alt="Герб игрового региона">
        ${type === 'Приказ' || type === 'Распоряжение' ? `
        <div class="edo-document-authority">${authority}</div>
        <h1 class="edo-document-kind">${titleByType[type] || 'ДОКУМЕНТ'}</h1>
        ` : `
        <h1 class="edo-document-kind">${titleByType[type] || 'ДОКУМЕНТ'}</h1>
        <div class="edo-document-authority">${authority}</div>
        `}
      </header>
    `;
}

function getDocumentMeta(date, number, type) {
    const dateLabel = escapeHtml(date);
    const numberLabel = escapeHtml(number);
    return `
      <div class="edo-document-meta edo-document-meta--${type === 'Указ' ? 'ukaz' : type === 'Распоряжение' ? 'order' : type === 'Постановление' ? 'resolution' : 'department'}">
        <span class="edo-meta-date">${dateLabel}</span>
        <span class="edo-meta-number">№ <strong>${numberLabel}</strong></span>
      </div>
      ${type === 'Приказ' ? `
      <div class="edo-document-city" aria-label="Место издания документа">
        <span class="edo-document-city-bracket edo-document-city-bracket--left" aria-hidden="true"></span>
        <span>г. Южный</span>
        <span class="edo-document-city-bracket edo-document-city-bracket--right" aria-hidden="true"></span>
      </div>` : ''}
    `;
}

function formatDocumentBody(body) {
    return body.split(/\r?\n/).map(line => line.trim()).filter(Boolean)
        .map(line => `<p>${escapeHtml(line).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</p>`).join('');
}

function getLetterheadTitle(signer, department) {
    const position = String(signer?.position || '').toLowerCase();
    if (position.includes('первый заместитель губернатора')) return 'Первый заместитель Губернатора Нижегородской области';
    if (position.includes('заместитель губернатора')) return 'Заместитель Губернатора Нижегородской области';
    return department;
}

function getLetterMarkup(signer, type, department, date, number, recipient, greeting, title, bodyHtml) {
    const salutation = greeting;
    return `
      <header class="edo-letter-header">
        <div class="edo-letter-sender">
          <div class="edo-letter-coat-wrap">
            <img class="edo-document-coat edo-letter-coat" src="./coat.png" alt="Герб игрового региона">
          </div>
          <strong>${escapeHtml(getLetterheadTitle(signer, department))}</strong>
          <span>Адрес места нахождения: ул. Карла Маркса, д. 2, 603092</span>
          <span>тел. 444-22-05, факс 444-22-06</span>
          <span>e-mail: mvp@nn-reg.ru</span>
        </div>
        <div class="edo-letter-recipient">${escapeHtml(recipient).replace(/\r?\n/g, '<br>')}</div>
      </header>
      <div class="edo-letter-meta">
        <span class="edo-letter-date">${escapeHtml(date)}</span>
        <span class="edo-letter-number">№ <strong>${escapeHtml(number)}</strong></span>
      </div>
      ${salutation ? `<p class="edo-letter-greeting">${escapeHtml(salutation)}</p>` : ''}
      <div class="a4-body edo-letter-body">${bodyHtml}</div>
      ${getEdoSignatureBlock(signer, type)}
    `;
}

window.previewEdo = function() {
    if (!canCreateEdo(currentUser)) {
        alert('У вас нет прав на создание документов.');
        return;
    }

    const department = getEdoElement('edoDepartmentSelect')?.value || '';
    const signerUid = getEdoElement('edoSignerSelect')?.value || '';
    const type = getEdoElement('edoDocType')?.value || '';
    const date = getEdoElement('edoDate')?.value.trim() || '__.__.____';
    const number = getEdoElement('edoNumber')?.value.trim() || '___';
    const title = getEdoElement('edoTitle')?.value.trim() || '';
    const body = getEdoElement('edoBody')?.value.trim() || '';
    const recipient = getEdoElement('edoRecipient')?.value.trim() || '';
    const greeting = getEdoElement('edoGreeting')?.value.trim() || '';

    if (!department || !signerUid || !type || (type !== 'Письмо' && !title) || !body) {
        alert(type === 'Письмо'
            ? 'Выберите ведомство, подписанта и тип документа, заполните текст письма.'
            : 'Выберите ведомство, подписанта и тип документа, заполните заголовок и текст.');
        return;
    }

    const signer = getEdoSigner(signerUid);
    if (!signer || !getAvailableEdoTypes(signer).includes(type)) {
        alert('Выбранный подписант не имеет полномочий для этого типа документа.');
        return;
    }
    if (type === 'Письмо' && !recipient) {
        alert('Укажите адресата письма.');
        return;
    }

    const bodyHtml = formatDocumentBody(body);
    const heading = type === 'Письмо'
        ? getLetterMarkup(signer, type, department, date, number, recipient, greeting, title, bodyHtml)
        : `
          ${getDocumentHeader(type, department)}
          ${getDocumentMeta(date, number, type)}
          <h2 class="edo-document-title edo-document-title--${type === "Распоряжение" ? "order" : type === "Постановление" ? "resolution" : type === "Указ" ? "ukaz" : "department"}">${escapeHtml(title)}</h2>
          <div class="a4-body">${bodyHtml}</div>
          ${getEdoSignatureBlock(signer, type)}
        `;

    const preview = getEdoElement('edoPreview');
    preview.innerHTML = `
      <article class="edo-document">
        ${heading}
        <footer class="doc-disclaimer">${GAME_NOTICE}</footer>
      </article>
    `;
    getEdoElement('btnPublishEdo').style.display = 'block';
    getEdoElement('btnDownloadEdo').style.display = 'block';
};

window.downloadEdoJpg = function() {
    const element = getEdoElement('edoPreview');
    if (!element || !element.querySelector('.edo-document')) return;
    if (typeof html2canvas !== 'function') {
        alert('Не удалось загрузить модуль экспорта изображения.');
        return;
    }

    html2canvas(element, { scale: 2, useCORS: true, backgroundColor: '#ffffff' })
        .then(canvas => {
            const link = document.createElement('a');
            link.download = `Игровой_документ_${Date.now()}.jpg`;
            link.href = canvas.toDataURL('image/jpeg', 0.95);
            link.click();
        })
        .catch(error => alert('Ошибка при создании изображения: ' + error.message));
};

window.publishEdo = async function() {
    if (!canCreateEdo(currentUser)) {
        alert('У вас нет прав на сохранение документов.');
        return;
    }

    const signerUid = getEdoElement('edoSignerSelect')?.value || '';
    const signer = getEdoSigner(signerUid);
    const type = getEdoElement('edoDocType')?.value || '';
    const department = getEdoElement('edoDepartmentSelect')?.value || '';
    const title = getEdoElement('edoTitle')?.value.trim() || '';
    const htmlContent = getEdoElement('edoPreview')?.innerHTML || '';
    if (!signer || !canSignEdo(signer) || !department
        || getSignerDepartment(signer) !== department
        || !getAvailableEdoTypes(signer).includes(type)
        || (type !== 'Письмо' && !title) || !htmlContent
        || !getEdoElement('edoPreview')?.querySelector('.edo-document')) {
        alert('Данные документа или полномочия подписанта изменились. Проверьте форму и сформируйте документ заново.');
        return;
    }

    const docData = {
        type,
        category: ({
            'Указ': 'governor-decrees',
            'Постановление': 'government-resolutions',
            'Распоряжение': 'government-orders',
            'Приказ': 'ministry-orders'
        })[type] || '',
        date: getEdoElement('edoDate').value.trim(),
        number: getEdoElement('edoNumber').value.trim(),
        title: title || (type === 'Письмо' ? `Письмо: ${getEdoElement('edoRecipient').value.trim()}` : ''),
        department,
        signerUid,
        createdBy: currentUser.uid,
        signerName: signer.name || 'Неизвестно',
        signerPosition: signer.position || '',
        html: htmlContent,
        createdAt: Date.now(),
        isPublic: getEdoElement('edoPublishPublic').checked
    };

    try {
        await set(push(ref(db, 'edo_archive')), docData);
        if (docData.isPublic) await set(push(ref(db, 'public_docs')), docData);
        alert('Документ сохранён в архив.');

        getEdoElement('edoTitle').value = '';
        getEdoElement('edoBody').value = '';
        getEdoElement('edoPreview').innerHTML = '<div class="edo-empty-preview">Заполните параметры и нажмите «Сформировать документ»</div>';
        getEdoElement('btnPublishEdo').style.display = 'none';
        getEdoElement('btnDownloadEdo').style.display = 'none';
        getEdoElement('edoPublishPublic').checked = false;
    } catch (error) {
        alert('Ошибка при сохранении: ' + error.message);
    }
};

window.renderEdoArchive = function() {
    const tbody = getEdoElement('edoArchiveBody');
    if (!tbody) return;
    if (edoArchiveUnsubscribe) {
        edoArchiveUnsubscribe();
        edoArchiveUnsubscribe = null;
    }

    edoArchiveUnsubscribe = onValue(ref(db, 'edo_archive'), snapshot => {
        tbody.innerHTML = '';
        if (!snapshot.exists()) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Архив пуст</td></tr>';
            return;
        }

        const docs = Object.entries(snapshot.val()).sort((a, b) => (b[1].createdAt || 0) - (a[1].createdAt || 0));
        docs.forEach(([id, doc]) => {
            const row = document.createElement('tr');
            const values = [doc.date || '—', doc.type || '—', doc.signerName || '—', doc.title || '—'];
            values.forEach(value => {
                const cell = document.createElement('td');
                cell.textContent = value;
                row.appendChild(cell);
            });

            const actions = document.createElement('td');
            const viewButton = document.createElement('button');
            viewButton.className = 'btn-view';
            viewButton.textContent = 'Смотреть';
            viewButton.addEventListener('click', () => window.viewEdoArchiveDoc(id));
            actions.append(viewButton);
            if (currentUser && (currentUser.role === 'admin' || doc.createdBy === currentUser.uid)) {
                const deleteButton = document.createElement('button');
                deleteButton.className = 'btn-del-row';
                deleteButton.textContent = '×';
                deleteButton.setAttribute('aria-label', 'Удалить документ');
                deleteButton.addEventListener('click', () => window.deleteEdoDoc(id));
                actions.append(deleteButton);
            }
            row.appendChild(actions);
            tbody.appendChild(row);
        });
    }, error => {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Не удалось загрузить архив.</td></tr>';
        console.error('EDO archive error:', error);
    });
};

window.viewEdoArchiveDoc = async function(id) {
    try {
        const snapshot = await get(ref(db, 'edo_archive/' + id));
        if (!snapshot.exists()) return;
        const doc = snapshot.val();
        getEdoElement('edoPreview').innerHTML = doc.html || '<div class="edo-empty-preview">Документ не содержит сохранённого макета.</div>';
        window.switchEdoTab('create');
        getEdoElement('btnPublishEdo').style.display = 'none';
        getEdoElement('btnDownloadEdo').style.display = doc.html ? 'block' : 'none';
    } catch (error) {
        alert('Не удалось открыть документ: ' + error.message);
    }
};

window.deleteEdoDoc = async function(id) {
    if (!currentUser) return;
    try {
        const snapshot = await get(ref(db, 'edo_archive/' + id));
        if (!snapshot.exists()) return;
        const doc = snapshot.val();
        if (currentUser.role !== 'admin' && doc.createdBy !== currentUser.uid) {
            alert('Удалить документ может только его автор или администратор.');
            return;
        }
        if (!confirm('Удалить документ из архива?')) return;
        await remove(ref(db, 'edo_archive/' + id));
    } catch (error) {
        alert('Не удалось удалить документ: ' + error.message);
    }
};
