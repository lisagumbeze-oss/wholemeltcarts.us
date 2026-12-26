import React, { useState, useEffect, useCallback } from 'react';
import { 
  CheckCircle, XCircle, Search, Loader2, Info, 
  Filter, ChevronLeft, ChevronRight, Eye, 
  Truck, Package, CreditCard, User, Mail,
  Calendar, Printer, MoreVertical, X, Check,
  MapPin, Phone, AlertCircle, ExternalLink,
  ChevronRight as ChevronRightIcon,
  ShoppingBag,
  ArrowRight,
  Pencil,
  Trash2
} from 'lucide-react';
import { db } from '../../lib/db';
import { useToast } from '../../context/ToastContext';
import AdminModal from '../../components/admin/AdminModal';
import SendOrderUpdateModal from '../../components/admin/SendOrderUpdateModal';

export default function AdminOrders() {
  const { addToast } = useToast();
  
  // Data States
  const [orders, setOrders] = useState([]);
  const [totalOrders, setTotalOrders] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  
  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  
  // Detail States
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [trackingNumber, setTrackingNumber] = useState('');

  // Modal States
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState(null);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const fetchOrders = useCallback(async () => {
    setIsLoading(true);
    try {
      let query = db.from('orders').select('*', { count: 'exact' });
      
      if (searchQuery) {
        query = query.or(`customer_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%`);
      }
      if (statusFilter !== 'all') {
        query = query.eq('status', statusFilter);
      }
      
      const from = (currentPage - 1) * pageSize;
      const to = from + pageSize - 1;
      
      const { data, count, error } = await query.range(from, to).order('created_at', { ascending: false });
      
      if (error) throw error;
      setOrders(data || []);
      setTotalOrders(count || 0);
    } catch (err) {
      addToast('Error', 'Failed to fetch orders', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [searchQuery, statusFilter, currentPage, pageSize, addToast]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const updateOrderStatus = async (id, newStatus, extraData = {}) => {
    setIsUpdating(true);
    try {
      const { error } = await db
        .from('orders')
        .update({ status: newStatus, ...extraData })
        .eq('id', id);

      if (error) throw error;

      addToast('Status Updated', `Order #${id} is now ${newStatus.toUpperCase()}`, 'success');
      fetchOrders();
      if (selectedOrder?.id === id) {
        setSelectedOrder({ ...selectedOrder, status: newStatus, ...extraData });
      }
    } catch (err) {
      addToast('Error', 'Failed to update status', 'error');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleTrackingSubmit = () => {
    if (!trackingNumber) {
      addToast('Validation', 'Please enter a tracking number', 'error');
      return;
    }
    updateOrderStatus(selectedOrder.id, 'shipped', { tracking_number: trackingNumber });
    setTrackingNumber('');
  };

  const handleOpenEdit = (order) => {
    const sd = order.shipping_details || {};
    setEditingOrder({
      id: order.id,
      customer_name: order.customer_name || '',
      email: order.email || '',
      total: Number(order.total || 0),
      payment_method: order.payment_method || '',
      status: order.status || 'pending',
      address: sd.address || sd.street || '',
      city: sd.city || '',
      state: sd.state || '',
      zip: sd.zip || sd.postalCode || '',
      country: sd.country || 'United States',
      phone: sd.phone || '',
      tracking_number: sd.tracking_number || '',
      _rawShipping: sd,
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingOrder) return;
    setIsSavingEdit(true);
    try {
      const updatedShipping = {
        ...(editingOrder._rawShipping || {}),
        address: editingOrder.address,
        city: editingOrder.city,
        state: editingOrder.state,
        zip: editingOrder.zip,
        country: editingOrder.country,
        phone: editingOrder.phone,
        tracking_number: editingOrder.tracking_number,
      };
      const updates = {
        customer_name: editingOrder.customer_name,
        email: editingOrder.email,
        total: Number(editingOrder.total || 0),
        payment_method: editingOrder.payment_method,
        status: editingOrder.status,
        shipping_details: updatedShipping,
      };
      const { error } = await db.from('orders').update(updates).eq('id', editingOrder.id);
      if (error) throw error;
      addToast('Order Updated', `Order #${editingOrder.id} saved.`, 'success');
      if (selectedOrder?.id === editingOrder.id) {
        setSelectedOrder({ ...selectedOrder, ...updates });
      }
      setEditingOrder(null);
      fetchOrders();
    } catch (err) {
      addToast('Error', err.message || 'Failed to update order', 'error');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const confirmDelete = (order) => {
    setOrderToDelete(order);
    setIsDeleteModalOpen(true);
  };

  const handleDelete = async () => {
    try {
      const { error } = await db.from('orders').delete().eq('id', orderToDelete.id);
      if (error) throw error;
      
      addToast('Deleted', 'Order removed from database', 'info');
      fetchOrders();
      if (selectedOrder?.id === orderToDelete.id) setSelectedOrder(null);
    } catch (err) {
      addToast('Error', 'Failed to delete order', 'error');
    } finally {
      setIsDeleteModalOpen(false);
    }
  };

  const StatusStepper = ({ currentStatus }) => {
    const steps = ['pending', 'processing', 'shipped', 'delivered'];
    const currentIndex = steps.indexOf(currentStatus);
    
    return (
      <div className="status-stepper" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1rem 0', position: 'relative' }}>
         <div style={{ position: 'absolute', top: '50%', left: '5%', right: '5%', height: '2px', background: 'rgba(255,255,255,0.05)', zIndex: 0 }} />
         <div style={{ position: 'absolute', top: '50%', left: '5%', width: `${(currentIndex / (steps.length - 1)) * 90}%`, height: '2px', background: 'var(--primary)', zIndex: 1, transition: 'width 0.3s ease' }} />
         
         {steps.map((step, i) => {
           const isActive = i <= currentIndex;
           const isCurrent = i === currentIndex;
           return (
             <div key={step} style={{ zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ 
                  width: '24px', height: '24px', borderRadius: '50%', 
                  background: isActive ? 'var(--primary)' : '#1a1a1a',
                  border: `2px solid ${isActive ? 'var(--primary)' : 'var(--glass-border)'}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: isActive ? '#000' : 'var(--text-muted)',
                  transition: 'all 0.3s ease',
                  boxShadow: isCurrent ? '0 0 15px var(--primary-glow)' : 'none'
                }}>
                   {isActive ? <Check size={14} strokeWidth={3} /> : <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: 'currentColor' }} />}
                </div>
                <span style={{ fontSize: '0.65rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: isActive ? '#fff' : 'var(--text-muted)', fontWeight: isActive ? 700 : 400 }}>{step}</span>
             </div>
           );
         })}
      </div>
    );
  };

  return (
    <div className="admin-orders-container">
      {/* ═══ Header ═══ */}
      <div className="admin-header" style={{ marginBottom: '1.5rem' }}>
        <div>
          <div style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Operations</div>
          <h1 className="admin-title" style={{ fontSize: '1.5rem', marginTop: '0.25rem' }}>Order Management</h1>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button className="btn btn-outline" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <Printer size={18} /> Print Manifest
          </button>
        </div>
      </div>

      {/* ═══ Stats Summary ═══ */}
      <div className="admin-stats-grid" style={{ marginBottom: '1.5rem', gridTemplateColumns: 'repeat(4, 1fr)' }}>
        {[
          { label: 'Unfulfilled', value: orders.filter(o => o.status !== 'delivered' && o.status !== 'cancelled').length, icon: <Package />, color: '#ffcc00' },
          { label: 'In Transit', value: orders.filter(o => o.status === 'shipped').length, icon: <Truck />, color: 'var(--primary)' },
          { label: 'Awaiting Verification', value: orders.filter(o => o.status === 'pending').length, icon: <AlertCircle />, color: '#ff4d4f' },
          { label: 'Completed Today', value: '12', icon: <CheckCircle />, color: '#00E676' },
        ].map((stat, i) => (
          <div key={i} className="admin-card stats-card" style={{ padding: '1rem 1.25rem' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '0.25rem' }}>{stat.label}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
               <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#fff' }}>{stat.value}</div>
               <div style={{ color: stat.color, opacity: 0.8 }}>{stat.icon}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ═══ Filter Bar ═══ */}
      <div className="admin-card" style={{ marginBottom: '1.5rem', padding: '1rem' }}>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <div className="search-box" style={{ flex: 1, position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input 
              type="text" 
              placeholder="Search by customer name, order ID, or email..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="admin-input" 
              style={{ width: '100%', paddingLeft: '3rem' }}
            />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="admin-input" style={{ width: '180px' }}>
            <option value="all">All Statuses</option>
            <option value="pending">Verification Required</option>
            <option value="verified">Awaiting Processing</option>
            <option value="processing">In Production</option>
            <option value="shipped">Dispatched</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* ═══ Orders Table ═══ */}
      <div className="admin-card">
        {isLoading ? (
          <div style={{ padding: '4rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
            <Loader2 className="spin" size={32} style={{ color: 'var(--primary)' }} />
            <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Syncing order queue...</div>
          </div>
        ) : (
          <>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(order => (
                  <tr key={order.id} className="admin-table-row" onClick={() => setSelectedOrder(order)} style={{ cursor: 'pointer' }}>
                    <td>
                       <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>#{order.id.toString().slice(-6)}</div>
                       <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{new Date(order.created_at).toLocaleDateString()}</div>
                    </td>
                    <td>
                       <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{order.customer_name}</div>
                       <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{order.email}</div>
                    </td>
                    <td>
                       <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                         {Array.isArray(order.items) ? order.items.length : 0} {Array.isArray(order.items) && order.items.length === 1 ? 'item' : 'items'}
                       </div>
                    </td>
                    <td style={{ fontWeight: 700, color: 'var(--text-primary)' }}>${Number(order.total).toFixed(2)}</td>
                    <td>
                       <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          <CreditCard size={14} color="var(--primary)" />
                          {order.payment_method}
                       </div>
                    </td>
                    <td>
                       <span className={`status-badge ${order.status}`}>{order.status}</span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                       <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                         <button
                           type="button"
                           className="admin-topbar__icon"
                           style={{ borderRadius: '8px' }}
                           title="View Order"
                           aria-label="View order"
                           onClick={(e) => { e.stopPropagation(); setSelectedOrder(order); }}
                         >
                           <Eye size={16} />
                         </button>
                         <button
                           type="button"
                           className="admin-topbar__icon"
                           style={{ borderRadius: '8px', color: 'var(--primary)' }}
                           title="Edit Order"
                           aria-label="Edit order"
                           onClick={(e) => { e.stopPropagation(); handleOpenEdit(order); }}
                         >
                           <Pencil size={15} />
                         </button>
                         <button
                           type="button"
                           className="admin-topbar__icon"
                           style={{ borderRadius: '8px', color: '#b33a3a' }}
                           title="Delete Order"
                           aria-label="Delete order"
                           onClick={(e) => { e.stopPropagation(); confirmDelete(order); }}
                         >
                           <Trash2 size={15} />
                         </button>
                       </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            
            <div style={{ padding: '1.25rem', borderTop: '1px solid rgba(255,255,255,0.03)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
               <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                  Showing {orders.length} of {totalOrders} orders
               </div>
               <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button disabled={currentPage === 1} onClick={() => setCurrentPage(prev => prev - 1)} className="btn btn-outline btn-sm">Previous</button>
                  <button disabled={currentPage * pageSize >= totalOrders} onClick={() => setCurrentPage(prev => prev + 1)} className="btn btn-outline btn-sm">Next</button>
               </div>
            </div>
          </>
        )}
      </div>

      {/* ═══ Order Detail Drawer ═══ */}
      {selectedOrder && (
        <>
          <div className="drawer-overlay" onClick={() => setSelectedOrder(null)} />
          <div className="admin-drawer" style={{ width: '550px' }}>
            <div className="admin-drawer__header">
              <div>
                <h2 className="admin-drawer__title">Order #{selectedOrder.id.toString().slice(-6)}</h2>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Placed on {new Date(selectedOrder.created_at).toLocaleString()}</span>
              </div>
              <button className="admin-drawer__close" onClick={() => setSelectedOrder(null)}><X size={24} /></button>
            </div>

            <div className="admin-drawer__content">
               {/* Timeline Stepper */}
               <div className="admin-card" style={{ background: 'rgba(255,255,255,0.02)', padding: '1rem', marginBottom: '1.5rem' }}>
                  <StatusStepper currentStatus={selectedOrder.status} />
               </div>

               {/* Workflow Controls */}
               <div style={{ marginBottom: '2rem' }}>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '1rem' }}>Fulfillment Workflow</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                     {selectedOrder.status === 'pending' && (
                        <button onClick={() => updateOrderStatus(selectedOrder.id, 'verified')} className="btn btn-primary" style={{ width: '100%' }}>Verify Payment</button>
                     )}
                     {selectedOrder.status === 'verified' && (
                        <button onClick={() => updateOrderStatus(selectedOrder.id, 'processing')} className="btn btn-primary" style={{ width: '100%' }}>Start Processing</button>
                     )}
                     {selectedOrder.status === 'processing' && (
                        <div style={{ gridColumn: 'span 2', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                           <div className="search-box" style={{ position: 'relative' }}>
                              <Truck size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                              <input 
                                 type="text" 
                                 placeholder="Enter Tracking Number (e.g. USPS, FedEx)..." 
                                 value={trackingNumber}
                                 onChange={(e) => setTrackingNumber(e.target.value)}
                                 className="admin-input" 
                                 style={{ width: '100%', paddingLeft: '3rem' }}
                              />
                           </div>
                           <button onClick={handleTrackingSubmit} className="btn btn-primary" style={{ width: '100%' }}>Mark as Shipped</button>
                        </div>
                     )}
                     {selectedOrder.status === 'shipped' && (
                        <button onClick={() => updateOrderStatus(selectedOrder.id, 'delivered')} className="btn btn-primary" style={{ width: '100%', gridColumn: 'span 2' }}>Confirm Delivery</button>
                     )}
                     {selectedOrder.status !== 'cancelled' && selectedOrder.status !== 'delivered' && (
                        <button onClick={() => updateOrderStatus(selectedOrder.id, 'cancelled')} className="btn btn-outline" style={{ color: '#ff4d4f', borderColor: 'rgba(255,77,79,0.2)' }}>Cancel Order</button>
                     )}
                  </div>
               </div>

               <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2rem' }}>
                  {/* Customer Card */}
                  <div>
                     <h3 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem', textTransform: 'uppercase' }}>Customer Details</h3>
                     <div className="admin-card" style={{ padding: '1rem' }}>
                        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.75rem' }}>
                           <User size={16} color="var(--primary)" />
                           <span style={{ color: 'var(--text-primary)', fontWeight: 600, fontSize: '0.9rem' }}>{selectedOrder.customer_name}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '0.75rem' }}>
                           <Mail size={16} color="var(--primary)" />
                           <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>{selectedOrder.email}</span>
                        </div>
                        <div style={{ display: 'flex', gap: '0.75rem' }}>
                           <CreditCard size={16} color="var(--primary)" />
                           <span style={{ color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                             {selectedOrder.payment_method}
                             {selectedOrder.shipping_details?.cryptoDiscountApplied ? ' (10% Crypto Discount)' : ''}
                           </span>
                        </div>
                     </div>
                  </div>

                  {/* Shipping Address (REAL data from Neon) */}
                  <div>
                     <h3 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '0.75rem', textTransform: 'uppercase' }}>Shipping To</h3>
                     <div className="admin-card" style={{ padding: '1rem', fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                        <MapPin size={16} color="var(--primary)" style={{ marginBottom: '0.5rem' }} />
                        <div>{selectedOrder.shipping_details?.address || selectedOrder.shipping_details?.street || 'No street address'}</div>
                        <div>
                          {[selectedOrder.shipping_details?.city, selectedOrder.shipping_details?.state, selectedOrder.shipping_details?.zip || selectedOrder.shipping_details?.postalCode].filter(Boolean).join(', ') || '—'}
                        </div>
                        <div>{selectedOrder.shipping_details?.country || 'United States'}</div>
                        {selectedOrder.shipping_details?.phone && (
                          <div style={{ marginTop: '0.45rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <Phone size={12} /> {selectedOrder.shipping_details.phone}
                          </div>
                        )}
                     </div>
                  </div>
               </div>

               {/* Item Breakdown (REAL items from Neon) */}
               <div style={{ marginBottom: '2rem' }}>
                  <h3 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '1rem', textTransform: 'uppercase' }}>
                    Order Items ({Array.isArray(selectedOrder.items) ? selectedOrder.items.length : 0})
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                     {(Array.isArray(selectedOrder.items) && selectedOrder.items.length > 0) ? (
                       selectedOrder.items.map((item, idx) => {
                         const qty = Number(item.qty || item.quantity || 1);
                         const price = Number(item.price || 0);
                         return (
                           <div key={item.id || idx} className="admin-card" style={{ display: 'flex', gap: '1rem', alignItems: 'center', padding: '0.75rem' }}>
                             <div style={{ width: '50px', height: '50px', borderRadius: '6px', overflow: 'hidden', background: 'var(--bg-surface)', border: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                               {item.images?.[0] || item.image ? (
                                 <img src={item.images?.[0] || item.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                               ) : (
                                 <ShoppingBag size={20} color="var(--primary)" opacity={0.5} />
                               )}
                             </div>
                             <div style={{ flex: 1 }}>
                               <div style={{ color: 'var(--text-primary)', fontSize: '0.9rem', fontWeight: 600 }}>{item.name || 'Product'}</div>
                               <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Quantity: {qty} &middot; Unit: ${price.toFixed(2)}</div>
                             </div>
                             <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>${(price * qty).toFixed(2)}</div>
                           </div>
                         );
                       })
                     ) : (
                       <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>No items recorded for this order.</div>
                     )}
                  </div>
               </div>

               {/* Totals */}
               <div className="admin-card" style={{ padding: '1.25rem', background: 'var(--bg-surface)', border: '1px solid var(--primary)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.9rem' }}>
                     <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>Items Subtotal</span>
                     <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>
                       ${(Array.isArray(selectedOrder.items) ? selectedOrder.items.reduce((s, it) => s + Number(it.price || 0) * Number(it.qty || it.quantity || 1), 0) : Number(selectedOrder.total || 0)).toFixed(2)}
                     </span>
                  </div>
                  {selectedOrder.shipping_details?.cryptoDiscountApplied && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', fontSize: '0.9rem', color: 'var(--accent)', fontWeight: 700 }}>
                      <span>Crypto Discount (10%)</span>
                      <span>Applied</span>
                    </div>
                  )}
                  <div style={{ borderTop: '1px solid rgba(0,0,0,0.1)', paddingTop: '0.75rem', display: 'flex', justifyContent: 'space-between' }}>
                     <span style={{ color: '#000', fontSize: '1.1rem', fontWeight: 800 }}>Order Total</span>
                     <span style={{ color: '#000', fontSize: '1.1rem', fontWeight: 800 }}>${Number(selectedOrder.total).toFixed(2)}</span>
                  </div>
               </div>

               {/* Tracking Card (if shipped) */}
               {selectedOrder.tracking_number && (
                  <div className="admin-card" style={{ marginTop: '1.5rem', background: 'rgba(0, 230, 118, 0.05)', border: '1px solid #00E676', padding: '1rem' }}>
                     <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', color: '#00E676' }}>
                           <Truck size={20} />
                           <div>
                              <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>Tracking Number</div>
                              <div style={{ fontSize: '1rem', fontWeight: 700 }}>{selectedOrder.tracking_number}</div>
                           </div>
                        </div>
                        <button className="btn btn-sm btn-outline" style={{ color: '#00E676', borderColor: 'rgba(0,230,118,0.2)' }}>Track Package</button>
                     </div>
                  </div>
               )}
            </div>

            <div className="admin-drawer__footer" style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
               <button type="button" className="btn btn-outline btn-sm" onClick={() => handleOpenEdit(selectedOrder)}>
                 <Pencil size={15} /> Edit
               </button>
               <button type="button" className="btn btn-outline btn-sm" style={{ color: '#b33a3a', borderColor: 'rgba(179,58,58,0.35)' }} onClick={() => confirmDelete(selectedOrder)}>
                 <Trash2 size={15} /> Delete
               </button>
               <button type="button" className="btn btn-outline btn-sm" style={{ flex: 1 }} onClick={() => setIsUpdateModalOpen(true)}>
                 <Mail size={15} /> Send Update
               </button>
               <button type="button" className="btn btn-primary btn-sm" onClick={() => setSelectedOrder(null)}>Done</button>
            </div>
          </div>
        </>
      )}

      {/* Modals */}
      <AdminModal 
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDelete}
        title="Delete Order"
        message={`Are you sure you want to delete order #${orderToDelete?.id}? This action will permanently remove it from the database.`}
        confirmText="Permanently Delete"
        type="danger"
      />

      {editingOrder && (
        <div className="admin-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="edit-order-title">
          <div className="admin-modal" style={{ maxWidth: '560px' }}>
            <div className="admin-modal__header">
              <h3 id="edit-order-title" className="admin-modal__title">Edit Order #{editingOrder.id}</h3>
              <button type="button" className="admin-modal__close" onClick={() => setEditingOrder(null)} aria-label="Close">
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit}>
              <div className="admin-modal__body" style={{ maxHeight: '68vh', overflowY: 'auto' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem', marginBottom: '0.85rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Customer Name</label>
                    <input className="form-input" value={editingOrder.customer_name} onChange={(e) => setEditingOrder({ ...editingOrder, customer_name: e.target.value })} required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Customer Email</label>
                    <input type="email" className="form-input" value={editingOrder.email} onChange={(e) => setEditingOrder({ ...editingOrder, email: e.target.value })} required />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.85rem', marginBottom: '0.85rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Status</label>
                    <select className="form-select" value={editingOrder.status} onChange={(e) => setEditingOrder({ ...editingOrder, status: e.target.value })}>
                      <option value="pending">pending</option>
                      <option value="verified">verified</option>
                      <option value="paid">paid</option>
                      <option value="processing">processing</option>
                      <option value="shipped">shipped</option>
                      <option value="delivered">delivered</option>
                      <option value="cancelled">cancelled</option>
                      <option value="refunded">refunded</option>
                    </select>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Total ($)</label>
                    <input type="number" step="0.01" className="form-input" value={editingOrder.total} onChange={(e) => setEditingOrder({ ...editingOrder, total: e.target.value })} required />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Payment</label>
                    <input className="form-input" value={editingOrder.payment_method} onChange={(e) => setEditingOrder({ ...editingOrder, payment_method: e.target.value })} />
                  </div>
                </div>
                <div className="form-group" style={{ marginBottom: '0.85rem' }}>
                  <label className="form-label">Street Address</label>
                  <input className="form-input" value={editingOrder.address} onChange={(e) => setEditingOrder({ ...editingOrder, address: e.target.value })} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.85rem', marginBottom: '0.85rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">City</label>
                    <input className="form-input" value={editingOrder.city} onChange={(e) => setEditingOrder({ ...editingOrder, city: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">State</label>
                    <input className="form-input" value={editingOrder.state} onChange={(e) => setEditingOrder({ ...editingOrder, state: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">ZIP</label>
                    <input className="form-input" value={editingOrder.zip} onChange={(e) => setEditingOrder({ ...editingOrder, zip: e.target.value })} />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Phone</label>
                    <input className="form-input" value={editingOrder.phone} onChange={(e) => setEditingOrder({ ...editingOrder, phone: e.target.value })} />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Tracking Number</label>
                    <input className="form-input" value={editingOrder.tracking_number} onChange={(e) => setEditingOrder({ ...editingOrder, tracking_number: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="admin-modal__footer">
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditingOrder(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={isSavingEdit}>
                  {isSavingEdit ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isUpdateModalOpen && selectedOrder && (
        <SendOrderUpdateModal
          order={selectedOrder}
          onClose={() => setIsUpdateModalOpen(false)}
          onSent={() => {
            addToast('Email Sent', `Order update sent to ${selectedOrder.email}`, 'success');
            fetchOrders();
          }}
        />
      )}
    </div>
  );
}
