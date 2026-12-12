import { db, ref, get, onValue } from './firebase-config.js';
import { escapeHtml } from './utils.js';

const publicDocumentSources = ['public_docs', 'public_documents'];
const publicDocumentSnapshots = {};
const categories = [
    { id: 'laws', title: 'Законы Нижегородской области', match: doc => doc.category === 'laws' || doc.type === 'Закон Нижегородской области' },
    { id: 'ministry-orders', title: 'Приказы региональных министерств', match: doc => doc.category === 'ministry-orders' || (doc.type === 'Приказ' && !doc.category) },
    { id: 'governor-decrees', title: 'Указы Губернатора', match: doc => doc.category === 'governor-decrees' || (doc.type === 'Указ' && !doc.category) },
    { id: 'government-resolutions', title: 'Постановления Правительства', match: doc => doc.category === 'government-resolutions' || (doc.type === 'Постановление' && !doc.category) },
    { id: 'government-orders', title: 'Распоряжения Правительства', match: doc => doc.category === 'government-orders' || (doc.type === 'Распоряжение' && !doc.category) }
];

function formatDocDate(value) {
    if (!value) return '—';
    if (typeof value === 'number') return new Date(value).toLocaleDateString('ru-RU');
    return String(value);
}

function renderPublicDocuments() {
    const container = document.getElementById('publicDocsContainer');
    if (!container) return;

    const docs = [];
    publicDocumentSources.forEach(source => {
        Object.entries(publicDocumentSnapshots[source] || {}).forEach(([id, doc]) => docs.push({ id, source, doc }));
    });
    docs.sort((a, b) => (Number(b.doc.createdAt || b.doc.date) || 0) - (Number(a.doc.createdAt || a.doc.date) || 0));

    container.innerHTML = '';
    categories.forEach(category => {
        const categoryDocs = docs.filter(item => category.match(item.doc));
        const section = document.createElement('section');
        section.className = 'public-doc-section';
        const heading = document.createElement('div');
        heading.className = 'public-doc-section-heading';
        heading.innerHTML = '<div><span class="public-doc-eyebrow">ОФИЦИАЛЬНЫЕ ПУБЛИКАЦИИ</span><h3>' + escapeHtml(category.title) + '</h3></div><span class="public-doc-count">' + categoryDocs.length + '</span>';
        section.appendChild(heading);

        if (!categoryDocs.length) {
            const empty = document.createElement('p');
            empty.className = 'public-doc-empty';
            empty.textContent = 'Опубликованных документов пока нет.';
            section.appendChild(empty);
        } else {
            const list = document.createElement('div');
            list.className = 'public-doc-list';
            categoryDocs.forEach(({ id, source, doc }) => {
                const date = formatDocDate(doc.date);
                const signer = [doc.signerPosition, doc.signerName].filter(Boolean).join(' ');
                const card = document.createElement('article');
                card.className = 'pub-doc-card';
                const info = document.createElement('div');
                info.innerHTML = '<div class="pub-doc-title">' + escapeHtml(doc.title || 'Без названия') + '</div><div class="pub-doc-meta"><strong>' + escapeHtml(doc.type || 'Документ') + '</strong> № ' + escapeHtml(doc.number || '—') + ' от ' + escapeHtml(date) + (signer ? '<br>Подписант: ' + escapeHtml(signer) : '') + '</div>';
                const button = document.createElement('button');
                button.className = 'pub-doc-btn';
                button.textContent = 'Открыть документ';
                button.addEventListener('click', () => window.openPublicDocModal(source, id));
                card.append(info, button);
                list.appendChild(card);
            });
            section.appendChild(list);
        }
        container.appendChild(section);
    });
}

publicDocumentSources.forEach(source => {
    onValue(ref(db, source), snapshot => {
        publicDocumentSnapshots[source] = snapshot.exists() ? snapshot.val() : {};
        renderPublicDocuments();
    }, error => {
        console.error('Не удалось загрузить публичные документы из ' + source + ':', error);
        publicDocumentSnapshots[source] = {};
        renderPublicDocuments();
    });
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
    const modal = document.getElementById('publicDocModal');
    if (modal) modal.style.display = 'none';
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
            link.download = 'Документ_' + Date.now() + '.jpg';
            link.href = canvas.toDataURL('image/jpeg', 0.95);
            link.click();
        })
        .catch(error => alert('Ошибка при создании картинки: ' + error.message));
};
