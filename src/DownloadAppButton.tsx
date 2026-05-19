import { Download, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

type InstallPlatform = 'ios' | 'android' | 'windows' | 'mac' | 'other'

function isStandaloneApp() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    ('standalone' in window.navigator &&
      (window.navigator as Navigator & { standalone?: boolean }).standalone)
  )
}

function getInstallPlatform(): InstallPlatform {
  const ua = window.navigator.userAgent
  if (/iphone|ipad|ipod/i.test(ua)) return 'ios'
  if (/android/i.test(ua)) return 'android'
  if (/win/i.test(ua)) return 'windows'
  if (/mac/i.test(ua)) return 'mac'
  return 'other'
}

function isChromiumBrowser() {
  const ua = window.navigator.userAgent
  return /chrome|crios|edg/i.test(ua) && !/firefox|fxios/i.test(ua)
}

function getInstallSteps(platform: InstallPlatform): string[] {
  switch (platform) {
    case 'ios':
      return [
        'Tap the Share button at the bottom of Safari.',
        'Scroll down and tap Add to Home Screen.',
        'Tap Add in the top-right corner.',
      ]
    case 'android':
      return [
        'Tap the menu (⋮) in the top-right corner.',
        'Choose Install app or Add to Home screen.',
        'Tap Install to confirm.',
      ]
    case 'windows':
      return [
        'Use Google Chrome or Microsoft Edge (Firefox cannot install this app).',
        'Look for the install icon (⊕ or monitor) in the address bar on the right.',
        'Or open the browser menu (⋮) → Apps → Install PocketPOS.',
        'Click Install. PocketPOS will open from your Start menu like a normal app.',
      ]
    case 'mac':
      return [
        'Use Google Chrome or Microsoft Edge.',
        'Click the install icon in the address bar, or open the browser menu.',
        'Choose Install PocketPOS, then confirm.',
      ]
    default:
      return [
        'Open this site in Chrome or Edge.',
        'Use the install icon in the address bar or the browser menu.',
        'Choose Install PocketPOS and confirm.',
      ]
  }
}

function getInstallNote(
  platform: InstallPlatform,
  hasPrompt: boolean,
): string | null {
  if (platform === 'ios') {
    return null
  }

  if (!isChromiumBrowser()) {
    return 'Your current browser cannot install PocketPOS. On PC, switch to Chrome or Edge, then click Download app again.'
  }

  if (hasPrompt) {
    return null
  }

  if (platform === 'windows' || platform === 'mac') {
    const onLocalhost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'

    if (onLocalhost) {
      return 'Install may not appear on localhost in some setups. Deploy the site with HTTPS (for example Vercel or Netlify), then install from the live URL.'
    }

    return 'Install only works over HTTPS on a live website. There is no .exe file — the browser adds PocketPOS to your PC as an installed app.'
  }

  return 'Install works in Chrome or Edge over HTTPS. PocketPOS does not download as a file from a store.'
}

export function DownloadAppButton() {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(isStandaloneApp)
  const [showGuide, setShowGuide] = useState(false)
  const [showPlatformChooser, setShowPlatformChooser] = useState(false)
  const [selectedPlatform, setSelectedPlatform] = useState<InstallPlatform | null>(null)

  const currentPlatform = getInstallPlatform()
  const displayPlatform = selectedPlatform || currentPlatform
  const steps = getInstallSteps(displayPlatform)
  const note = getInstallNote(displayPlatform, Boolean(deferredPrompt) && displayPlatform === currentPlatform)

  useEffect(() => {
    function onBeforeInstall(event: Event) {
      event.preventDefault()
      setDeferredPrompt(event as BeforeInstallPromptEvent)
    }

    function onInstalled() {
      setInstalled(true)
      setDeferredPrompt(null)
      setShowGuide(false)
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  async function handleDownload() {
    if (installed) {
      return
    }
    setShowPlatformChooser(true)
  }

  async function handlePlatformSelect(p: InstallPlatform) {
    setShowPlatformChooser(false)
    setSelectedPlatform(p)
    
    if (p === currentPlatform && deferredPrompt) {
      try {
        await deferredPrompt.prompt()
        const choice = await deferredPrompt.userChoice
        if (choice.outcome === 'accepted') {
          setInstalled(true)
        } else {
          setShowGuide(true)
        }
      } catch {
        setShowGuide(true)
      } finally {
        setDeferredPrompt(null)
      }
      return
    }
    
    setShowGuide(true)
  }

  if (installed) {
    return null
  }

  const buttonLabel =
    currentPlatform === 'windows' || currentPlatform === 'mac' ? 'Install on PC' : 'Download app'

  return (
    <>
      <div className="download-app">
        <button
          className="ghost-action download-app-button"
          type="button"
          onClick={() => void handleDownload()}
        >
          <Download size={17} />
          {buttonLabel}
        </button>
      </div>

      {showPlatformChooser
        ? createPortal(
            <div
              className="install-guide-backdrop"
              role="dialog"
              aria-modal="true"
              aria-labelledby="platform-chooser-title"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                  setShowPlatformChooser(false)
                }
              }}
            >
              <div className="install-guide-card">
                <div className="install-guide-header">
                  <h2 id="platform-chooser-title">Choose Platform</h2>
                  <button
                    className="icon-button"
                    type="button"
                    onClick={() => setShowPlatformChooser(false)}
                    aria-label="Close platform chooser"
                    title="Close"
                  >
                    <X size={17} />
                  </button>
                </div>

                <p className="install-guide-lead" style={{ marginBottom: '16px' }}>
                  Select the platform you want to install PocketPOS on:
                </p>

                <div style={{ display: 'grid', gap: '10px' }}>
                  <button className="ghost-action" style={{ width: '100%' }} onClick={() => handlePlatformSelect('ios')}>iOS (iPhone/iPad)</button>
                  <button className="ghost-action" style={{ width: '100%' }} onClick={() => handlePlatformSelect('android')}>Android</button>
                  <button className="ghost-action" style={{ width: '100%' }} onClick={() => handlePlatformSelect('windows')}>Windows</button>
                  <button className="ghost-action" style={{ width: '100%' }} onClick={() => handlePlatformSelect('mac')}>Mac</button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}

      {showGuide
        ? createPortal(
            <div
              className="install-guide-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="install-guide-title"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowGuide(false)
            }
          }}
        >
          <div className="install-guide-card">
            <div className="install-guide-header">
              <h2 id="install-guide-title">Install PocketPOS</h2>
              <button
                className="icon-button"
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install guide"
                title="Close"
              >
                <X size={17} />
              </button>
            </div>

            <p className="install-guide-lead">
              {displayPlatform === 'windows' || displayPlatform === 'mac'
                ? 'This does not download a .exe installer. Chrome or Edge installs PocketPOS as an app on your computer — you open it from the Start menu or taskbar.'
                : 'PocketPOS installs to your device like an app. No app store needed.'}
            </p>

            <ol className="install-guide-steps">
              {steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>

            {note ? <p className="install-guide-note">{note}</p> : null}

            <button
              className="primary-action install-guide-done"
              type="button"
              onClick={() => setShowGuide(false)}
            >
              Got it
            </button>
          </div>
            </div>,
            document.body,
          )
        : null}
    </>
  )
}
