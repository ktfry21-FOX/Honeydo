import { useCallback, useEffect, useRef, useState } from 'react'

interface SpeechResultEvent {
  resultIndex: number
  results: ArrayLike<{
    isFinal: boolean
    0: { transcript: string }
  }>
}

interface RecognitionLike {
  lang: string
  interimResults: boolean
  continuous: boolean
  maxAlternatives: number
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  onstart: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type RecognitionConstructor = new () => RecognitionLike

function getRecognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === 'undefined') return null
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor
    webkitSpeechRecognition?: RecognitionConstructor
  }
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null
}

export interface RecognitionOptions {
  onFinal: (text: string) => void
  onInterim?: (text: string) => void
  onError?: (message: string) => void
}

export function useSpeechRecognition(options: RecognitionOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options
  const recognitionRef = useRef<RecognitionLike | null>(null)
  const [listening, setListening] = useState(false)
  const [supported] = useState(() => Boolean(getRecognitionConstructor()))

  const stop = useCallback(() => {
    const recognition = recognitionRef.current
    if (recognition) {
      try {
        recognition.stop()
      } catch {
        // Recognition may already be stopped.
      }
    }
    setListening(false)
  }, [])

  const start = useCallback(() => {
    const Constructor = getRecognitionConstructor()
    if (!Constructor) {
      optionsRef.current.onError?.('Voice input is not supported in this browser. You can type instead.')
      return
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort()
      } catch {
        // Ignore a stale session.
      }
    }

    const recognition = new Constructor()
    recognition.lang = navigator.language?.startsWith('en') ? navigator.language : 'en-US'
    recognition.interimResults = true
    recognition.continuous = false
    recognition.maxAlternatives = 1

    recognition.onstart = () => {
      setListening(true)
    }

    recognition.onresult = (event) => {
      let interim = ''
      let final = ''
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        const transcript = result[0]?.transcript ?? ''
        if (result.isFinal) final += transcript
        else interim += transcript
      }
      if (interim.trim()) optionsRef.current.onInterim?.(interim.trim())
      if (final.trim()) {
        setListening(false)
        optionsRef.current.onFinal(final.trim())
      }
    }

    recognition.onerror = (event) => {
      setListening(false)
      if (event.error === 'aborted') return
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        optionsRef.current.onError?.('Microphone access is blocked. Allow it in your browser to speak.')
      } else if (event.error === 'no-speech') {
        optionsRef.current.onError?.("I didn't hear anything. Try again, or type instead.")
      } else if (event.error === 'network') {
        optionsRef.current.onError?.('Voice needs a network connection in this browser.')
      } else {
        optionsRef.current.onError?.('Voice input had a problem. Try again, or type instead.')
      }
    }

    recognition.onend = () => {
      setListening(false)
    }

    recognitionRef.current = recognition
    try {
      recognition.start()
    } catch {
      setListening(false)
      optionsRef.current.onError?.('Voice input is busy. Try again in a moment.')
    }
  }, [])

  const toggle = useCallback(() => {
    if (listening) stop()
    else start()
  }, [listening, start, stop])

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort()
        } catch {
          // Ignore cleanup errors.
        }
      }
    }
  }, [])

  return { supported, listening, start, stop, toggle }
}

function pickButlerVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const english = voices.filter((voice) => voice.lang.toLowerCase().startsWith('en'))
  if (!english.length) return null
  const scored = english.map((voice) => {
    let score = 0
    const name = voice.name.toLowerCase()
    if (voice.lang.toLowerCase().startsWith('en-gb')) score += 5
    if (/(daniel|arthur|george|oliver|male|serena|kate)/.test(name)) score += 2
    if (/google uk english male/.test(name)) score += 4
    if (voice.localService) score += 1
    return { voice, score }
  })
  scored.sort((a, b) => b.score - a.score)
  return scored[0]?.voice ?? null
}

export function useButlerVoice() {
  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('honeydo:muted') === '1'
    } catch {
      return false
    }
  })
  const voicesRef = useRef<SpeechSynthesisVoice[]>([])
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window

  useEffect(() => {
    if (!supported) return
    const updateVoices = () => {
      voicesRef.current = window.speechSynthesis.getVoices()
    }
    updateVoices()
    window.speechSynthesis.addEventListener?.('voiceschanged', updateVoices)
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', updateVoices)
      window.speechSynthesis.cancel()
    }
  }, [supported])

  useEffect(() => {
    try {
      localStorage.setItem('honeydo:muted', muted ? '1' : '0')
    } catch {
      // Storage can be unavailable in private browsing.
    }
    if (muted && supported) window.speechSynthesis.cancel()
  }, [muted, supported])

  const speak = useCallback(
    (text: string) => {
      if (!supported || muted || !text.trim()) return
      const synth = window.speechSynthesis
      synth.cancel()
      const utterance = new SpeechSynthesisUtterance(text)
      const voice = pickButlerVoice(
        voicesRef.current.length ? voicesRef.current : synth.getVoices(),
      )
      if (voice) utterance.voice = voice
      utterance.lang = voice?.lang ?? 'en-GB'
      utterance.rate = 1.02
      utterance.pitch = 0.92
      utterance.volume = 1
      synth.speak(utterance)
    },
    [muted, supported],
  )

  const cancel = useCallback(() => {
    if (supported) window.speechSynthesis.cancel()
  }, [supported])

  return {
    supported,
    muted,
    setMuted,
    toggleMuted: () => setMuted((value) => !value),
    speak,
    cancel,
  }
}
