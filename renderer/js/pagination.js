/**
 * renderer/js/pagination.js
 * Shared helper for rendering pagination controls across different modules.
 */

window.renderPagination = (containerId, meta, onPageChange) => {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (!meta || meta.totalPages <= 1) {
    container.innerHTML = '';
    return;
  }

  const { page, totalPages, total, pageSize } = meta;
  const startIdx = (page - 1) * pageSize + 1;
  const endIdx = Math.min(page * pageSize, total);

  let html = `
    <div class="pagination-wrapper">
      <div class="pagination-info">
        Hiển thị <strong>${startIdx}-${endIdx}</strong> trong số <strong>${total}</strong> bản ghi
      </div>
      <div class="pagination-controls">
        <button class="btn-pg ${page === 1 ? 'disabled' : ''}" ${page === 1 ? 'disabled' : ''} id="pg-prev">❮ Trước</button>
  `;

  // Generate page numbers with a sliding window
  const windowSize = 2;
  const startPage = Math.max(1, page - windowSize);
  const endPage = Math.min(totalPages, page + windowSize);

  if (startPage > 1) {
    html += `<button class="btn-pg page-num" data-page="1">1</button>`;
    if (startPage > 2) html += `<span class="pg-dots">...</span>`;
  }

  for (let i = startPage; i <= endPage; i++) {
    html += `<button class="btn-pg page-num ${i === page ? 'active' : ''}" data-page="${i}">${i}</button>`;
  }

  if (endPage < totalPages) {
    if (endPage < totalPages - 1) html += `<span class="pg-dots">...</span>`;
    html += `<button class="btn-pg page-num" data-page="${totalPages}">${totalPages}</button>`;
  }

  html += `
        <button class="btn-pg ${page === totalPages ? 'disabled' : ''}" ${page === totalPages ? 'disabled' : ''} id="pg-next">Sau ❯</button>
      </div>
    </div>
  `;

  container.innerHTML = html;

  // Event listeners
  const prevBtn = container.querySelector('#pg-prev');
  const nextBtn = container.querySelector('#pg-next');
  if (prevBtn && page > 1) prevBtn.onclick = () => onPageChange(page - 1);
  if (nextBtn && page < totalPages) nextBtn.onclick = () => onPageChange(page + 1);

  container.querySelectorAll('.page-num').forEach(btn => {
    btn.onclick = (e) => onPageChange(parseInt(e.target.dataset.page));
  });
};

// Add styles if not already present
if (!document.getElementById('pagination-styles')) {
  const style = document.createElement('style');
  style.id = 'pagination-styles';
  style.textContent = `
    .pagination-wrapper { display: flex; justify-content: space-between; align-items: center; padding: 20px 0; margin-top: 12px; border-top: 1px solid var(--n-100) }
    .pagination-info { font-size: 13.5px; color: var(--n-600) }
    .pagination-info strong { color: var(--n-800); font-weight: 700 }
    .pagination-controls { display: flex; gap: 6px; align-items: center }
    .btn-pg { 
      min-width: 36px; height: 36px; padding: 0 12px; 
      border: 1px solid var(--n-200); background: white; border-radius: 8px; 
      font-size: 13.5px; font-weight: 600; cursor: pointer; transition: all 0.2s ease; 
      color: var(--n-800); display: flex; align-items: center; justify-content: center;
    }
    .btn-pg:hover:not(.disabled):not(.active) { background: #f0f9ff; border-color: var(--p-500); color: var(--p-600) }
    .btn-pg.active { background: var(--p-600); color: white; border-color: var(--p-600); box-shadow: 0 4px 12px rgba(37, 99, 235, 0.2) }
    .btn-pg.disabled { opacity: 0.4; cursor: not-allowed; background: #f8fafc }
    .pg-dots { color: var(--n-400); font-size: 14px; padding: 0 4px; font-weight: 800 }
  `;
  document.head.appendChild(style);
}
