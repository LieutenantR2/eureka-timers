/**
 * Alert sounds, played with the Web Audio API from the files in `public/sounds` (with a
 * synthesized chime if a file can't be loaded). Browsers keep audio suspended until the user
 * interacts with the page, so the shared context reports whether it's still blocked.
 */

/** Which alert to play: a window opening within 5 minutes, or opening now. */
export type AlertSound = 'soon' | 'open'

const SOUND_FILES: Record<AlertSound, string> = {
  soon: 'FFXIV_Linkshell_Transmission.mp3',
  open: 'FFXIV_Feature_Unlocked.mp3',
}

let context: AudioContext | null = null
const listeners = new Set<() => void>()

function notify() {
  for (const listener of listeners) {
    listener()
  }
}

function ensureContext(): AudioContext {
  if (context === null) {
    context = new AudioContext()
    context.addEventListener('statechange', notify)
    notify()
  }
  return context
}

/** 0-1 as set by the user; see `setVolume`. */
let volume = 1
/** Every sound plays through this, so one setting controls the volume of all of them. */
let master: GainNode | null = null

/** Loudness is heard roughly logarithmically, so squaring gives the quiet end of the range finer steps. */
function toGain(value: number): number {
  return value * value
}

function output(): AudioNode {
  const audio = ensureContext()
  if (master === null) {
    master = audio.createGain()
    master.gain.value = toGain(volume)
    master.connect(audio.destination)
  }
  return master
}

/** Sets the volume of all alert sounds, from 0 (silent) to 1 (the files' full volume). */
export function setVolume(value: number): void {
  volume = Math.min(1, Math.max(0, value))
  if (master !== null) {
    master.gain.value = toGain(volume)
  }
}

/** For `useSyncExternalStore`: calls `listener` whenever the audio state changes. */
export function subscribeAudio(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Whether audio has been set up but the browser hasn't allowed it to play yet. */
export function isAudioBlocked(): boolean {
  return context !== null && context.state !== 'running'
}

/** Sets up audio and asks the browser to allow it; only succeeds during a click or key press. */
export function unlockAudio(): void {
  ensureContext()
    .resume()
    .catch(() => {
      // Still blocked: the next interaction tries again.
    })
}

/** Decoded sounds, loaded once each; a failed load is forgotten so the next play tries again. */
const buffers = new Map<AlertSound, Promise<AudioBuffer | null>>()

function loadSound(sound: AlertSound): Promise<AudioBuffer | null> {
  let buffer = buffers.get(sound)
  if (buffer === undefined) {
    buffer = fetch(`${import.meta.env.BASE_URL}sounds/${SOUND_FILES[sound]}`)
      .then((response) => {
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`)
        }
        return response.arrayBuffer()
      })
      .then((data) => ensureContext().decodeAudioData(data))
      .catch(() => {
        buffers.delete(sound)
        return null
      })
    buffers.set(sound, buffer)
  }
  return buffer
}

/** Starts loading every alert sound, so the first alert plays without a delay. */
export function preloadSounds(): void {
  for (const sound of Object.keys(SOUND_FILES) as AlertSound[]) {
    void loadSound(sound)
  }
}

/** Plays an alert sound, or the fallback chime if its file can't be loaded. */
export function playSound(sound: AlertSound): void {
  const audio = ensureContext()
  const destination = output()
  void loadSound(sound).then((buffer) => {
    if (buffer === null) {
      playChime()
      return
    }
    const source = audio.createBufferSource()
    source.buffer = buffer
    source.connect(destination)
    source.start()
  })
}

/** Two rising notes, about half a second long: the fallback when a sound file can't be loaded. */
function playChime(): void {
  const audio = ensureContext()
  const start = audio.currentTime + 0.01
  const notes: [frequency: number, offset: number][] = [
    [880, 0],
    [1318.5, 0.16],
  ]
  for (const [frequency, offset] of notes) {
    const oscillator = audio.createOscillator()
    const gain = audio.createGain()
    const at = start + offset
    oscillator.type = 'sine'
    oscillator.frequency.value = frequency
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.3, at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.55)
    oscillator.connect(gain).connect(output())
    oscillator.start(at)
    oscillator.stop(at + 0.6)
  }
}
