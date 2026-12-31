import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import SEO from '../components/SEO';
import { getGeneralContactHref, trackContactClick } from '../lib/contact';

const SUPPORT_EMAIL = 'sales@wholemeltcarts.us';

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

export default function HowToPayCryptoPage() {
  const [activeProvider, setActiveProvider] = useState('moonpay');
  const currentGuide = PROVIDERS.find((p) => p.id === activeProvider) || PROVIDERS[0];

  const whatsappScreenshotLink = getGeneralContactHref('whatsapp', { ctx: 'crypto', loc: 'crypto_guide' });
  const telegramScreenshotLink = getGeneralContactHref('telegram', { ctx: 'crypto', loc: 'crypto_guide' });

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
              rel="noopener noreferrer nofollow"
              onClick={() => trackContactClick({ channel: 'whatsapp', location: 'crypto_guide', pageType: 'crypto' })}
              className="crypto-guide-wa-btn"
            >
              <svg width="16" height="16" aria-hidden="true" focusable="false"><use href="#icon-whatsapp" /></svg>
              <span>Need Help? Chat on WhatsApp</span>
            </a>
            <a
              href={telegramScreenshotLink}
              target="_blank"
              rel="noopener noreferrer nofollow"
              onClick={() => trackContactClick({ channel: 'telegram', location: 'crypto_guide', pageType: 'crypto' })}
              className="crypto-guide-tg-btn"
            >
              <svg width="16" height="16" aria-hidden="true" focusable="false"><use href="#icon-telegram" /></svg>
              <span>Message on Telegram</span>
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
                  <code className="crypto-guide-code">WM-...</code>) via WhatsApp, Telegram, or email (<strong>{SUPPORT_EMAIL}</strong>)
                  for immediate verification and dispatch.
                </p>
              </div>
            </div>

            <div className="crypto-guide-notice__actions">
              <a
                href={whatsappScreenshotLink}
                target="_blank"
                rel="noopener noreferrer nofollow"
                onClick={() => trackContactClick({ channel: 'whatsapp', location: 'crypto_guide', pageType: 'crypto' })}
                className="crypto-guide-wa-btn crypto-guide-wa-btn--sm"
              >
                <svg width="15" height="15" aria-hidden="true" focusable="false"><use href="#icon-whatsapp" /></svg>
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
                href={telegramScreenshotLink}
                target="_blank"
                rel="noopener noreferrer nofollow"
                onClick={() => trackContactClick({ channel: 'telegram', location: 'crypto_guide', pageType: 'crypto' })}
                className="crypto-guide-tg-btn crypto-guide-tg-btn--sm"
              >
                <svg width="15" height="15" aria-hidden="true" focusable="false"><use href="#icon-telegram" /></svg>
                <span>Send via Telegram</span>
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
