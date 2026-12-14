import { useCallback, useEffect, useRef, useState } from 'react'
import { ButlerOverlay } from './components/ButlerOverlay'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { ListBoard } from './components/ListBoard'
import { Rail } from './components/Rail'
import { Toast } from './components/Toast'
import { BrandMark } from './components/BrandMark'
import { ALL_LISTS, GROCERY_LIST_ID, TODO_LIST_ID } from './lib/lists'
import { useHoneyDo } from './lib/store'
import { useButlerVoice } from './lib/speech'
import type { Kind } from './lib/types'

interface LaunchState {
  butler: boolean
  listId: string
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function readLaunchState(): LaunchState {
  if (typeof window === 'undefined') return { butler: false, listId: ALL_LISTS }
  const params = new URLSearchParams(window.location.search)
  const listParam = params.get('list')
  const filterParam = params.get('filter')
  const listId =
    listParam ??
    (filterParam === 'groceries'
      ? GROCERY_LIST_ID
      : filterParam === 'tasks' || filterParam === 'to-dos'
        ? TODO_LIST_ID
        : ALL_LISTS)
  return { butler: params.get('listen') === '1', listId }
}

function useInstallPrompt() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault()
      setPromptEvent(event as InstallPromptEvent)
    }
    const onInstalled = () => {
      setInstalled(true)
      setPromptEvent(null)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    if (window.matchMedia('(display-mode: standalone)').matches) setInstalled(true)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  const install = useCallback(async () => {
    if (!promptEvent) return false
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice
    setPromptEvent(null)
    return choice.outcome === 'accepted'
  }, [promptEvent])

  return { canInstall: Boolean(promptEvent) && !installed, installed, install }
}

export default function App() {
  const {
    items,
    messages,
    lists,
    activeListId,
    send,
    addManualItem,
    createList,
    deleteList,
    setActiveList,
    toggleDone,
    removeItem,
    clearCompleted,
  } = useHoneyDo()
  const voice = useButlerVoice()
  const { canInstall, install } = useInstallPrompt()
  const launch = useRef<LaunchState>(readLaunchState())

  const [butlerOpen, setButlerOpen] = useState(launch.current.butler)
  const [autoListen, setAutoListen] = useState(launch.current.butler)
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  const [pastHero, setPastHero] = useState(() => (typeof window === 'undefined' ? false : window.scrollY > 560))
  const toastTimer = useRef<number | null>(null)
  const railTimer = useRef<number | null>(null)

  const showToast = useCallback((text: string) => {
    setToast({ id: Date.now(), text })
    if (toastTimer.current) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 3200)
  }, [])

  const handleSend = useCallback(
    (text: string) => {
      const outcome = send(text)
      if (outcome) voice.speak(outcome.reply)
      return outcome
    },
    [send, voice],
  )

  const openButler = useCallback((listen = false) => {
    setAutoListen(listen)
    setButlerOpen(true)
  }, [])

  const closeButler = useCallback(() => {
    setButlerOpen(false)
    setAutoListen(false)
    voice.cancel()
  }, [voice.cancel])

  const handleManualAdd = useCallback(
    (text: string, listId: string) => {
      const result = addManualItem(text, listId)
      if (result.ok) showToast(result.message)
      return result.ok ? null : result.message
    },
    [addManualItem, showToast],
  )

  const handleCreateList = useCallback(
    (name: string, kind: Kind) => {
      const result = createList(name, kind)
      if (result.ok) showToast(result.message)
      return result
    },
    [createList, showToast],
  )

  const handleDeleteList = useCallback(
    (id: string) => {
      const result = deleteList(id)
      if (result.ok) showToast(result.message)
      return result
    },
    [deleteList, showToast],
  )

  const handleButlerSend = (text: string) => {
    handleSend(text)
  }

  const handleAsk = (text: string) => {
    setAutoListen(false)
    setButlerOpen(true)
    if (railTimer.current) window.clearTimeout(railTimer.current)
    railTimer.current = window.setTimeout(() => {
      handleSend(text)
    }, 420)
  }

  const handleInstall = async () => {
    const accepted = await install()
    if (accepted) showToast('HONEY DO is on your home screen.')
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setAutoListen(false)
        setButlerOpen(true)
      }
    }
    const onScroll = () => setPastHero(window.scrollY > 560)
    const params = new URLSearchParams(window.location.search)
    const openList = (params.has('filter') || params.has('list')) && params.get('listen') !== '1'
    let listTimer: number | null = null

    if (launch.current.listId !== ALL_LISTS) {
      setActiveList(launch.current.listId)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('scroll', onScroll, { passive: true })
    if (window.location.search || window.location.hash) {
      window.history.replaceState({}, '', window.location.pathname)
    }
    if (openList) {
      listTimer = window.setTimeout(() => {
        document.getElementById('list')?.scrollIntoView({ block: 'start' })
      }, 320)
    }

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', onScroll)
      if (listTimer) window.clearTimeout(listTimer)
      if (toastTimer.current) window.clearTimeout(toastTimer.current)
      if (railTimer.current) window.clearTimeout(railTimer.current)
    }
  }, [setActiveList])

  return (
    <div className="app" id="top">
      <div className="ambient" aria-hidden="true">
        <div className="ambient-glow ambient-glow-a" />
        <div className="ambient-glow ambient-glow-b" />
        <div className="ambient-grid" />
        <div className="ambient-grain" />
        <div className="ambient-vignette" />
      </div>

      <Header
        muted={voice.muted}
        soundSupported={voice.supported}
        onToggleMuted={voice.toggleMuted}
        canInstall={canInstall}
        onInstall={handleInstall}
        onOpenButler={() => openButler(false)}
      />

      <Hero items={items} onSpeak={() => openButler(true)} />

      <main className="content-grid">
        <ListBoard
          items={items}
          lists={lists}
          activeListId={activeListId}
          onActiveList={setActiveList}
          onToggle={toggleDone}
          onRemove={removeItem}
          onClearCompleted={clearCompleted}
          onQuickAdd={handleManualAdd}
          onSpeak={() => openButler(true)}
          onCreateList={handleCreateList}
          onDeleteList={handleDeleteList}
        />
        <Rail
          items={items}
          messages={messages}
          onAsk={handleAsk}
          onOpenButler={() => openButler(false)}
        />
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <BrandMark size={28} />
            <span>Honey Do</span>
          </div>
          <p className="footer-copy">Stored on this device. No accounts. No noise.</p>
          <p className="footer-hint">On iPhone: Share → Add to Home Screen.</p>
        </div>
      </footer>

      {pastHero && !butlerOpen && (
        <button
          type="button"
          className="fab"
          onClick={() => openButler(false)}
          aria-label="Open HONEY DO butler"
        >
          <span className="fab-orb" aria-hidden="true" />
          <span className="fab-label">Ask HONEY DO</span>
        </button>
      )}

      {butlerOpen && (
        <ButlerOverlay
          items={items}
          lists={lists}
          activeListId={activeListId}
          messages={messages}
          autoListen={autoListen}
          muted={voice.muted}
          soundSupported={voice.supported}
          onToggleMuted={voice.toggleMuted}
          onCancelSpeech={voice.cancel}
          onSend={handleButlerSend}
          onClose={closeButler}
        />
      )}

      {toast && <Toast key={toast.id} message={toast.text} />}
    </div>
  )
}
