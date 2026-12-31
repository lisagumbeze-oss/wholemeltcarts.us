import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import SEO from '../components/SEO';
import { getWhatsAppUrl } from '../lib/contact';

const SUPPORT_EMAIL = 'sales@wholemeltcarts.us';
const TELEGRAM_HANDLE = '@wholemeltscartsus';
const TELEGRAM_URL = 'https://t.me/wholemeltscartsus';

const PROVIDERS = [
  {
    id: 'moonpay',
    optionLabel: 'Option #1',
    name: 'MoonPay',
    tagline: 'Fast card, Apple Pay & bank-to-crypto checkout in minutes.',
    url: 'https://www.moonpay.com/buy',
    urlLabel: 'Open MoonPay.com',
    bestFor: 'Fastest for first-time buyers',
    steps: [
      'Place your order on wholemeltcarts.us/checkout and select Bitcoin (BTC) to automatically receive 10% OFF your subtotal.',
      'Copy your exact USD order total, your Order ID (WM-...), and the Whole Melt Extracts BTC wallet address shown on checkout.',
      'Visit MoonPay.com, select Bitcoin (BTC), and enter your discounted order total in USD.',
      'Paste our Whole Melt Extracts BTC wallet address as the destination wallet (double-check every character).',
      'Complete quick verification and pay with your debit/credit card, Apple Pay, or bank transfer.',
      'Once MoonPay shows the status as "Completed", take a screenshot and send it to us with your Order ID (WM-...) for immediate dispatch.',
    ],
  },
  {
    id: 'bitcoincom',
    optionLabel: 'Option #2',
    name: 'buy.bitcoin.com',
    tagline: 'Simple direct Bitcoin purchases sent straight to our wallet.',
    url: 'https://buy.bitcoin.com/',
    urlLabel: 'Open buy.bitcoin.com',
    bestFor: 'Direct BTC transfers',
    steps: [
      'Complete checkout on wholemeltcarts.us selecting Bitcoin (BTC) — your 10% crypto discount is applied automatically.',
      'Copy your unique Order ID (WM-...) and our receiving BTC wallet address from the checkout confirmation screen.',
      'Go to buy.bitcoin.com, choose Bitcoin (BTC), and enter your discounted order total in USD.',
      'Enter our Whole Melt Extracts BTC wallet address as the receiving wallet address.',
      'Follow the on-screen payment prompts to confirm your Bitcoin purchase.',
      'When the transaction status shows "Completed", send us a screenshot along with your Order ID via WhatsApp, Telegram, or email.',
    ],
  },
  {
    id: 'coinbase',
    optionLabel: 'Option #3',
    name: 'Coinbase.com',
    tagline: 'Trusted US exchange for instant Bitcoin purchases and wallet transfers.',
    url: 'https://www.coinbase.com/',
    urlLabel: 'Open Coinbase.com',
    bestFor: 'Existing crypto wallet users',
    steps: [
      'Place your order on wholemeltcarts.us/checkout and select Bitcoin (BTC) to lock in your automatic 10% OFF.',
      'Sign in to your Coinbase account (or create one) and purchase Bitcoin (BTC) for your discounted USD order total.',
      'Select "Send & Receive" → "Send" in Coinbase.',
      'Paste the exact Whole Melt Extracts BTC wallet address shown on your checkout confirmation and enter your order amount.',
      'Review the network fee and click "Send Now" to broadcast the Bitcoin transaction.',
      'Take a screenshot once the transfer is marked "Completed" and share it with us via WhatsApp, Telegram, or email.',
    ],
  },
];

function WhatsAppSvg({ size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.95L.06 24l6.3-1.65a11.86 11.86 0 0 0 5.7 1.45h.01c6.55 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42ZM12.07 21.8h-.01a9.9 9.9 0 0 1-5.04-1.38l-.36-.22-3.74.98 1-3.65-.24-.38a9.87 9.87 0 0 1-1.52-5.25c0-5.46 4.44-9.9 9.91-9.9 2.64 0 5.13 1.03 7 2.9a9.84 9.84 0 0 1 2.9 7c0 5.46-4.44 9.9-9.9 9.9Zm5.43-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

export default function HowToPayCryptoPage() {
  const [activeProvider, setActiveProvider] = useState('moonpay');
  const currentGuide = PROVIDERS.find((p) => p.id === activeProvider) || PROVIDERS[0];

  const whatsappScreenshotLink = getWhatsAppUrl(
    "Hi Whole Melt Extracts, I'm ready to send my completed Bitcoin payment screenshot for my order on wholemeltcarts.us."
  );

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: 'How to Buy & Pay with Crypto on Whole Melt Extracts (Save 10%)',
    description:
      'Step-by-step instructions for buying and paying with Bitcoin (BTC) on Whole Melt Extracts using MoonPay, buy.bitcoin.com, or Coinbase to receive an automatic 10% discount.',
    step: currentGuide.steps.map((text, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      text,
    })),
  };

  return (
    <div className="crypto-guide-page">
      <SEO
        title="How to Pay with Crypto (Save 10%) | Whole Melt Extracts"
        description="Step-by-step guide to buying and paying with Bitcoin (BTC) on Whole Melt Extracts using MoonPay, buy.bitcoin.com, or Coinbase. Save 10% automatically at checkout."
        canonical="/how-to-pay-with-crypto"
        schema={schema}
      />

      <div className="container crypto-guide-container">
        {/* Hero Banner */}
        <section className="crypto-guide-hero">
          <div className="crypto-guide-pill">
            <Sparkles size={14} aria-hidden="true" />
            <span>Automatic 10% OFF · No Coupon Code Needed</span>
          </div>

          <h1 className="crypto-guide-hero__title">
            How to Buy &amp; Pay with Crypto (Save 10%)
          </h1>

          <p className="crypto-guide-hero__desc">
            Paying with Cryptocurrency (<strong>Bitcoin / BTC</strong>) on{' '}
            <strong>Whole Melt Extracts</strong> automatically deducts{' '}
            <strong className="crypto-guide-highlight">10% off your order subtotal</strong> in USD
            at checkout. Don&apos;t have Bitcoin yet? Follow one of our 3 easy payment options
            below.
          </p>

          <div className="crypto-guide-hero__actions">
            <Link to="/shop" className="btn btn-primary crypto-guide-btn">
              <span>Shop &amp; Save 10%</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <a
              href={whatsappScreenshotLink}
              target="_blank"
              rel="noopener noreferrer"
              className="crypto-guide-wa-btn"
            >
              <WhatsAppSvg size={16} />
              <span>Need Help? Chat on WhatsApp</span>
            </a>
          </div>
        </section>

        {/* 3 Payment Option Selector Cards */}
        <section className="crypto-guide-section">
          <p className="crypto-guide-eyebrow">Payment Instructions — Choose Your Provider</p>
          <div className="crypto-guide-providers">
            {PROVIDERS.map((provider) => {
              const selected = provider.id === activeProvider;
              return (
                <button
                  key={provider.id}
                  type="button"
                  onClick={() => setActiveProvider(provider.id)}
                  className={`crypto-guide-provider-card${selected ? ' is-selected' : ''}`}
                  aria-pressed={selected}
                >
                  <div>
                    <div className="crypto-guide-provider-card__top">
                      <span className="crypto-guide-provider-card__option">
                        {provider.optionLabel}
                      </span>
                      <span className="crypto-guide-provider-card__badge">{provider.bestFor}</span>
                    </div>
                    <h2 className="crypto-guide-provider-card__name">{provider.name}</h2>
                    <p className="crypto-guide-provider-card__tagline">{provider.tagline}</p>
                  </div>

                  <span className="crypto-guide-provider-card__cta">
                    {selected ? 'Viewing Instructions' : 'View Step-by-Step Guide →'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active Step-by-Step Guide Card */}
        <section className="crypto-guide-steps-card">
          <div className="crypto-guide-steps-card__header">
            <div className="crypto-guide-steps-card__title-wrap">
              <div className="crypto-guide-steps-card__icon">
                <Wallet size={22} aria-hidden="true" />
              </div>
              <div>
                <p className="crypto-guide-steps-card__option">
                  {currentGuide.optionLabel} · Step-by-Step
                </p>
                <h2 className="crypto-guide-steps-card__title">
                  How to Pay with {currentGuide.name}
                </h2>
              </div>
            </div>

            <a
              href={currentGuide.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline btn-sm crypto-guide-external-btn"
            >
              <span>{currentGuide.urlLabel}</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>

          <ol className="crypto-guide-steps-list">
            {currentGuide.steps.map((stepText, idx) => (
              <li key={stepText} className="crypto-guide-step">
                <span className="crypto-guide-step__num">{idx + 1}</span>
                <p className="crypto-guide-step__text">{stepText}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Important Screenshot Notice */}
        <section className="crypto-guide-notice">
          <div className="crypto-guide-notice__layout">
            <div className="crypto-guide-notice__content">
              <div className="crypto-guide-notice__icon">
                <Camera size={24} aria-hidden="true" />
              </div>
              <div>
                <p className="crypto-guide-notice__eyebrow">Important Final Step</p>
                <h2 className="crypto-guide-notice__title">
                  Send Your Screenshot Once &ldquo;Completed&rdquo;
                </h2>
                <p className="crypto-guide-notice__text">
                  After payment is made, please send us a screenshot once the status shows{' '}
                  <strong>&ldquo;Completed&rdquo;</strong> along with your Order ID (
                  <code className="crypto-guide-code">WM-...</code>) via WhatsApp, Telegram (
                  <strong>{TELEGRAM_HANDLE}</strong>), or email (<strong>{SUPPORT_EMAIL}</strong>)
                  for immediate verification and dispatch.
                </p>
              </div>
            </div>

            <div className="crypto-guide-notice__actions">
              <a
                href={whatsappScreenshotLink}
                target="_blank"
                rel="noopener noreferrer"
                className="crypto-guide-wa-btn crypto-guide-wa-btn--sm"
              >
                <WhatsAppSvg size={15} />
                <span>Send via WhatsApp</span>
              </a>
              <a
                href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
                  'Crypto Payment Screenshot — Whole Melt Extracts'
                )}`}
                className="crypto-guide-email-btn"
              >
                <CheckCircle2 size={15} aria-hidden="true" />
                <span>Email Screenshot</span>
              </a>
              <a
                href={TELEGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="crypto-guide-email-btn"
              >
                <MessageSquare size={15} aria-hidden="true" />
                <span>Telegram</span>
              </a>
            </div>
          </div>
        </section>

        {/* Trust strip */}
        <div className="crypto-guide-trust">
          <span className="crypto-guide-trust__item">
            <ShieldCheck size={16} aria-hidden="true" />
            Automatic 10% OFF Crypto Orders
          </span>
          <span className="crypto-guide-trust__item">
            <ShieldCheck size={16} aria-hidden="true" />
            Bitcoin (BTC) Accepted · USD Checkout
          </span>
          <span className="crypto-guide-trust__item">
            <ShieldCheck size={16} aria-hidden="true" />
            24/7 WhatsApp, Telegram &amp; Email Support
          </span>
        </div>
      </div>
    </div>
  );
}
