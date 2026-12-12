'use strict';

const video = document.querySelector('video');
const watch = document.querySelector('#watch');
const replay = document.querySelector('#replay');
const endCard = document.querySelector('#end-card');
const error = document.querySelector('#error');
const [portrait, landscape, smallPortrait, smallLandscape] = video.querySelectorAll('source');
const phone = matchMedia(portrait.media);
const connection = navigator.connection;
const saveData = connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
const webm = video.canPlayType('video/webm; codecs="vp9, opus"');
const mp4 = video.canPlayType('video/mp4; codecs="avc1.64002A, mp4a.40.2"');
let small = Boolean(webm && (saveData || !mp4));
let retried = false;
let started = false;

function cut() {
  if (small) return phone.matches ? smallPortrait.src : smallLandscape.src;
  return phone.matches ? portrait.src : landscape.src;
}

function showActions() {
  endCard.hidden = !started || video.currentTime < 35.5;
  replay.hidden = !video.ended;
  video.controls = started && !video.ended;
}

function play() {
  started = true;
  watch.hidden = replay.hidden = error.hidden = true;
  video.controls = true;
  const source = video.src;
  video.play().catch(reason => {
    if (source !== video.src) return;
    if (reason.name === 'NotAllowedError') {
      // A device may require a tap after a source change. Leave its own controls available.
      video.controls = true;
    } else if (reason.name !== 'AbortError' && !video.error) {
      error.hidden = false;
    }
  });
}

function start() {
  if (video.src !== cut()) video.src = cut();
  play();
  video.focus({ preventScroll: true });
}

watch.hidden = false;
video.controls = false;
watch.addEventListener('click', start);
replay.addEventListener('click', () => {
  video.currentTime = 0;
  endCard.hidden = true;
  start();
});
video.addEventListener('timeupdate', showActions);
video.addEventListener('seeked', showActions);
video.addEventListener('ended', showActions);
video.addEventListener('playing', () => { error.hidden = true; });

// Preserve the playhead when rotating the device or switching codecs.
let restore;
function switchCut(resume) {
  restore ??= { time: video.currentTime, playing: resume, ended: video.ended };
  video.preload = 'auto';
  video.src = cut();
  if (restore.playing) play();
}
phone.addEventListener('change', () => {
  if (started && video.src !== cut()) switchCut(!video.paused);
});
video.addEventListener('error', () => {
  if (!started) return;
  if (!retried && (small ? mp4 : webm)) {
    retried = true;
    small = !small;
    switchCut(true);
  } else {
    error.hidden = false;
  }
});
video.addEventListener('loadedmetadata', () => {
  if (!restore) return;
  const { time, ended } = restore;
  restore = null;
  video.currentTime = ended ? video.duration : Math.min(time, video.duration);
});

const dialog = document.querySelector('dialog');
const link = document.querySelector('#share-url');
const share = document.querySelector('#share-link');
const statusText = dialog.querySelector('[role=status]');
const panels = document.querySelectorAll('.extra-content, #share-panel');
link.value = document.querySelector('link[rel=canonical]').href;

function showPanel(panel) {
  for (const other of panels) other.hidden = other !== panel;
  dialog.setAttribute('aria-labelledby', panel.querySelector('h2').id);
  statusText.textContent = '';
  video.pause();
  dialog.showModal();
  dialog.scrollTop = 0;
}

if (typeof dialog.showModal === 'function') {
  for (const anchor of document.querySelectorAll('.extra')) {
    const panel = document.querySelector(anchor.hash);
    dialog.append(panel);
    anchor.addEventListener('click', event => {
      event.preventDefault();
      showPanel(panel);
    });
  }
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  });
  share.hidden = false;
  share.addEventListener('click', async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'CLAX — The Unsinkable', url: link.value });
        return;
      } catch (reason) {
        if (reason.name === 'AbortError') return;
      }
    }
    showPanel(document.querySelector('#share-panel'));
  });
  link.addEventListener('click', () => link.select());
  document.querySelector('#copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link.value);
      statusText.textContent = 'Link copied!';
    } catch {
      link.select();
      statusText.textContent = 'Copy the selected link.';
    }
  });
}
