const WHATSAPP_NUMBER = '19128389469';

export function getWhatsAppUrl(message = '') {
  const base = `https://wa.me/${WHATSAPP_NUMBER}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export const WHATSAPP_URL = getWhatsAppUrl('Hi Whole Melt Extracts, I have a question.');
