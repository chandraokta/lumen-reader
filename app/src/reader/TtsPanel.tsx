import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward, Square, Timer, Volume2, X } from 'lucide-react';
import type { Chapter, TtsSettings } from '../types';

interface Sentence {
  text: string;
  chapterIndex: number;
}

interface Props {
  chapters: Chapter[];
  startChapter: number;
  tts: TtsSettings;
  onUpdateTts: (patch: Partial<TtsSettings>) => void;
  onClose: () => void;
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

function splitIntoChunks(text: string, maxLen: number): string[] {
  if (text.length <= maxLen) return [text];
  const pieces: string[] = [];
  let rest = text.trim();
  while (rest.length > maxLen) {
    let cut = -1;
    for (const sep of ['. ', '! ', '? ', '; ', ', ', ' — ', ' – ', ' ']) {
      const idx = rest.lastIndexOf(sep, maxLen);
      if (idx > maxLen * 0.45) {
        cut = idx + sep.length;
        break;
      }
    }
    if (cut < 0) cut = maxLen;
    pieces.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) pieces.push(rest);
  return pieces.filter(Boolean);
}

function buildSentences(chapters: Chapter[]): Sentence[] {
  const result: Sentence[] = [];
  chapters.forEach((chapter, chapterIndex) => {
    const clean = chapter.text.replace(/\s+/g, ' ').trim();
    if (!clean) return;
    // Keep punctuation with its sentence; long sentences are divided at natural pauses.
    const raw = clean.match(/[^.!?…]+[.!?…]+(?:["'”’)\]]+)?|[^.!?…]+$/g) ?? [clean];
    for (const sentence of raw) {
      for (const chunk of splitIntoChunks(sentence.trim(), 180)) {
        if (chunk.length > 1) result.push({ text: chunk, chapterIndex });
      }
    }
  });
  return result;
}

export function TtsPanel({ chapters, startChapter, tts, onUpdateTts, onClose, notify }: Props) {
  const sentences = useMemo(() => buildSentences(chapters), [chapters]);
  const [index, setIndex] = useState(() => {
    const found = sentences.findIndex((s) => s.chapterIndex >= startChapter);
    return found >= 0 ? found : Math.max(0, sentences.length - 1);
  });
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [supported, setSupported] = useState(true);
  const tokenRef = useRef(0);
  const indexRef = useRef(index);
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);
  const sentencesRef = useRef(sentences);
  const ttsRef = useRef(tts);
  const speakAtRef = useRef<(i: number) => void>(() => undefined);
  const mountedRef = useRef(true);

  indexRef.current = index;
  sentencesRef.current = sentences;
  ttsRef.current = tts;

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSupported(false);
      return undefined;
    }
    const synth = window.speechSynthesis;
    const refresh = () => setVoices(synth.getVoices());
    refresh();
    synth.addEventListener?.('voiceschanged', refresh);
    return () => {
      synth.removeEventListener?.('voiceschanged', refresh);
    };
  }, []);

  useEffect(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    const selected = voices.find((v) => v.voiceURI === tts.voiceURI);
    const lang = selected?.lang || (chapters[0]?.text && /\b(dan|yang|di|ke|dari|untuk|dengan|itu|ini)\b/i.test(chapters[0].text.slice(0, 800)) ? 'id-ID' : 'en-US');
    const fallbackVoice = voices.find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase())) ?? voices.find((v) => /^en/i.test(v.lang)) ?? voices[0];
    const activeLang = selected?.lang ?? fallbackVoice?.lang ?? lang;
    if (activeLang && activeLang.toLowerCase().slice(0, 2) !== lang.slice(0, 2).toLowerCase() && tts.voiceURI) {
      // If the saved voice is gone, don't silently force a different voice; browser default is used.
    }
  }, [voices, tts.voiceURI, chapters]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      tokenRef.current += 1;
      try {
        window.speechSynthesis?.cancel();
      } catch {
        // ignore
      }
    };
  }, []);

  const speakAt = useCallback((i: number) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSupported(false);
      return;
    }
    const synth = window.speechSynthesis;
    const list = sentencesRef.current;
    if (!list.length) return;
    if (i < 0) return;
    if (i >= list.length) {
      tokenRef.current += 1;
      synth.cancel();
      setPlaying(false);
      setPaused(false);
      notify('Buku selesai dibacakan.', 'success');
      return;
    }
    const token = tokenRef.current + 1;
    tokenRef.current = token;
    synth.cancel();
    const item = list[i];
    const current = ttsRef.current;
    const utterance = new SpeechSynthesisUtterance(item.text);
    const voice = voices.find((v) => v.voiceURI === current.voiceURI);
    if (voice) utterance.voice = voice;
    else {
      const isIndonesian = /\b(dan|yang|di|ke|dari|untuk|dengan|itu|ini|tidak|adalah)\b/i.test(item.text);
      const fallback = voices.find((v) => v.lang.toLowerCase().startsWith(isIndonesian ? 'id' : 'en')) ?? voices[0];
      if (fallback) utterance.voice = fallback;
      else utterance.lang = isIndonesian ? 'id-ID' : 'en-US';
    }
    utterance.rate = current.rate;
    utterance.pitch = current.pitch;
    utterance.volume = current.volume;
    utterRef.current = utterance;
    setIndex(i);
    indexRef.current = i;
    utterance.onstart = () => {
      if (token !== tokenRef.current || !mountedRef.current) return;
      setPlaying(true);
      setPaused(false);
    };
    utterance.onend = () => {
      if (token !== tokenRef.current || !mountedRef.current) return;
      const next = i + 1;
      if (next < list.length) {
        speakAtRef.current(next);
      } else {
        setPlaying(false);
        setPaused(false);
        notify('Buku selesai dibacakan.', 'success');
      }
    };
    utterance.onerror = (event) => {
      if (token !== tokenRef.current || !mountedRef.current) return;
      if (event.error === 'interrupted' || event.error === 'canceled') return;
      setPlaying(false);
      setPaused(false);
      notify('Mesin suara browser tidak dapat membacakan bagian ini.', 'error');
    };
    synth.speak(utterance);
  }, [voices, notify]);

  speakAtRef.current = speakAt;

  // Start reading after this panel opens. Triggered by the TTS button, which is a user gesture.
  useEffect(() => {
    const timer = window.setTimeout(() => speakAtRef.current(indexRef.current), 260);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sleep timer: cancels playback after the chosen number of minutes.
  useEffect(() => {
    if (!tts.sleepMinutes || !playing) return undefined;
    const timer = window.setTimeout(() => {
      tokenRef.current += 1;
      window.speechSynthesis?.cancel();
      setPlaying(false);
      setPaused(false);
      notify(`Timer tidur ${tts.sleepMinutes} menit selesai. Selamat beristirahat.`, 'info');
    }, tts.sleepMinutes * 60000);
    return () => window.clearTimeout(timer);
  }, [tts.sleepMinutes, playing, notify]);

  const togglePlay = () => {
    const synth = window.speechSynthesis;
    if (!synth) return;
    if (!playing && !paused) {
      speakAt(indexRef.current);
      return;
    }
    if (paused) {
      synth.resume();
      setPaused(false);
      setPlaying(true);
    } else {
      synth.pause();
      setPaused(true);
    }
  };

  const stop = () => {
    tokenRef.current += 1;
    window.speechSynthesis?.cancel();
    setPlaying(false);
    setPaused(false);
  };

  const move = (delta: number) => {
    const next = Math.max(0, Math.min(sentences.length - 1, indexRef.current + delta));
    speakAt(next);
  };

  const current = sentences[index];
  const currentChapter = chapters[current?.chapterIndex ?? startChapter];
  const total = sentences.length;
  const progress = total ? ((index + 1) / total) * 100 : 0;

  return (
    <div className="tts-panel" onClick={(e) => e.stopPropagation()} role="region" aria-label="Pemutar buku bersuara">
      <div className="tts-panel-glow" aria-hidden="true" />
      <div className="tts-head">
        <div className="tts-title"><span className="tts-wave"><i /><i /><i /><i /></span><div><strong>Bacakan buku</strong><small>{currentChapter?.title ?? 'Mulai dari bagian ini'}</small></div></div>
        <button className="tts-close" onClick={onClose} aria-label="Tutup pemutar suara"><X size={18} /></button>
      </div>
      {!supported ? (
        <div className="tts-unsupported"><strong>Browser ini belum mendukung pembacaan suara.</strong><p>Gunakan Chrome atau Edge terbaru, atau dengarkan buku dengan screen reader perangkatmu.</p></div>
      ) : (
        <>
          <p className="tts-current-sentence" aria-live="polite">{current?.text ?? 'Tidak ada teks untuk dibacakan.'}</p>
          <div className="tts-progress-row"><span>{paused ? 'Dijeda' : playing ? 'Sedang membaca' : 'Siap dibacakan'}</span><small>Kalimat {Math.min(total, index + 1)} dari {total}</small></div>
          <div className="tts-progress"><span style={{ width: `${progress}%` }} /></div>
          <div className="tts-transport">
            <button className="tts-icon-btn" onClick={() => move(-1)} aria-label="Kalimat sebelumnya"><SkipBack size={19} /></button>
            <button className="tts-play-btn" onClick={togglePlay} aria-label={playing && !paused ? 'Jeda' : 'Putar'}>{playing && !paused ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" style={{ marginLeft: 2 }} />}</button>
            <button className="tts-icon-btn" onClick={() => move(1)} aria-label="Kalimat berikutnya"><SkipForward size={19} /></button>
            <button className="tts-icon-btn stop" onClick={stop} aria-label="Berhenti" title="Berhenti"><Square size={17} fill="currentColor" /></button>
          </div>
          <div className="tts-settings-grid">
            <label className="tts-voice-select"><span><Volume2 size={14} /> Suara</span>
              <select value={tts.voiceURI} onChange={(e) => onUpdateTts({ voiceURI: e.target.value })} aria-label="Pilih suara TTS">
                <option value="">Otomatis (ikuti bahasa)</option>
                {voices.map((v) => <option key={v.voiceURI} value={v.voiceURI}>{v.name} — {v.lang}</option>)}
              </select>
            </label>
            <label className="tts-sleep-select"><span><Timer size={14} /> Timer tidur</span>
              <select value={tts.sleepMinutes} onChange={(e) => onUpdateTts({ sleepMinutes: Number(e.target.value) })} aria-label="Timer tidur">
                <option value={0}>Nonaktif</option>
                <option value={5}>5 menit</option>
                <option value={15}>15 menit</option>
                <option value={30}>30 menit</option>
              </select>
            </label>
            <label className="tts-range"><span>Kecepatan <output>{tts.rate.toFixed(2)}×</output></span><input type="range" min={0.5} max={2} step={0.05} value={tts.rate} onChange={(e) => onUpdateTts({ rate: Number(e.target.value) })} /></label>
            <label className="tts-range"><span>Nada <output>{tts.pitch.toFixed(2)}</output></span><input type="range" min={0.5} max={1.8} step={0.05} value={tts.pitch} onChange={(e) => onUpdateTts({ pitch: Number(e.target.value) })} /></label>
            <label className="tts-range"><span>Volume <output>{Math.round(tts.volume * 100)}%</output></span><input type="range" min={0} max={1} step={0.05} value={tts.volume} onChange={(e) => onUpdateTts({ volume: Number(e.target.value) })} /></label>
          </div>
          <p className="tts-footnote">Perubahan kecepatan dan nada berlaku untuk kalimat berikutnya. Suara memakai mesin TTS bawaan browser.</p>
        </>
      )}
    </div>
  );
}
