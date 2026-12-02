export interface BuiltInMusicTrack {
  id: string;
  title: string;
  genre: string;
  bpm: number;
  durationSec: number;
  accentColor: string;
}

export const BUILT_IN_MUSIC_TRACKS: BuiltInMusicTrack[] = [
  {
    id: 'tropical-cr',
    title: 'Brisa Tropical CR',
    genre: 'Tropical · Marimba',
    bpm: 98,
    durationSec: 8,
    accentColor: '#0F766E',
  },
  {
    id: 'pop-comercial',
    title: 'Pop Comercial',
    genre: 'Pop · Alegre',
    bpm: 116,
    durationSec: 8,
    accentColor: '#0284C7',
  },
  {
    id: 'chill-lofi',
    title: 'Chill Lo-Fi',
    genre: 'Lo-Fi · Suave',
    bpm: 84,
    durationSec: 8,
    accentColor: '#7C3AED',
  },
  {
    id: 'urbano-flow',
    title: 'Urbano Flow',
    genre: 'Urbano · Beat',
    bpm: 96,
    durationSec: 8,
    accentColor: '#D97706',
  },
  {
    id: 'acustico-cafe',
    title: 'Acústico Café',
    genre: 'Acústico · Cálido',
    bpm: 104,
    durationSec: 8,
    accentColor: '#B45309',
  },
  {
    id: 'energia-fit',
    title: 'Energía Fit',
    genre: 'Electrónica · Dinámica',
    bpm: 124,
    durationSec: 8,
    accentColor: '#E11D48',
  },
  {
    id: 'electro-dance',
    title: 'Electro Dance Party',
    genre: 'Electrónica · Fiesta',
    bpm: 128,
    durationSec: 8,
    accentColor: '#4F46E5',
  },
  {
    id: 'jazz-smooth',
    title: 'Smooth Jazz Lounge',
    genre: 'Jazz · Relajante',
    bpm: 92,
    durationSec: 8,
    accentColor: '#059669',
  },
  {
    id: 'reggaeton-suave',
    title: 'Reggaetón Suave',
    genre: 'Urbano · Latino',
    bpm: 94,
    durationSec: 8,
    accentColor: '#CA8A04',
  },
  {
    id: 'funk-groove',
    title: 'Funky Groove',
    genre: 'Funk · Ritmo',
    bpm: 110,
    durationSec: 8,
    accentColor: '#9333EA',
  },
  {
    id: 'indie-folk',
    title: 'Indie Folk Verano',
    genre: 'Indie · Acústico',
    bpm: 100,
    durationSec: 8,
    accentColor: '#16A34A',
  },
  {
    id: 'synthwave-retro',
    title: 'Synthwave 84',
    genre: 'Retro · Sintetizador',
    bpm: 112,
    durationSec: 8,
    accentColor: '#DB2777',
  },
];

const cachedTrackBlobs = new Map<string, Blob>();
const cachedTrackUrls = new Map<string, string>();

function encodeWavFromFloat32(samples: Float32Array, sampleRate: number): Blob {
  const numSamples = samples.length;
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, numSamples * 2, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const clamped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Synthesizes a clean, warm musical 8-second loop WAV track without external assets.
 */
export function renderMusicTrackWavBlob(trackId: string): Blob {
  const cached = cachedTrackBlobs.get(trackId);
  if (cached) return cached;

  const track = BUILT_IN_MUSIC_TRACKS.find((t) => t.id === trackId) || BUILT_IN_MUSIC_TRACKS[0];
  const sampleRate = 22050;
  const durationSec = track.durationSec;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const out = new Float32Array(totalSamples);

  const beatSec = 60 / track.bpm;
  const sixteenthSec = beatSec / 4;

  // Define musical style recipe per track
  const recipes: Record<
    string,
    {
      chords: number[][];
      bass: number[];
      arp: number[];
      kickPattern: number[];
      snarePattern: number[];
      hatPattern: number[];
      warmth: number;
      bright: number;
    }
  > = {
    'tropical-cr': {
      chords: [
        [60, 64, 67, 71], // Cmaj7
        [57, 60, 64, 67], // Am7
        [53, 57, 60, 64], // Fmaj7
        [55, 59, 62, 67], // G6
      ],
      bass: [36, 33, 29, 31],
      arp: [72, 76, 79, 83, 79, 76, 74, 72],
      kickPattern: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0],
      snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
      hatPattern: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
      warmth: 0.75,
      bright: 0.45,
    },
    'pop-comercial': {
      chords: [
        [62, 66, 69, 73], // Dmaj7
        [57, 61, 64, 69], // A
        [59, 62, 66, 69], // Bm7
        [55, 59, 62, 66], // Gmaj7
      ],
      bass: [38, 33, 35, 31],
      arp: [74, 78, 81, 86, 81, 78, 76, 74],
      kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0],
      snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hatPattern: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      warmth: 0.55,
      bright: 0.7,
    },
    'chill-lofi': {
      chords: [
        [58, 62, 65, 69], // Bbmaj7
        [55, 58, 62, 65], // Gm7
        [53, 57, 60, 64], // Fmaj7
        [57, 60, 64, 67], // Am7
      ],
      bass: [34, 31, 29, 33],
      arp: [70, 74, 77, 81, 77, 74, 72, 70],
      kickPattern: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0],
      snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hatPattern: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1],
      warmth: 0.9,
      bright: 0.25,
    },
    'urbano-flow': {
      chords: [
        [57, 60, 64, 67], // Am7
        [53, 57, 60, 64], // Fmaj7
        [60, 64, 67, 71], // Cmaj7
        [55, 59, 62, 67], // G6
      ],
      bass: [33, 29, 36, 31],
      arp: [69, 72, 76, 79, 76, 72, 74, 72],
      kickPattern: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0], // Dembow-inspired groove
      snarePattern: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
      hatPattern: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      warmth: 0.65,
      bright: 0.5,
    },
    'acustico-cafe': {
      chords: [
        [60, 64, 67, 72], // C
        [55, 59, 62, 67], // G
        [57, 60, 64, 69], // Am
        [53, 57, 60, 65], // F
      ],
      bass: [36, 31, 33, 29],
      arp: [72, 76, 79, 84, 79, 76, 72, 74],
      kickPattern: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      snarePattern: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hatPattern: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 0],
      warmth: 0.85,
      bright: 0.4,
    },
    'energia-fit': {
      chords: [
        [57, 60, 64, 69], // Am
        [55, 59, 62, 67], // G
        [53, 57, 60, 65], // F
        [55, 59, 62, 67], // G
      ],
      bass: [33, 31, 29, 31],
      arp: [81, 84, 88, 84, 81, 79, 81, 84],
      kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], // Four-on-the-floor
      snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
      hatPattern: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 1],
      warmth: 0.45,
      bright: 0.8,
    },
    'electro-dance': {
      chords: [[60, 63, 67, 70], [58, 62, 65, 69], [55, 58, 62, 65], [57, 60, 64, 67]],
      bass: [36, 34, 31, 33],
      arp: [72, 75, 79, 82, 79, 75, 72, 74],
      kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hatPattern: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      warmth: 0.4,
      bright: 0.9,
    },
    'jazz-smooth': {
      chords: [[60, 64, 67, 71], [62, 65, 69, 72], [57, 60, 64, 67], [55, 59, 62, 66]],
      bass: [36, 38, 33, 31],
      arp: [74, 77, 81, 77, 74, 72, 74, 77],
      kickPattern: [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      snarePattern: [0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0],
      hatPattern: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
      warmth: 0.9,
      bright: 0.3,
    },
    'reggaeton-suave': {
      chords: [[57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67], [60, 64, 67, 71]],
      bass: [33, 29, 31, 36],
      arp: [69, 72, 76, 79, 76, 72, 74, 76],
      kickPattern: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
      snarePattern: [0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0],
      hatPattern: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
      warmth: 0.6,
      bright: 0.5,
    },
    'funk-groove': {
      chords: [[60, 63, 65, 68], [58, 62, 65, 69], [55, 58, 62, 65], [57, 60, 63, 67]],
      bass: [36, 34, 31, 33],
      arp: [72, 74, 77, 80, 77, 74, 72, 75],
      kickPattern: [1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0],
      snarePattern: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1],
      hatPattern: [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1],
      warmth: 0.7,
      bright: 0.6,
    },
    'indie-folk': {
      chords: [[60, 64, 67, 72], [53, 57, 60, 65], [55, 59, 62, 67], [57, 60, 64, 69]],
      bass: [36, 29, 31, 33],
      arp: [72, 76, 79, 84, 79, 76, 74, 72],
      kickPattern: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
      snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
      hatPattern: [1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1],
      warmth: 0.9,
      bright: 0.35,
    },
    'synthwave-retro': {
      chords: [[53, 57, 60, 65], [55, 58, 62, 65], [50, 53, 57, 60], [52, 55, 60, 63]],
      bass: [29, 31, 26, 28],
      arp: [65, 69, 72, 77, 72, 69, 65, 67],
      kickPattern: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],
      snarePattern: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 1, 0],
      hatPattern: [0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1],
      warmth: 0.5,
      bright: 0.85,
    },
  };

  const r = recipes[trackId] || recipes['tropical-cr'];

  // Deterministic pseudo-noise generator for crisp hi-hats & snare
  let seed = 1337;
  const nextNoise = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed / 2147483647) * 2 - 1;
  };

  const chordDuration = durationSec / r.chords.length;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.min(r.chords.length - 1, Math.floor(t / chordDuration));
    const tInChord = t - chordIdx * chordDuration;
    const chordEnv =
      Math.min(1, tInChord / 0.04) * Math.exp(-tInChord * (1.1 - r.warmth * 0.4));

    // Warm electric piano / pad chord
    let chordSum = 0;
    const notes = r.chords[chordIdx];
    for (let n = 0; n < notes.length; n++) {
      const f = midiToFreq(notes[n]);
      const fund = Math.sin(2 * Math.PI * f * t);
      const harm2 = Math.sin(2 * Math.PI * f * 2 * t) * 0.28 * r.bright;
      chordSum += (fund + harm2) * 0.14;
    }

    // Bass groove (pulse every beat)
    const beatPos = t % beatSec;
    const bassFreq = midiToFreq(r.bass[chordIdx]);
    const bassEnv = Math.min(1, beatPos / 0.015) * Math.exp(-beatPos * 3.5);
    const bassSample =
      (Math.sin(2 * Math.PI * bassFreq * t) * 0.8 +
        Math.sin(2 * Math.PI * bassFreq * 2 * t) * 0.2) *
      bassEnv *
      0.28;

    // Gentle plucked melody / arp on 8th notes
    const eighthSec = beatSec / 2;
    const eighthIdx = Math.floor(t / eighthSec);
    const tInEighth = t - eighthIdx * eighthSec;
    const arpFreq = midiToFreq(r.arp[eighthIdx % r.arp.length]);
    const arpEnv = Math.min(1, tInEighth / 0.008) * Math.exp(-tInEighth * 7.5);
    const arpSample =
      (Math.sin(2 * Math.PI * arpFreq * t) +
        Math.sin(2 * Math.PI * arpFreq * 2 * t) * 0.35 * r.bright) *
      arpEnv *
      0.13;

    // Drums on 16th grid
    const stepIdx = Math.floor(t / sixteenthSec) % 16;
    const tInStep = t - Math.floor(t / sixteenthSec) * sixteenthSec;
    const noise = nextNoise();

    let drumSample = 0;
    if (r.kickPattern[stepIdx] && tInStep < 0.16) {
      const kickFreq = 52 + 110 * Math.exp(-tInStep * 32);
      const kickEnv = Math.exp(-tInStep * 18);
      drumSample += Math.sin(2 * Math.PI * kickFreq * tInStep) * kickEnv * 0.38;
    }
    if (r.snarePattern[stepIdx] && tInStep < 0.13) {
      const snareTone = Math.sin(2 * Math.PI * 195 * tInStep) * Math.exp(-tInStep * 28);
      const snareNoise = noise * Math.exp(-tInStep * 22);
      drumSample += (snareTone * 0.35 + snareNoise * 0.65) * 0.22;
    }
    if (r.hatPattern[stepIdx] && tInStep < 0.05) {
      drumSample += noise * Math.exp(-tInStep * 75) * 0.08 * (0.6 + r.bright * 0.5);
    }

    // Soft loop fade at boundaries so looping never clicks
    const edgeFade = Math.min(1, t / 0.02, (durationSec - t) / 0.02);
    const mixed = (chordSum * chordEnv + bassSample + arpSample + drumSample) * edgeFade;
    out[i] = Math.tanh(mixed * 1.15) * 0.85;
  }

  const blob = encodeWavFromFloat32(out, sampleRate);
  cachedTrackBlobs.set(trackId, blob);
  return blob;
}

export function getMusicTrackObjectUrl(trackId: string): string {
  const existing = cachedTrackUrls.get(trackId);
  if (existing) return existing;
  const blob = renderMusicTrackWavBlob(trackId);
  const url = URL.createObjectURL(blob);
  cachedTrackUrls.set(trackId, url);
  return url;
}

export async function uploadBlobToServer(
  blob: Blob,
  filename: string,
  mimeType: string
): Promise<string> {
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo multimedia.'));
    reader.readAsDataURL(blob);
  });

  const res = await fetch('/api/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filename,
      mimeType: mimeType || blob.type || 'application/octet-stream',
      base64Data,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Error subiendo archivo al servidor.');
  }
  return String(data.url || '');
}

export async function generateVideoPosterUrl(videoUrl: string): Promise<string> {
  try {
    const video = document.createElement('video');
    video.crossOrigin = 'anonymous';
    video.muted = true;
    video.playsInline = true;
    video.src = videoUrl;

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 8000);
      video.onloadeddata = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error('video load error'));
      };
    });

    if (video.duration > 0.4) {
      video.currentTime = Math.min(0.4, video.duration / 3);
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
        setTimeout(resolve, 400);
      });
    }

    const w = Math.min(480, Math.max(240, video.videoWidth || 480));
    const ratio = (video.videoHeight || 640) / Math.max(1, video.videoWidth || 480);
    const h = Math.round(w * ratio);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.drawImage(video, 0, 0, w, h);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.82)
    );
    if (!blob) return '';
    return await uploadBlobToServer(blob, `poster-${Date.now()}.jpg`, 'image/jpeg');
  } catch {
    return '';
  }
}

export interface MixRenderOptions {
  videoUrl: string;
  trimStartSec: number;
  trimEndSec: number;
  videoVolume: number;
  audioSourceUrl?: string;
  audioStartSec: number;
  audioVolume: number;
  onProgress?: (pct: number) => void;
  signal?: AbortSignal;
}

export interface MixRenderResult {
  blob: Blob;
  mimeType: string;
  durationSec: number;
}

function pickSupportedRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c)) return c;
  }
  return '';
}

export function canMixVideoInBrowser(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    'captureStream' in HTMLCanvasElement.prototype &&
    Boolean(pickSupportedRecorderMime())
  );
}

/**
 * Renders trimmed video + mixed original audio + music track into a single unified video file.
 */
export async function mixAndRenderVideoWithAudio(
  opts: MixRenderOptions
): Promise<MixRenderResult> {
  const mimeType = pickSupportedRecorderMime();
  if (!mimeType) {
    throw new Error('Tu navegador no soporta renderizado directo de video.');
  }

  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.playsInline = true;
  video.preload = 'auto';
  video.src = opts.videoUrl;

  let audioCtx: AudioContext | null = null;
  let musicSource: AudioBufferSourceNode | null = null;
  let rafId = 0;

  try {
    await new Promise<void>((resolve, reject) => {
      const onReady = () => resolve();
      const onErr = () => reject(new Error('No se pudo cargar el video para editarlo.'));
      video.addEventListener('canplay', onReady, { once: true });
      video.addEventListener('error', onErr, { once: true });
    });

    const totalDur = Math.max(0.5, video.duration || 10);
    const startSec = Math.max(0, Math.min(opts.trimStartSec, totalDur - 0.5));
    const endSec = Math.max(startSec + 0.5, Math.min(opts.trimEndSec || totalDur, totalDur));
    const clipDuration = endSec - startSec;

    // Fit dimensions cleanly up to 720px on longest side
    const natW = video.videoWidth || 720;
    const natH = video.videoHeight || 1280;
    const maxDim = 720;
    const scale = Math.min(1, maxDim / Math.max(natW, natH));
    const width = Math.max(240, Math.round((natW * scale) / 2) * 2);
    const height = Math.max(240, Math.round((natH * scale) / 2) * 2);

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No se pudo inicializar el lienzo de video.');

    const AudioCtxClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    audioCtx = new AudioCtxClass();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }
    const dest = audioCtx.createMediaStreamDestination();

    // Route original video audio cleanly through GainNode if videoVolume > 0
    if (opts.videoVolume > 0) {
      video.muted = false;
      video.volume = 1;
      try {
        const videoMediaSource = audioCtx.createMediaElementSource(video);
        const videoGain = audioCtx.createGain();
        videoGain.gain.value = Math.max(0, Math.min(1, opts.videoVolume));
        videoMediaSource.connect(videoGain);
        videoGain.connect(dest);
      } catch {
        // Video might not have an audio stream; continue with music track
      }
    } else {
      video.muted = true;
    }

    // Decode & route music track if provided
    let decodedMusic: AudioBuffer | null = null;
    if (opts.audioSourceUrl && opts.audioVolume > 0) {
      const resp = await fetch(opts.audioSourceUrl);
      if (!resp.ok) throw new Error('No se pudo cargar la pista de música.');
      const arrBuf = await resp.arrayBuffer();
      decodedMusic = await audioCtx.decodeAudioData(arrBuf);
    }

    // Seek video to trim start
    video.currentTime = startSec;
    await new Promise<void>((resolve) => {
      const onSeek = () => resolve();
      video.addEventListener('seeked', onSeek, { once: true });
      setTimeout(resolve, 600);
    });

    const canvasStream = canvas.captureStream(30);
    const combinedTracks = [
      ...canvasStream.getVideoTracks(),
      ...dest.stream.getAudioTracks(),
    ];
    const combinedStream = new MediaStream(combinedTracks);

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(combinedStream, {
      mimeType,
      videoBitsPerSecond: 1_800_000,
      audioBitsPerSecond: 128_000,
    });
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    const donePromise = new Promise<Blob>((resolve, reject) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: mimeType.split(';')[0] }));
      };
      recorder.onerror = () => reject(new Error('Falló la exportación del video editado.'));
    });

    if (opts.signal) {
      opts.signal.addEventListener('abort', () => {
        try {
          if (recorder.state !== 'inactive') recorder.stop();
          video.pause();
        } catch {
          // ignore
        }
      });
    }

    recorder.start(250);

    if (decodedMusic && audioCtx) {
      musicSource = audioCtx.createBufferSource();
      musicSource.buffer = decodedMusic;
      musicSource.loop = true;
      musicSource.loopStart = 0;
      musicSource.loopEnd = decodedMusic.duration;
      const musicGain = audioCtx.createGain();
      musicGain.gain.value = Math.max(0, Math.min(1, opts.audioVolume));
      musicSource.connect(musicGain);
      musicGain.connect(dest);
      const offset = opts.audioStartSec % Math.max(0.1, decodedMusic.duration);
      musicSource.start(0, offset);
    }

    await video.play();

    const finishRecording = () => {
      cancelAnimationFrame(rafId);
      try {
        video.pause();
        musicSource?.stop();
      } catch {
        // ignore
      }
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    };

    const renderLoop = () => {
      if (opts.signal?.aborted) {
        finishRecording();
        return;
      }
      ctx.drawImage(video, 0, 0, width, height);
      const elapsed = Math.max(0, video.currentTime - startSec);
      const pct = Math.min(99, Math.round((elapsed / clipDuration) * 100));
      opts.onProgress?.(pct);

      if (video.currentTime >= endSec || video.ended) {
        opts.onProgress?.(100);
        finishRecording();
        return;
      }
      rafId = requestAnimationFrame(renderLoop);
    };

    rafId = requestAnimationFrame(renderLoop);
    const finalBlob = await donePromise;
    if (opts.signal?.aborted) {
      throw new Error('Edición cancelada.');
    }

    return {
      blob: finalBlob,
      mimeType: mimeType.split(';')[0],
      durationSec: clipDuration,
    };
  } finally {
    cancelAnimationFrame(rafId);
    try {
      video.pause();
      video.removeAttribute('src');
      video.load();
    } catch {
      // ignore
    }
    try {
      musicSource?.stop();
    } catch {
      // ignore
    }
    try {
      await audioCtx?.close();
    } catch {
      // ignore
    }
  }
}
