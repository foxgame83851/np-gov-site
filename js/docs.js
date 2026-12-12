import { db, ref, get, onValue } from './firebase-config.js';
import { escapeHtml } from './utils.js';

const publicDocumentSources = ['public_docs', 'public_documents'];
const publicDocumentSnapshots = {};
const publicDocumentUnsubscribers = [];

function renderPublicDocuments() {
    const container = document.getElementById('publicDocsContainer');
    if (!container) return;

    const docs = [];
    publicDocumentSources.forEach(source => {
        Object.entries(publicDocumentSnapshots[source] || {}).forEach(([id, doc]) => {
            docs.push({ id, source, doc });
        });
    });

    docs.sort((a, b) => {
        const dateA = a.doc.createdAt || a.doc.date || 0;
        const dateB = b.doc.createdAt || b.doc.date || 0;
        return dateB - dateA;
    });

    container.innerHTML = '';
    if (!docs.length) {
        container.innerHTML = '<p style="color: var(--text-gray);">Опубликованных документов пока нет.</p>';
        return;
    }

    docs.forEach(({ id, source, doc }) => {
        const date = doc.date
            ? (typeof doc.date === 'number' ? new Date(doc.date).toLocaleDateString('ru-RU') : doc.date)
            : '—';
        const type = doc.type || 'Документ';
        const number = doc.number || '—';
        const signer = [doc.signerPosition, doc.signerName].filter(Boolean).join(' ');
        const legacyMeta = doc.author ? `Автор: ${escapeHtml(doc.author)}` : '';

        const card = document.createElement('article');
        card.className = 'pub-doc-card';

        const info = document.createElement('div');
        info.innerHTML = `
            <div class="pub-doc-title">${escapeHtml(doc.title || 'Без названия')}</div>
            <div class="pub-doc-meta">
                <strong>${escapeHtml(type)}</strong> № ${escapeHtml(number)} от ${escapeHtml(date)}<br>
                ${signer ? `Подписант: ${escapeHtml(signer)}` : legacyMeta}
            </div>
        `;

        const button = document.createElement('button');
        button.className = 'pub-doc-btn';
        button.textContent = 'Открыть документ';
        button.addEventListener('click', () => window.openPublicDocModal(source, id));

        card.append(info, button);
        container.appendChild(card);
    });
}

publicDocumentSources.forEach(source => {
    const unsubscribe = onValue(ref(db, source), snapshot => {
        publicDocumentSnapshots[source] = snapshot.exists() ? snapshot.val() : {};
        renderPublicDocuments();
    }, error => {
        console.error(`Не удалось загрузить публичные документы из ${source}:`, error);
        publicDocumentSnapshots[source] = {};
        renderPublicDocuments();
    });
    publicDocumentUnsubscribers.push(unsubscribe);
});

window.openPublicDocModal = async function(source, id) {
    if (!publicDocumentSources.includes(source)) return;
    try {
        const snap = await get(ref(db, source + '/' + id));
        if (!snap.exists()) return;

        const doc = snap.val();
        const content = document.getElementById('publicDocModalContent');
        const modal = document.getElementById('publicDocModal');
        if (!content || !modal) return;

        content.innerHTML = doc.html || '<p>Макет документа не сохранён.</p>';
        modal.style.display = 'flex';
    } catch (error) {
        alert('Не удалось открыть документ: ' + error.message);
    }
};

window.closeDocModal = function() {
    document.getElementById('publicDocModal').style.display = 'none';
};

window.downloadDocModal = function() {
    const element = document.getElementById('publicDocModalContent');
    if (!element) return;
    if (typeof html2canvas !== 'function') {
        alert('Не удалось загрузить модуль экспорта изображения.');
        return;
    }

    html2canvas(element, { scale: 2, useCORS: true, backgroundColor: '#ffffff' })
        .then(canvas => {
            const link = document.createElement('a');
            link.download = `Документ_${Date.now()}.jpg`;
            link.href = canvas.toDataURL('image/jpeg', 0.95);
            link.click();
        })
        .catch(error => alert('Ошибка при создании картинки: ' + error.message));
};
