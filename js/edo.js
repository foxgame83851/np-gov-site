import { db, ref, set, get, push, remove, onValue } from './firebase-config.js';
import { escapeHtml, canCreateEdo } from './utils.js';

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

// Заполняем список подписантов и типов документов
window.updateEdoFormTypes = function() {
    const signerSelect = document.getElementById('edoSignerSelect');
    const typeSelect = document.getElementById('edoDocType');
    const currentVal = signerSelect.value;

    signerSelect.innerHTML = '<option value="">-- Выберите подписанта --</option>';
    typeSelect.innerHTML = '<option value="">-- Выберите тип --</option>';

    let availableTypes = new Set();

    for (const uid in allUsersData) {
        const u = allUsersData[uid];
        if (!u) continue; // Пропускаем пустых пользователей

        if (u.status === 'Подтвержден' && u.signature) {
            // Принудительно делаем строки в нижнем регистре, чтобы избежать ошибок undefined
            const pos = String(u.position || '').toLowerCase();
            const dept = String(u.department || '');

            let isAdmin = (u.role === 'admin');
            let isGov = (u.role === 'governor' || pos.includes('губернатор'));
            let isDeputy = (u.role === 'deputy_governor' || pos.includes('заместитель губернатора'));
            let isApparatus = (dept === 'Аппарат Правительства');
            let isMinister = pos.includes('министр');

            if (isAdmin || isGov || isDeputy || isApparatus || isMinister) {
                const opt = document.createElement('option');
                opt.value = uid;
                opt.textContent = `${u.name || 'Без имени'} (${u.position || (isAdmin ? 'Администратор' : 'Госслужащий')})`;
                signerSelect.appendChild(opt);

                if (isAdmin || isGov) {
                    // Админ и Губернатор могут создавать всё
                    availableTypes.add('Указ');
                    availableTypes.add('Постановление');
                    availableTypes.add('Распоряжение');
                    availableTypes.add('Приказ');
                    availableTypes.add('Письмо');
                } else if (isDeputy || isApparatus) {
                    availableTypes.add('Постановление');
                    availableTypes.add('Распоряжение');
                    availableTypes.add('Письмо');
                } else if (isMinister) {
                    availableTypes.add('Приказ');
                    availableTypes.add('Письмо');
                }
            }
        }
    }

    signerSelect.value = currentVal;

    Array.from(availableTypes).forEach(t => {
        const opt = document.createElement('option');
        opt.value = t;
        opt.textContent = t;
        typeSelect.appendChild(opt);
    });
};

    signerSelect.value = currentVal;
    
    Array.from(availableTypes).forEach(t => {
        const opt = document.createElement('option');
        opt.value = t;
        opt.textContent = t;
        typeSelect.appendChild(opt);
    });
};

window.updateEdoDocTypeUI = function() {
    const type = document.getElementById('edoDocType').value;
    const isLetter = (type === 'Письмо');
    document.getElementById('edoRecipientGroup').style.display = isLetter ? 'block' : 'none';
    document.getElementById('edoGreetingGroup').style.display = isLetter ? 'block' : 'none';
};

// Вспомогательная функция для генерации блока Электронной подписи
function getEdoSignatureBlock(signer) {
    const sig = signer.signature || {};
    return `
        <div class="ep-block" style="margin-top: 30px; margin-left: auto;">
            <div class="ep-header">
                <div class="ep-icon" style="font-size: 24px;">🛡️</div>
                <div class="ep-text-top">
                    Владелец: <strong>${escapeHtml(signer.name)}</strong><br>
                    Должность: ${escapeHtml(signer.position || '—')}
                </div>
            </div>
            <div class="ep-black-bar">ДОКУМЕНТ ПОДПИСАН ЭЛЕКТРОННОЙ ПОДПИСЬЮ</div>
            <div class="ep-details">
                Сертификат: ${sig.certId || 'Нет данных'}<br>
                Владелец: ${sig.owner || signer.name}<br>
                Действителен: с ${sig.validFrom || '—'} до ${sig.validTo || '—'}
            </div>
        </div>
    `;
}

window.previewEdo = function() {
    if(!canCreateEdo(currentUser)) { alert('У вас нет прав на создание документов.'); return; }
    
    const signerUid = document.getElementById('edoSignerSelect').value;
    const type = document.getElementById('edoDocType').value;
    const date = document.getElementById('edoDate').value || '__.__.____';
    const number = document.getElementById('edoNumber').value || '___';
    const title = document.getElementById('edoTitle').value.trim();
    const body = document.getElementById('edoBody').value.trim();
    const recipient = document.getElementById('edoRecipient').value.trim();
    const greeting = document.getElementById('edoGreeting').value.trim();

    if (!signerUid || !type || !title || !body) { alert('Заполните все обязательные поля!'); return; }

    const signer = allUsersData[signerUid];
    let html = '';

    const bodyFormatted = body.split('\n').filter(p => p.trim()).map(p => `<p>${escapeHtml(p)}</p>`).join('');

    if (type === 'Указ') {
        html = `
            <div class="doc-header-red">
                <h1>УКАЗ</h1>
                <h2>Губернатора Нижегородской области</h2>
            </div>
            <div class="doc-meta">
                <span>${date} г.</span>
                <span>№ <span class="doc-meta-line">${number}</span></span>
            </div>
            <div class="doc-title">${escapeHtml(title)}</div>
            <div class="a4-body">${bodyFormatted}</div>
            ${getEdoSignatureBlock(signer)}
            <div class="doc-disclaimer">Отношения к реальной жизни не имеет, все совпадения случайны. Документ является частью игрового процесса.</div>
        `;
    } else if (type === 'Постановление') {
        html = `
            <div class="doc-header-red">
                <h1>Правительство Нижегородской области</h1>
                <h2>ПОСТАНОВЛЕНИЕ</h2>
            </div>
            <div class="doc-meta">
                <span>${date} г.</span>
                <span>№ <span class="doc-meta-line">${number}</span></span>
            </div>
            <div class="doc-title">${escapeHtml(title)}</div>
            <div class="a4-body">${bodyFormatted}</div>
            ${getEdoSignatureBlock(signer)}
            <div class="doc-disclaimer">Отношения к реальной жизни не имеет, все совпадения случайны. Документ является частью игрового процесса.</div>
        `;
    } else if (type === 'Распоряжение') {
        html = `
            <div class="doc-header-red">
                <h1>Правительство Нижегородской области</h1>
                <h2>РАСПОРЯЖЕНИЕ</h2>
            </div>
            <div class="doc-meta">
                <span>${date} г.</span>
                <span>№ <span class="doc-meta-line">${number}</span></span>
            </div>
            <div class="doc-title">${escapeHtml(title)}</div>
            <div class="a4-body">${bodyFormatted}</div>
            ${getEdoSignatureBlock(signer)}
            <div class="doc-disclaimer">Отношения к реальной жизни не имеет, все совпадения случайны. Документ является частью игрового процесса.</div>
        `;
    } else if (type === 'Приказ') {
        html = `
            <div class="doc-header-blue">
                <p>${signer.department}</p>
                <h1>ПРИКАЗ</h1>
            </div>
            <div class="doc-meta">
                <span>${date}</span>
                <span style="text-align:center;">г. Южный</span>
                <span>№ <span class="doc-meta-line">${number}</span></span>
            </div>
            <div class="doc-title">${escapeHtml(title)}</div>
            <div class="a4-body">${bodyFormatted}</div>
            ${getEdoSignatureBlock(signer)}
            <div class="doc-disclaimer">Отношения к реальной жизни не имеет, все совпадения случайны. Документ является частью игрового процесса.</div>
        `;
    } else if (type === 'Письмо') {
        html = `
            <div class="doc-letter-header">
                <div class="doc-letter-sender">
                    <h2>${escapeHtml(signer.position)}</h2>
                    <p>Адрес места нахождения: г. Южный, ул. Карла Маркса, д. 2</p>
                    <p>тел. 444-22-01, факс 444-22-02</p>
                    <p>e-mail: government@nobl.motion.com</p>
                    <div style="display:flex; justify-content:space-between; margin-top:15px; border-bottom:1px solid #000; color:#000;">
                        <span>${date}</span>
                        <span>№ ${number}</span>
                    </div>
                </div>
                <div class="doc-letter-recipient">
                    ${escapeHtml(recipient).replace(/\n/g, '<br>')}
                </div>
            </div>
            <div class="doc-title" style="text-align:left; margin-top:20px;">${escapeHtml(title)}</div>
            <div class="a4-body" style="text-align:center; margin-bottom: 20px;">
                <strong>${escapeHtml(greeting)}</strong>
            </div>
            <div class="a4-body">${bodyFormatted}</div>
            ${getEdoSignatureBlock(signer)}
            <div class="doc-disclaimer">Отношения к реальной жизни не имеет, все совпадения случайны. Документ является частью игрового процесса.</div>
        `;
    }

    document.getElementById('edoPreview').innerHTML = html;
    document.getElementById('btnPublishEdo').style.display = 'block';
    document.getElementById('btnDownloadEdo').style.display = 'block';
};

window.downloadEdoJpg = function() {
    const element = document.getElementById('edoPreview');
    if (!element || !element.innerHTML) return;
    
    html2canvas(element, { scale: 2, useCORS: true, backgroundColor: '#ffffff' }).then(canvas => {
        const link = document.createElement('a');
        link.download = `Документ_${new Date().getTime()}.jpg`;
        link.href = canvas.toDataURL('image/jpeg', 0.95);
        link.click();
    }).catch(err => {
        alert('Ошибка при создании картинки: ' + err.message);
    });
};

window.publishEdo = async function() {
    const signerUid = document.getElementById('edoSignerSelect').value;
    const type = document.getElementById('edoDocType').value;
    const date = document.getElementById('edoDate').value;
    const number = document.getElementById('edoNumber').value;
    const title = document.getElementById('edoTitle').value.trim();
    const isPublic = document.getElementById('edoPublishPublic').checked;
    const htmlContent = document.getElementById('edoPreview').innerHTML;

    if (!title || !htmlContent) { alert('Сначала сформируйте бланк!'); return; }

    try {
        const docData = {
            type, date, number, title,
            signerName: allUsersData[signerUid] ? allUsersData[signerUid].name : 'Неизвестно',
            signerPosition: allUsersData[signerUid] ? allUsersData[signerUid].position : '',
            html: htmlContent,
            createdAt: Date.now(),
            isPublic: isPublic
        };

        await set(push(ref(db, 'edo_archive')), docData);

        if (isPublic) {
            await set(push(ref(db, 'public_docs')), docData);
        }

        alert('Документ сохранен!');
        
        document.getElementById('edoTitle').value = '';
        document.getElementById('edoBody').value = '';
        document.getElementById('edoPreview').innerHTML = '<div style="text-align: center; color: #999; margin-top: 100px; font-family: sans-serif;">Заполните форму и нажмите «Сформировать бланк»</div>';
        document.getElementById('btnPublishEdo').style.display = 'none';
        document.getElementById('btnDownloadEdo').style.display = 'none';
        document.getElementById('edoPublishPublic').checked = false;
        
    } catch (e) {
        alert('Ошибка при сохранении: ' + e.message);
    }
};

window.renderEdoArchive = function() {
    const tbody = document.getElementById('edoArchiveBody');
    if (!tbody) return;

    onValue(ref(db, 'edo_archive'), (snapshot) => {
        tbody.innerHTML = '';
        if (snapshot.exists()) {
            const docs = Object.entries(snapshot.val()).sort((a,b) => b[1].createdAt - a[1].createdAt);
            docs.forEach(([id, doc]) => {
                tbody.innerHTML += `
                    <tr>
                        <td>${doc.date || '—'}</td>
                        <td>${doc.type}</td>
                        <td>${doc.signerName}</td>
                        <td>${escapeHtml(doc.title)}</td>
                        <td>
                            <button class="btn-view" onclick="viewEdoArchiveDoc('${id}')">Смотреть</button>
                            <button class="btn-del-row" onclick="deleteEdoDoc('${id}')">×</button>
                        </td>
                    </tr>
                `;
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">Архив пуст</td></tr>';
        }
    });
};

window.viewEdoArchiveDoc = async function(id) {
    const snap = await get(ref(db, 'edo_archive/' + id));
    if(!snap.exists()) return;
    const doc = snap.val();
    document.getElementById('edoPreview').innerHTML = doc.html;
    switchEdoTab('create');
    document.getElementById('btnPublishEdo').style.display = 'none';
    document.getElementById('btnDownloadEdo').style.display = 'block';
};

window.deleteEdoDoc = async function(id) {
    if(!confirm('Удалить документ из архива?')) return;
    await remove(ref(db, 'edo_archive/' + id));
};
