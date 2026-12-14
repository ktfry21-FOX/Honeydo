import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useSpeechRecognition } from '../lib/speech'
import { timeLabel } from '../lib/dates'
import { GROCERY_LIST_ID, TODO_LIST_ID } from '../lib/lists'
import type { ChatMessage, ListDef, ListItem } from '../lib/types'
import {
  ArrowUpIcon,
  CloseIcon,
  LockIcon,
  MicIcon,
  SoundOffIcon,
  SoundOnIcon,
} from './icons'
import { BrandMark } from './BrandMark'
import { Orb } from './Orb'

interface ButlerOverlayProps {
  items: ListItem[]
  lists: ListDef[]
  activeListId: string
  messages: ChatMessage[]
  autoListen: boolean
  muted: boolean
  soundSupported: boolean
  onToggleMuted: () => void
  onCancelSpeech: () => void
  onSend: (text: string) => void
  onClose: () => void
}

function suggestionsFor(list: ListDef | null): string[] {
  if (!list) {
    return [
      'Can I see my grocery list?',
      'Add bananas, ice cream and honey to my grocery list',
      'Add call the plumber to my to-do list',
    ]
  }
  if (list.id === GROCERY_LIST_ID) {
    return [
      'Can I see my grocery list?',
      'Add milk and eggs to my grocery list',
      'Add call the plumber to my to-do list',
    ]
  }
  if (list.id === TODO_LIST_ID) {
    return [
      'Can I see my to-do list?',
      'Add call the plumber to my to-do list',
      'What is on my list?',
    ]
  }
  const addExample =
    list.kind === 'task'
      ? `Add call the campsite to my ${list.name} list`
      : `Add batteries and water to my ${list.name} list`
  return [`Can I see my ${list.name} list?`, addExample, 'What is on my list?']
}

export function ButlerOverlay({
  items,
  lists,
  activeListId,
  messages,
  autoListen,
  muted,
  soundSupported,
  onToggleMuted,
  onCancelSpeech,
  onSend,
  onClose,
}: ButlerOverlayProps) {
  const [draft, setDraft] = useState('')
  const [interim, setInterim] = useState('')
  const [heard, setHeard] = useState('')
  const [thinking, setThinking] = useState(false)
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const feedRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<number | null>(null)
  const submitRef = useRef<(value: string) => void>(() => undefined)

  const recognition = useSpeechRecognition({
    onFinal: (text) => {
      setHeard(text)
      setInterim('')
      submitRef.current(text)
    },
    onInterim: (text) => setInterim(text),
    onError: (message) => {
      setInterim('')
      setVoiceError(message)
    },
  })

  const submit = (value: string) => {
    const text = value.trim()
    if (!text) return
    onCancelSpeech()
    recognition.stop()
    setDraft('')
    setInterim('')
    setVoiceError(null)
    setThinking(true)
    if (timerRef.current) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      onSend(text)
      setThinking(false)
    }, 360)
  }
  submitRef.current = submit

  const startListening = () => {
    onCancelSpeech()
    setVoiceError(null)
    setInterim('')
    setHeard('')
    if (!recognition.supported) {
      setVoiceError('Voice input is not supported in this browser. You can type instead.')
      return
    }
    recognition.start()
  }

  const toggleMic = () => {
    if (recognition.listening) recognition.stop()
    else startListening()
  }

  useEffect(() => {
    if (!autoListen) return
    const timer = window.setTimeout(() => {
      onCancelSpeech()
      if (recognition.supported) recognition.start()
    }, 700)
    return () => window.clearTimeout(timer)
    // This runs once when the console opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    panelRef.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight
    }
  }, [messages.length, thinking])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  const activeList = lists.find((list) => list.id === activeListId) ?? null
  const contextLabel = activeList?.name ?? 'All lists'
  const openItems = items.filter(
    (item) => !item.done && (!activeList || item.listId === activeList.id),
  ).length
  const suggestions = suggestionsFor(activeList)
  const visibleMessages = messages.slice(-40)
  const transcript =
    interim ||
    heard ||
    (recognition.listening
      ? 'Go ahead — I am listening.'
      : thinking
        ? 'One moment. I am arranging it.'
        : 'Say "add oat milk and eggs" or "what is on my list?"')

  const handleFormSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit(draft)
  }

  return (
    <div className="overlay">
      <div className="overlay-scrim" onClick={onClose} aria-hidden="true" />
      <div
        className="overlay-panel"
        role="dialog"
        aria-modal="true"
        aria-label="HONEY DO AI butler"
        ref={panelRef}
        tabIndex={-1}
      >
        <header className="overlay-head">
          <div className="overlay-brand">
            <BrandMark size={34} />
            <div className="overlay-brand-text">
              <span className="overlay-title">
                HONEY DO <span>Butler</span>
              </span>
              <span className="overlay-sub">
                <span className={`live-dot${recognition.listening ? ' is-pulsing' : ''}`} />
                {recognition.listening ? 'Listening' : 'At your service'} · {openItems} open ·{' '}
                {contextLabel}
              </span>
            </div>
          </div>
          <div className="overlay-actions">
            {soundSupported && (
              <button
                type="button"
                className="icon-button"
                onClick={onToggleMuted}
                aria-label={muted ? 'Turn butler voice on' : 'Mute butler voice'}
                title={muted ? 'Voice off' : 'Voice on'}
              >
                {muted ? <SoundOffIcon size={17} /> : <SoundOnIcon size={17} />}
              </button>
            )}
            <button type="button" className="close-button" onClick={onClose} aria-label="Close butler">
              <CloseIcon size={18} />
            </button>
          </div>
        </header>

        <div className="overlay-body">
          <section className="voice-pane" aria-label="Voice controls">
            <div className="voice-glow" aria-hidden="true" />
            <div className="voice-top">
              <span className="micro">Voice channel</span>
              <span className={`live-pill${recognition.listening ? ' is-live' : ''}`}>
                <span className="live-dot" />
                {recognition.listening ? 'Live' : 'Standby'}
              </span>
            </div>

            <div className="voice-orb">
              <Orb
                size={144}
                listening={recognition.listening}
                onClick={toggleMic}
                label="Tap to speak"
                showCaption={false}
              />
              <span className="orb-caption">
                <span className="orb-caption-dot" />
                {recognition.listening ? 'Listening' : 'Tap to speak'}
              </span>
            </div>

            <div className="voice-status" aria-live="polite">
              <h3>
                {recognition.listening
                  ? 'I am listening.'
                  : thinking
                    ? 'One moment.'
                    : 'Speak. I will handle it.'}
              </h3>
              <p className={`live-transcript${voiceError ? ' is-error' : ''}`}>
                {voiceError ?? transcript}
              </p>
            </div>

            <div className={`waveform${recognition.listening || thinking ? ' is-active' : ''}`} aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
              <i />
            </div>

            <div className="suggestions">
              {suggestions.map((suggestion) => (
                <button
                  type="button"
                  className="suggestion-chip"
                  key={suggestion}
                  onClick={() => submit(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>

            <p className="voice-hint">
              <LockIcon size={12} />
              Your list stays on this device.
            </p>
          </section>

          <section className="chat-pane" aria-label="Conversation">
            <div className="chat-top">
              <span className="chat-label">Conversation</span>
              <span className="chat-count">{visibleMessages.length} messages</span>
            </div>

            <div className="chat-feed" ref={feedRef} aria-live="polite">
              {visibleMessages.map((message) => (
                <div key={message.id} className={`message message-${message.role}`}>
                  {message.role === 'butler' && (
                    <div className="message-top">
                      <BrandMark size={14} />
                      <span>Honey Do</span>
                      <time>{timeLabel(message.at)}</time>
                    </div>
                  )}
                  <div className="message-bubble">{message.text}</div>
                  {message.tag && <span className="message-tag">{message.tag}</span>}
                  {message.role === 'user' && (
                    <time className="message-user-time">{timeLabel(message.at)}</time>
                  )}
                </div>
              ))}
              {thinking && (
                <div className="message message-butler">
                  <div className="message-top">
                    <BrandMark size={14} />
                    <span>Honey Do</span>
                  </div>
                  <div className="message-bubble thinking-bubble" aria-label="Butler is thinking">
                    <span className="typing">
                      <i />
                      <i />
                      <i />
                    </span>
                  </div>
                </div>
              )}
            </div>

            <form className="composer" onSubmit={handleFormSubmit}>
              <button
                type="button"
                className={`composer-mic${recognition.listening ? ' is-live' : ''}`}
                onClick={toggleMic}
                aria-label={recognition.listening ? 'Stop listening' : 'Speak to your butler'}
              >
                <MicIcon size={18} />
              </button>
              <label className="sr-only" htmlFor="butler-input">
                Message your butler
              </label>
              <input
                id="butler-input"
                className="composer-input"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Type to your butler…"
                autoComplete="off"
              />
              <button
                type="submit"
                className="composer-send"
                disabled={!draft.trim()}
                aria-label="Send message"
              >
                <ArrowUpIcon size={17} />
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  )
}
