(() => {
  const store = window.MatchboxCollection;
  const tray = document.querySelector('#collection-tray');
  const list = document.querySelector('#collection-list');
  const count = document.querySelector('#collection-count');
  const clear = document.querySelector('#collection-clear');
  const collect = document.querySelector('#viewer-collect');
  const status = document.querySelector('#collection-status');
  const viewer = document.querySelector('#viewer3d');
  let selectedId = null;
  function label(id) {
    return (typeof descriptions !== 'undefined' && descriptions[id]?.title) || '성냥갑 ' + id;
  }
  function syncButton() {
    const already = selectedId && store.has(selectedId);
    collect.disabled = !selectedId || !!already;
    collect.textContent = already ? 'COLLECTED ✓' : '＋ COLLECT';
  }
  function render(ids) {
    const currentScroll = list.scrollLeft;
    list.replaceChildren();
    count.textContent = String(ids.length).padStart(2,'0') + ' / 49';
    clear.disabled = ids.length === 0;
    if (!ids.length) {
      const empty = document.createElement('span');
      empty.className = 'collection-empty';
      empty.textContent = 'COLLECT A MATCHBOX TO ADD IT HERE';
      list.append(empty);
    }
    for (const id of ids) {
      const tile = document.createElement('div');
      tile.className = 'collection-tile';
      tile.dataset.id = id;
      const image = document.createElement('img');
      image.src = store.source(id);
      image.alt = label(id);
      image.draggable = false;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'collection-remove';
      remove.textContent = '×';
      remove.title = 'Remove ' + label(id);
      remove.setAttribute('aria-label', label(id) + ' 수집 해제');
      remove.addEventListener('click', () => {
        store.remove(id);
        status.textContent = label(id) + ' 수집 해제';
      });
      tile.append(image, remove);
      list.append(tile);
    }
    list.scrollLeft = currentScroll;
    syncButton();
  }
  function fly(id) {
    const tile = list.querySelector('[data-id="' + id + '"]');
    if (!tile) return;
    // Keep the new item visible; do not move the document or exhibition.
    const tileRect = tile.getBoundingClientRect();
    const listRect = list.getBoundingClientRect();
    if (tileRect.right > listRect.right) list.scrollLeft += tileRect.right - listRect.right + 12;
    const end = tile.querySelector('img').getBoundingClientRect();
    const start = viewer.getBoundingClientRect();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ghost = document.createElement('img');
    ghost.className = 'collection-flight';
    ghost.src = store.source(id);
    ghost.alt = '';
    const size = Math.min(start.width, start.height, 210);
    const x = start.left + start.width/2 - size/2;
    const y = start.top + start.height/2 - size/2;
    Object.assign(ghost.style,{width:size+'px',height:size+'px',left:x+'px',top:y+'px'});
    document.body.append(ghost);
    const animation = ghost.animate([
      {transform:'translate(0,0) scale(1)',opacity:0.9},
      {transform:'translate('+(end.left+end.width/2-x-size/2)+'px,'+(end.top+end.height/2-y-size/2)+'px) scale('+Math.max(.12,Math.min(end.width,end.height)/size)+')',opacity:0.35}
    ],{duration:480,easing:'cubic-bezier(.3,.1,.22,1)'});
    animation.onfinish = animation.oncancel = () => ghost.remove();
  }
  collect.addEventListener('click', () => {
    if (!selectedId || store.has(selectedId)) return;
    const id = selectedId;
    store.add(id);
    fly(id);
    status.textContent = label(id) + ' 수집 완료';
  });
  clear.addEventListener('click', () => {
    store.clear();
    status.textContent = '수집 목록 비움';
  });
  // Only horizontal/Shift wheel is kept in the collection strip. Vertical
  // scrolling outside a 3D modal can still move to the next exhibition.
  tray.addEventListener('wheel', e => {
    if (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    list.scrollLeft += (e.deltaX || e.deltaY) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? list.clientWidth : 1);
  },{passive:false});
  store.subscribe(render);
  render(store.get());
  window.MatchboxCollectionUI = {
    select(src) { selectedId = store.id(src); syncButton(); },
    clearSelection() { selectedId = null; syncButton(); }
  };
})();
