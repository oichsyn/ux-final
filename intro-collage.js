/* An independent intro layer that follows the existing archive.js scroll progress. */
(() => {
  const intro = document.getElementById('intro');
  const collage = document.getElementById('intro-collage');
  if (!intro || !collage || collage.childElementCount) return;

  const ids = ['29','04','12','27','01','14','39','47','24','49'];
  for (const id of ids) {
    const image = document.createElement('img');
    image.className = 'intro-card card-' + id;
    image.alt = '';
    image.draggable = false;
    image.decoding = 'async';
    image.src = 'img/' + id + '.webp';
    collage.appendChild(image);
  }

  // archive.js already computes the eased transition opacity, even in its iframe.
  // Read that same value so card motion remains synchronized to existing scroll stops.
  let previous = -1;
  function sync() {
    const opacity = intro.style.opacity === '' ? 1 : Number(intro.style.opacity);
    const progress = Number.isFinite(opacity) ? Math.max(0, Math.min(1, 1 - opacity)) : 0;
    if (Math.abs(progress - previous) > .0001) {
      intro.style.setProperty('--collage-progress', progress.toFixed(5));
      previous = progress;
    }
  }
  // Only observe the existing animation's style updates. The rounded value guard
  // prevents our own custom-property write from triggering another write.
  const observer = new MutationObserver(sync);
  observer.observe(intro, {attributes:true, attributeFilter:['style']});
  sync();
})();
