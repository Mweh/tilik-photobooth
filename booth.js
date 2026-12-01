'use strict';
const $ = id => document.getElementById(id);
const canvas = $('photo');
const ctx = canvas.getContext('2d');
const video = document.querySelector('video');
let state = 'starting';
let frame;
let downloadURL;
let session = 0;

function display() {
  ctx.fillStyle = '#182537';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (video.readyState >= 2 && video.videoWidth) {
    const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
    const w = video.videoWidth * scale;
    const h = video.videoHeight * scale;
    ctx.save();
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, (canvas.width-w)/2, (canvas.height-h)/2, w, h);
    ctx.restore();
  }
  if (frame) ctx.drawImage(frame, 0, 0, canvas.width, canvas.height);
}

function preview() {
  if (state === 'ready' || state === 'countdown') display();
  requestAnimationFrame(preview);
}

async function readFrame(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  if (img.naturalWidth * 2 !== img.naturalHeight * 3) throw Error('ratio');
  return img;
}

async function initialize() {
  try {
    frame = await readFrame('./frame.png');
    const saved = localStorage.getItem('tilikFrame');
    if (saved) {
      try { frame = await readFrame(saved); } catch { localStorage.removeItem('tilikFrame'); }
    }
    display();
    state = 'idle';
    preview();
  } catch { $('hint').textContent = 'Frame gagal dimuat. Periksa file Frame Tilik.png lalu muat ulang.'; }
}

$('upload').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    if (file.type !== 'image/png' || file.size > 2500000) throw Error();
    const reader = new FileReader();
    const src = await new Promise((resolve,reject) => {
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const next = await readFrame(src);
    localStorage.setItem('tilikFrame', src);
    frame = next;
    if (state !== 'result') display();
    $('hint').textContent = 'Frame tersimpan untuk sesi berikutnya.';
  } catch { $('hint').textContent = 'Gunakan PNG transparan rasio 3:2, maksimal 2,5 MB. Periksa juga izin penyimpanan browser.'; }
};

function ready() {
  session++;
  $('qr').replaceChildren();
  if (downloadURL) URL.revokeObjectURL(downloadURL);
  $('save').hidden = true;
  $('save').removeAttribute('href');
  $('upload').disabled = false;
  $('title').textContent = 'Foto bareng Tilik';
  $('hint').textContent = 'Lihat kamera, lalu tekan tombol untuk hitung mundur tiga detik.';
  $('action').textContent = 'Ambil foto';
  $('action').disabled = false;
  state = 'ready';
}

async function capture() {
  state = 'countdown';
  $('action').disabled = true;
  $('upload').disabled = true;
  for (let n = 3; n > 0; n--) {
    $('title').textContent = String(n);
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  if (video.readyState < 2 || !video.srcObject?.active) throw Error('camera');
  display();
  state = 'result';
  ++session;
  const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .93));
  if (!blob) throw Error('encoding');
  downloadURL = URL.createObjectURL(blob);
  $('save').href = downloadURL;
  $('save').hidden = false;
  $('title').textContent = 'Foto kamu siap';
  $('hint').textContent = 'Menyiapkan QR pengambilan foto…';
  $('action').textContent = 'Pengunjung berikutnya';
  $('action').disabled = false;
  $('hint').textContent = 'Unduh JPEG untuk menyimpan foto berbingkai di perangkat ini.';

}

$('action').onclick = async () => {
  try {
    if (state === 'idle') {
      $('action').disabled = true;
      video.srcObject = await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1920},height:{ideal:1080}},audio:false});
      await video.play();
      ready();
    } else if (state === 'result') ready();
    else if (state === 'ready') await capture();
  } catch {
    video.srcObject?.getTracks().forEach(track => track.stop());
    state = 'idle';
    $('action').disabled = false;
    $('upload').disabled = false;
    $('title').textContent = 'Kamera belum siap';
    $('hint').textContent = 'Izinkan akses kamera di browser dan pengaturan perangkat, lalu coba lagi.';
    $('action').textContent = 'Aktifkan kamera';
  }
};
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { $('hint').textContent = 'Gunakan tombol hijau jendela Mac untuk layar penuh.'; }
};
function setExpanded(enabled) {
  document.querySelector('main').classList.toggle('expanded', enabled);
  $('expand').setAttribute('aria-pressed', String(enabled));
  $('expand').textContent = enabled ? 'Ukuran standar' : 'Perbesar foto';
}
$('expand').onclick = () => {
  const enabled = $('expand').getAttribute('aria-pressed') !== 'true';
  setExpanded(enabled);
  localStorage.setItem('tilikExpandedPreview', String(enabled));
};
setExpanded(localStorage.getItem('tilikExpandedPreview') === 'true');
initialize();
