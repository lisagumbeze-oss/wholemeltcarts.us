import { useState } from 'react';
import { X, Mail, Eye, Send, CheckCircle2 } from 'lucide-react';

const UPDATE_TYPES = [
  { id: 'payment', label: 'Payment Details', desc: 'Instructions, reference, or payment reminder.' },
  { id: 'tracking', label: 'Tracking & Delivery', desc: 'Carrier, tracking number, and delivery estimate.' },
  { id: 'message', label: 'Custom Message', desc: 'Direct update, substitution, or order note.' },
  { id: 'request', label: 'Request Info', desc: 'Ask customer to confirm address or details.' },
];

const DEFAULT_SUBJECTS = {
  payment: (id) => `Payment details for your order #${id}`,
  tracking: (id) => `Your order #${id} has shipped: tracking inside`,
  message: (id) => `An update on your order #${id}`,
  request: (id) => `Action needed: please confirm your details for order #${id}`,
};

export default function SendOrderUpdateModal({ order, onClose, onSent }) {
  const [step, setStep] = useState('compose'); // 'compose' | 'preview' | 'done'
  const [type, setType] = useState('tracking');
  const [subject, setSubject] = useState(() => DEFAULT_SUBJECTS.tracking(order.id));
  const [message, setMessage] = useState('');
  const [carrier, setCarrier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState(order.shipping_details?.tracking_number || '');
  const [updateStatusTo, setUpdateStatusTo] = useState('');
  const [copyToAdmin, setCopyToAdmin] = useState(false);
  const [confirmedDetails, setConfirmedDetails] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const handleTypeSelect = (nextType) => {
    setType(nextType);
    setSubject(DEFAULT_SUBJECTS[nextType](order.id));
    setUpdateStatusTo(nextType === 'tracking' ? 'shipped' : nextType === 'payment' ? '' : '');
    setConfirmedDetails(false);
  };

  const handleSend = async () => {
    setSending(true);
    setError('');
    try {
      const token = (() => {
        try { return localStorage.getItem('wm_admin_token'); } catch { return null; }
      })();
      const resp = await fetch('/api/data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        credentials: 'include',
        body: JSON.stringify({
          action: 'send_order_update',
          payload: {
            orderId: order.id,
            updateId: `upd-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            type,
            subject,
            message,
            carrier,
            trackingNumber,
            newStatus: updateStatusTo || null,
            copyToAdmin,
          },
        }),
      });
      const json = await resp.json();
      if (!resp.ok || json.error) {
        throw new Error(json.error?.message || 'Failed to send update email.');
      }
      setStep('done');
      if (onSent) onSent(json);
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="admin-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="order-upd-title">
      <div className="admin-modal" style={{ maxWidth: '580px' }}>
        <div className="admin-modal__header">
          <h3 id="order-upd-title" className="admin-modal__title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Mail size={18} color="var(--primary)" /> Send Update — Order #{order.id}
          </h3>
          <button type="button" className="admin-modal__close" onClick={onClose} aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="admin-modal__body" style={{ maxHeight: '72vh', overflowY: 'auto' }}>
          {step === 'done' ? (
            <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
              <CheckCircle2 size={48} color="var(--accent)" style={{ margin: '0 auto 0.75rem' }} />
              <h4 style={{ fontSize: '1.2rem', color: 'var(--text-primary)', marginBottom: '0.4rem' }}>Update Sent</h4>
              <p style={{ fontSize: '0.9rem' }}>
                Sent to <strong>{order.email}</strong>{copyToAdmin ? ' (plus a separate [Copy] to admin).' : '.'}
              </p>
            </div>
          ) : step === 'preview' ? (
            <div>
              <div style={{ background: 'var(--bg-surface)', padding: '1rem', borderRadius: '8px', border: '1px solid rgba(24,22,18,0.08)', marginBottom: '1rem', fontSize: '0.88rem' }}>
                <div><strong>To:</strong> {order.customer_name} &lt;{order.email}&gt;</div>
                <div><strong>Subject:</strong> {subject}</div>
                {updateStatusTo && <div><strong>Linked Status Update:</strong> Mark order as <strong>{updateStatusTo.toUpperCase()}</strong> (single email only — no duplicate status email)</div>}
                {copyToAdmin && <div><strong>Admin Copy:</strong> Separate [Copy] email enabled</div>}
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid rgba(24,22,18,0.1)', borderRadius: '8px', padding: '1.25rem', fontSize: '0.92rem', color: 'var(--text-primary)', whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>
                {trackingNumber && (
                  <div style={{ marginBottom: '0.75rem', padding: '0.6rem 0.85rem', background: 'var(--bg-surface)', borderLeft: '3px solid var(--accent)' }}>
                    <strong>{carrier || 'Carrier'}:</strong> {trackingNumber}
                  </div>
                )}
                {message || '(Standard order context summary only)'}
              </div>
              {type === 'payment' && (
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '1rem', fontSize: '0.86rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={confirmedDetails} onChange={(e) => setConfirmedDetails(e.target.checked)} />
                  I have checked that the payment details are correct.
                </label>
              )}
              {error && <div style={{ color: '#b33a3a', fontSize: '0.88rem', marginTop: '0.75rem', fontWeight: 600 }}>{error}</div>}
            </div>
          ) : (
            <div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
                Recipient (locked): <strong style={{ color: 'var(--text-primary)' }}>{order.customer_name} &lt;{order.email}&gt;</strong>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem', marginBottom: '1rem' }}>
                {UPDATE_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleTypeSelect(t.id)}
                    style={{
                      textAlign: 'left',
                      padding: '0.7rem 0.85rem',
                      borderRadius: '8px',
                      border: `1.5px solid ${type === t.id ? 'var(--primary)' : 'rgba(24,22,18,0.1)'}`,
                      background: type === t.id ? 'rgba(154,116,34,0.08)' : '#FFFFFF',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>{t.label}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t.desc}</div>
                  </button>
                ))}
              </div>

              <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                <label className="form-label">Subject</label>
                <input className="form-input" value={subject} onChange={(e) => setSubject(e.target.value)} />
              </div>

              {type === 'tracking' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.85rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Carrier</label>
                    <input className="form-input" value={carrier} onChange={(e) => setCarrier(e.target.value)} placeholder="USPS / UPS / FedEx" />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Tracking Number</label>
                    <input className="form-input" value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} placeholder="Tracking #" />
                  </div>
                </div>
              )}

              <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                <label className="form-label">Message / Note</label>
                <textarea className="form-textarea" style={{ minHeight: '95px' }} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write a helpful update for the customer…" />
              </div>

              <div style={{ display: 'grid', gap: '0.5rem', fontSize: '0.86rem' }}>
                {type === 'tracking' && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={updateStatusTo === 'shipped'} onChange={(e) => setUpdateStatusTo(e.target.checked ? 'shipped' : '')} />
                    Also mark order as <strong>Shipped</strong> (sends one email only)
                  </label>
                )}
                {type === 'payment' && (
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={updateStatusTo === 'paid'} onChange={(e) => setUpdateStatusTo(e.target.checked ? 'paid' : '')} />
                    Also mark order as <strong>Paid</strong> (sends one email only)
                  </label>
                )}
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={copyToAdmin} onChange={(e) => setCopyToAdmin(e.target.checked)} />
                  Send me a separate [Copy] email
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="admin-modal__footer">
          {step === 'done' ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>Done</button>
          ) : step === 'preview' ? (
            <>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setStep('compose')}>Back</button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={sending || (type === 'payment' && !confirmedDetails)}
                onClick={handleSend}
              >
                <Send size={14} /> {sending ? 'Sending…' : 'Confirm & Send'}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>Cancel</button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setStep('preview')}>
                <Eye size={14} /> Preview Email
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
