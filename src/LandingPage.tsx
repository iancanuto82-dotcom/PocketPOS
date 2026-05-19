import {
  ArrowRight,
  BarChart3,
  Boxes,
  Receipt,
  ScanBarcode,
  ShoppingCart,
  Store,
  Zap,
} from 'lucide-react'
import { DownloadAppButton } from './DownloadAppButton'
import './LandingPage.css'

type LandingPageProps = {
  onOpenApp: () => void
}

const features = [
  {
    icon: ShoppingCart,
    title: 'Fast checkout',
    copy: 'Tap products into the cart, take cash, and print receipts in seconds.',
  },
  {
    icon: Store,
    title: 'Product catalog',
    copy: 'Keep SKUs, prices, categories, and stock levels organized in one place.',
  },
  {
    icon: ScanBarcode,
    title: 'Barcode scanning',
    copy: 'Scan items with your device camera and add them to the cart automatically.',
  },
  {
    icon: Receipt,
    title: 'Sales history',
    copy: 'Review past transactions with item breakdowns, cash, and change.',
  },
  {
    icon: BarChart3,
    title: 'Daily reports',
    copy: 'See revenue, items sold, and performance by category for the day.',
  },
  {
    icon: Boxes,
    title: 'Stock alerts',
    copy: 'Track inventory value and get warned when products run low.',
  },
]

const steps = [
  {
    number: '01',
    title: 'Add your products',
    copy: 'Enter names, prices, and stock — or restore sample items to try it out.',
  },
  {
    number: '02',
    title: 'Ring up sales',
    copy: 'Search, tap, or scan barcodes at checkout. Accept cash with quick tender buttons.',
  },
  {
    number: '03',
    title: 'Track the day',
    copy: 'Check history and daily reports to see how your shop is performing.',
  },
]

export function LandingPage({ onOpenApp }: LandingPageProps) {
  return (
    <div className="landing">
      <header className="landing-header">
        <div className="landing-container landing-header-inner">
          <button className="landing-logo" type="button">
            <span className="landing-logo-mark" aria-hidden="true">
              <Zap size={18} />
            </span>
            PocketPOS
          </button>
          <nav className="landing-nav" aria-label="Landing">
            <a href="#features">Features</a>
            <a href="#how-it-works">How it works</a>
            <DownloadAppButton />
            <button className="landing-btn landing-btn-primary" type="button" onClick={onOpenApp}>
              Open POS
              <ArrowRight size={17} />
            </button>
          </nav>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-container landing-hero-grid">
            <div className="landing-hero-copy">
              <p className="landing-eyebrow">Point of sale for small shops</p>
              <h1>
                Run your shop
                <br />
                from your pocket.
              </h1>
              <p className="landing-lead">
                PocketPOS is a lightweight cashier and inventory tool built for
                cafés, sari-sari stores, and pop-ups. No bulky hardware — just
                your phone or tablet.
              </p>
              <div className="landing-hero-actions">
                <button
                  className="landing-btn landing-btn-primary landing-btn-lg"
                  type="button"
                  onClick={onOpenApp}
                >
                  Get started free
                  <ArrowRight size={18} />
                </button>
                <DownloadAppButton />
              </div>
            </div>

            <div className="landing-preview" aria-hidden="true">
              <div className="landing-preview-window">
                <div className="landing-preview-toolbar">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="landing-preview-body">
                  <div className="landing-preview-stat">
                    <small>Today&apos;s sales</small>
                    <strong>₱4,280</strong>
                  </div>
                  <div className="landing-preview-grid">
                    <div className="landing-preview-tile">Iced Coffee</div>
                    <div className="landing-preview-tile">Rice Meal</div>
                    <div className="landing-preview-tile">Receipt Roll</div>
                    <div className="landing-preview-tile active">+ Add item</div>
                  </div>
                  <div className="landing-preview-cart">
                    <span>Cart · 3 items</span>
                    <strong>₱282</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-section" id="features">
          <div className="landing-container">
            <p className="landing-eyebrow">Features</p>
            <h2>Everything you need at the counter</h2>
            <p className="landing-section-lead">
              Checkout, catalog, scanning, and reports — designed to stay out of
              your way during a busy shift.
            </p>
            <div className="landing-features">
              {features.map(({ icon: Icon, title, copy }) => (
                <article className="landing-feature" key={title}>
                  <div className="landing-feature-icon" aria-hidden="true">
                    <Icon size={20} />
                  </div>
                  <h3>{title}</h3>
                  <p>{copy}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section landing-section-muted" id="how-it-works">
          <div className="landing-container">
            <p className="landing-eyebrow">How it works</p>
            <h2>Up and running in minutes</h2>
            <ol className="landing-steps">
              {steps.map(({ number, title, copy }) => (
                <li className="landing-step" key={number}>
                  <span className="landing-step-number">{number}</span>
                  <div>
                    <h3>{title}</h3>
                    <p>{copy}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="landing-cta">
          <div className="landing-container landing-cta-inner">
            <div>
              <h2>Ready to ring up your first sale?</h2>
              <p>Open PocketPOS in your browser — no signup required to try it.</p>
            </div>
            <div className="landing-cta-actions">
              <button
                className="landing-btn landing-btn-primary landing-btn-lg"
                type="button"
                onClick={onOpenApp}
              >
                Open POS
                <ArrowRight size={18} />
              </button>
              <DownloadAppButton />
            </div>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container landing-footer-inner">
          <span className="landing-logo">PocketPOS</span>
          <p>Built for small businesses. Works in the browser and installs to your home screen.</p>
        </div>
      </footer>
    </div>
  )
}
