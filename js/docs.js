import { db, ref, onValue } from './firebase-config.js';
import { escapeHtml } from './utils.js';

// Слушаем изменения публичных документов
onValue(ref(db, 'public_docs'), (snapshot) => {
    const container = document.getElementById('publicDocsContainer');
    if (!container) return;
    container.innerHTML = '';

    if (snapshot.exists()) {
        const docs = Object.entries(snapshot.val()).sort((a, b) => b[1].createdAt - a[1].createdAt);
        
        docs.forEach(([id, doc]) => {
            container.innerHTML += `
                <div class="pub-doc-card">
                    <div>
                        <div class="pub-doc-title">${escapeHtml(doc.title)}</div>
                        <div class="pub-doc-meta">
                            <strong>${doc.type}</strong> № ${doc.number} от ${doc.date}<br>
                            Подписант: ${doc.signerPosition} ${doc.signerName}
                        </div>
                    </div>
                    <button class="pub-doc-btn" onclick="openPublicDocModal('${id}')">Открыть документ</button>
                </div>
            `;
        });
    } else {
        container.innerHTML = '<p style="color: var(--text-gray);">Опубликованных документов пока нет.</p>';
    }
});

// Модальное окно для просмотра
window.openPublicDocModal = async function(id) {
    // Мы можем просто хранить HTML в памяти, но лучше запросить из базы (или передать через глобальную переменную)
    // Для простоты используем onValue или get
    const { get } = await import('./firebase-config.js');
    const snap = await get(ref(db, 'public_docs/' + id));
    if (!snap.exists()) return;
    
    const doc = snap.val();
    document.getElementById('publicDocModalContent').innerHTML = doc.html;
    document.getElementById('publicDocModal').style.display = 'flex';
};

window.closeDocModal = function() {
    document.getElementById('publicDocModal').style.display = 'none';
};

window.downloadDocModal = function() {
    const element = document.getElementById('publicDocModalContent');
    if (!element) return;
    
    html2canvas(element, { scale: 2, useCORS: true, backgroundColor: '#ffffff' }).then(canvas => {
        const link = document.createElement('a');
        link.download = `Документ_${new Date().getTime()}.jpg`;
        link.href = canvas.toDataURL('image/jpeg', 0.95);
        link.click();
    }).catch(err => {
        alert('Ошибка при создании картинки: ' + err.message);
    });
};
