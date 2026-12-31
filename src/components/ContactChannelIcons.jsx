import {
  CONTACT_CONFIG,
  getEnabledChannels,
  getProductContactHref,
  getCartContactHref,
  getWholesaleContactHref,
  getOrderContactHref,
  getGeneralContactHref,
  trackContactClick,
} from '../lib/contact';

const CHANNEL_META = {
  whatsapp: {
    symbolId: '#icon-whatsapp',
    defaultLabel: 'Chat on WhatsApp',
    productLabel: (name) => `Chat on WhatsApp about ${name}`,
    shortLabel: 'WhatsApp',
    buttonText: 'Chat on WhatsApp',
  },
  telegram: {
    symbolId: '#icon-telegram',
    defaultLabel: 'Message us on Telegram',
    productLabel: (name) => `Message us on Telegram about ${name}`,
    shortLabel: 'Telegram',
    buttonText: 'Message on Telegram',
  },
};

export default function ContactChannelIcons({
  mode = 'general', // 'product' | 'cart' | 'wholesale' | 'order' | 'crypto' | 'general'
  variant = 'icons', // 'card' | 'pdp' | 'icons' | 'buttons'
  location = 'general',
  pageType = '',
  product = null,
  productVariant = null,
  qty = 1,
  cart = [],
  wholesale = null, // { lines, category, invoiceNo }
  orderToken = '',
  page = '/',
  caption = '',
  whatsappLabel = '',
  telegramLabel = '',
  className = '',
}) {
  const channels = getEnabledChannels();
  if (channels.length === 0) return null;

  const iconStyle = CONTACT_CONFIG.iconStyle || 'brand';

  const resolveHref = (channel) => {
    if (mode === 'product' && product) {
      return getProductContactHref(channel, product, {
        variant: productVariant,
        qty,
        loc: location,
      });
    }
    if (mode === 'cart') {
      return getCartContactHref(channel, cart, { loc: location });
    }
    if (mode === 'wholesale') {
      return getWholesaleContactHref(channel, {
        lines: wholesale?.lines || [],
        category: wholesale?.category || '',
        invoiceNo: wholesale?.invoiceNo || '',
        loc: location,
      });
    }
    if (mode === 'order') {
      return getOrderContactHref(channel, orderToken, { loc: location });
    }
    if (mode === 'crypto') {
      return getGeneralContactHref(channel, { ctx: 'crypto', loc: location });
    }
    return getGeneralContactHref(channel, { page, ctx: 'general', loc: location });
  };

  const resolveAriaLabel = (channel) => {
    const meta = CHANNEL_META[channel];
    if (mode === 'product' && product?.name) {
      return meta.productLabel(product.name);
    }
    return meta.defaultLabel;
  };

  const handleClick = (channel) => {
    trackContactClick({
      channel,
      location,
      productId: product?.id || '',
      category: product?.category || wholesale?.category || '',
      pageType: pageType || mode,
    });
  };

  const rootClass = `contact-channels contact-channels--${variant} contact-channels--style-${iconStyle}${className ? ` ${className}` : ''}`;

  return (
    <div className={rootClass}>
      {caption && <span className="contact-channels__caption">{caption}</span>}
      <div className="contact-channels__row">
        {channels.map((channel) => {
          const meta = CHANNEL_META[channel];
          const href = resolveHref(channel);
          const ariaLabel = resolveAriaLabel(channel);
          const btnText =
            channel === 'whatsapp'
              ? whatsappLabel || meta.buttonText
              : telegramLabel || meta.buttonText;

          return (
            <a
              key={channel}
              href={href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              aria-label={ariaLabel}
              title={ariaLabel}
              data-contact-channel={channel}
              data-contact-location={location}
              onClick={() => handleClick(channel)}
              className={`contact-channel-btn contact-channel-btn--${channel} contact-channel-btn--${variant}`}
            >
              <span className="contact-channel-btn__visual" aria-hidden="true">
                <svg className="contact-channel-btn__svg" aria-hidden="true" focusable="false">
                  <use href={meta.symbolId} />
                </svg>
              </span>
              {variant === 'buttons' && (
                <span className="contact-channel-btn__label">{btnText}</span>
              )}
            </a>
          );
        })}
      </div>
    </div>
  );
}
