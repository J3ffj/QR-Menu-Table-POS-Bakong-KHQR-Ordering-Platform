import React from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../../context/LanguageContext';
import { getProductName, getPackagingName } from '../../i18n/translations';
import { Printer, X } from 'lucide-react';
import { formatPrice } from '../../utils/currency';

export default function ReceiptModal({ isOpen, onClose, order, items, shopSettings }) {
  const { language, t } = useLanguage();
  if (!isOpen || !order) return null;

  const handlePrint = () => {
    window.print();
  };

  const isKhr = (order.currency || 'KHR').toUpperCase() === 'KHR';
  const formatAmount = (val) => formatPrice(val, order.currency || 'KHR');
  const currencySymbol = isKhr ? '៛' : '$';
  const orderItems = items && items.length > 0 ? items : (order.items || []);

  const modalContent = (
    <div className="modal-backdrop receipt-modal-backdrop">
      <div className="modal-card receipt-modal-card" style={{ maxWidth: 440, padding: '24px 20px' }}>
        <button
          onClick={onClose}
          className="no-print"
          style={{ position: 'absolute', top: 16, right: 16, background: 'none', border: 'none', cursor: 'pointer' }}
          aria-label="Close modal"
        >
          <X size={20} color="var(--text-muted)" />
        </button>

        {/* Printable Thermal Receipt Paper */}
        <div
          id="printable-receipt"
          style={{
            background: '#ffffff',
            color: '#000000',
            fontFamily: "'Courier New', Courier, 'Khmer OS Battambang', monospace",
            padding: '16px 14px',
            borderRadius: 6,
            border: '1px solid #e2e8f0',
            boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
            boxSizing: 'border-box',
            width: '100%',
            maxWidth: 380,
            margin: '0 auto',
          }}
        >
          {/* Shop Header */}
          <div style={{ textAlign: 'center', marginBottom: 12 }}>
            <h2
              style={{
                fontSize: 17,
                fontWeight: 900,
                letterSpacing: 0.5,
                margin: '0 0 4px',
                color: '#000000',
              }}
            >
              {shopSettings?.shop_name || 'ហាងបងប្អូនល្អ168 好兄弟168'}
            </h2>
            <div style={{ fontSize: 11, color: '#333333', lineHeight: '1.4' }}>
              {shopSettings?.address || 'Phnom Penh, Cambodia'}
            </div>
            <div style={{ fontSize: 11, color: '#333333' }}>
              Tel: {shopSettings?.phone || '097 68 97 953'}
              {shopSettings?.telegram && ` | TG: ${shopSettings.telegram}`}
              {shopSettings?.telegram2 && ` / ${shopSettings.telegram2}`}
            </div>

            {/* Official Receipt Badge */}
            <div
              style={{
                borderTop: '2px solid #000000',
                borderBottom: '1px solid #000000',
                padding: '4px 0',
                marginTop: 10,
                marginBottom: 6,
                fontWeight: 900,
                fontSize: 13,
                letterSpacing: 1.1,
              }}
            >
              {language === 'km'
                ? 'វិក្កយបត្រផ្លូវការ (OFFICIAL RECEIPT)'
                : language === 'zh'
                ? '结账小票收据 (OFFICIAL RECEIPT)'
                : 'OFFICIAL RECEIPT'}
            </div>
          </div>

          {/* Ticket Metadata */}
          <div style={{ fontSize: 11, lineHeight: '1.6', marginBottom: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 700 }}>
                {language === 'km' ? 'លេខកុម្ម៉ង់:' : language === 'zh' ? '订单编号:' : 'Order #:'}
              </span>
              <span style={{ fontWeight: 800 }}>{order.order_number}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 700 }}>
                {language === 'km' ? 'លេខតុ (Table):' : language === 'zh' ? '桌号 (Table):' : 'Table:'}
              </span>
              <span style={{ fontWeight: 800 }}>
                #{order.table_number}{' '}
                {(order.is_online_order == 1 || order.delivery_address || String(order.table_number).toUpperCase() === 'O') ? '(Online)' : ''}
              </span>
            </div>
            {(order.is_online_order == 1 || order.delivery_address || String(order.table_number).toUpperCase() === 'O') && (
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#b45309' }}>
                <span style={{ fontWeight: 700 }}>
                  {language === 'km' ? 'ប្រភេទ:' : language === 'zh' ? '类型:' : 'Type:'}
                </span>
                <span style={{ fontWeight: 800 }}>🛵 ONLINE ORDER</span>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 700 }}>
                {language === 'km' ? 'កាលបរិច្ឆេទ:' : language === 'zh' ? '日期:' : 'Date:'}
              </span>
              <span>{new Date(order.created_at || Date.now()).toLocaleString()}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 700 }}>
                {language === 'km' ? 'អតិថិជន:' : language === 'zh' ? '顾客:' : 'Cust:'}
              </span>
              <span style={{ fontWeight: 600 }}>
                {order.customer_name}{' '}
                {order.customer_phone && order.customer_phone !== 'N/A' ? `(${order.customer_phone})` : ''}
              </span>
            </div>
            {order.delivery_address && (
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
                <span style={{ fontWeight: 700 }}>
                  {language === 'km' ? 'ទីតាំងដឹក:' : language === 'zh' ? '送餐地址:' : 'Address:'}
                </span>
                <span style={{ fontWeight: 600, maxWidth: 220, textAlign: 'right' }}>{order.delivery_address}</span>
              </div>
            )}
          </div>

          {/* Dashed Separator */}
          <div style={{ borderTop: '1px dashed #000000', margin: '8px 0' }} />

          {/* Items Header */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 11,
              fontWeight: 900,
              padding: '3px 0',
              borderBottom: '1px dashed #000000',
            }}
          >
            <span style={{ flex: 1 }}>
              {language === 'km' ? 'មុខម្ហូប (ITEM)' : language === 'zh' ? '品名 (ITEM)' : 'ITEM'}
            </span>
            <span style={{ width: 40, textAlign: 'center' }}>
              {language === 'km' ? 'ចំនួន' : language === 'zh' ? '数量' : 'QTY'}
            </span>
            <span style={{ width: 55, textAlign: 'right' }}>
              {language === 'km' ? 'តម្លៃ' : language === 'zh' ? '单价' : 'PRICE'}
            </span>
            <span style={{ width: 55, textAlign: 'right' }}>
              {language === 'km' ? 'សរុប' : language === 'zh' ? '小计' : 'TOTAL'}
            </span>
          </div>

          {/* Line Items List */}
          <div style={{ padding: '4px 0', fontSize: 11 }}>
            {orderItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '10px 0', color: '#666666' }}>
                {language === 'km' ? 'គ្មានមុខម្ហូប' : 'No items recorded'}
              </div>
            ) : (
              orderItems.map((item, idx) => {
                const primaryName = getProductName(item, language) || item.product_name || item.name || 'Item';
                const secondaryName = (language === 'km' || language === 'zh')
                  ? (item.name || item.product_name)
                  : (item.name_km || '');
                const rawPkg = item.packaging_name || item.packagingName;
                const pkg = rawPkg ? getPackagingName(rawPkg, language) : null;
                const qty = parseInt(item.quantity, 10) || 1;
                const unitPrice = parseFloat(item.unit_price || item.price || 0);
                const subtotal = parseFloat(item.subtotal || qty * unitPrice);

                return (
                  <div
                    key={idx}
                    style={{
                      padding: '4px 0',
                      borderBottom: '1px dotted #e2e8f0',
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div style={{ flex: 1, paddingRight: 4 }}>
                      <div style={{ fontWeight: 700, wordBreak: 'break-word', fontSize: 12 }}>
                        {primaryName}
                      </div>
                      {secondaryName && secondaryName !== primaryName && (
                        <div style={{ fontSize: 10, color: '#555555' }}>
                          {secondaryName}
                        </div>
                      )}
                      {pkg && (
                        <div style={{ fontSize: 10, color: '#444444', fontStyle: 'italic' }}>
                          ({pkg})
                        </div>
                      )}
                    </div>
                    <div style={{ width: 40, textAlign: 'center', fontWeight: 600 }}>x{qty}</div>
                    <div style={{ width: 65, textAlign: 'right' }}>{formatAmount(unitPrice)}</div>
                    <div style={{ width: 65, textAlign: 'right', fontWeight: 800 }}>
                      {formatAmount(subtotal)}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Dashed Separator */}
          <div style={{ borderTop: '1px dashed #000000', margin: '8px 0' }} />

          {/* Totals Section */}
          <div style={{ fontSize: 12, lineHeight: '1.7' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>
                {language === 'km' ? 'សរុបរង (Subtotal):' : language === 'zh' ? '商品小计 (Subtotal):' : 'Subtotal:'}
              </span>
              <span style={{ fontWeight: 600 }}>
                {formatAmount(order.subtotal || order.total_amount || 0)}
              </span>
            </div>

            {/* Total Highlight */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 14,
                fontWeight: 900,
                borderTop: '2px solid #000000',
                borderBottom: '2px solid #000000',
                padding: '4px 0',
                margin: '6px 0',
              }}
            >
              <span>
                {language === 'km'
                  ? 'ទឹកប្រាក់ត្រូវបង់ (TOTAL DUE):'
                  : language === 'zh'
                  ? '应付总额 (TOTAL DUE):'
                  : 'TOTAL DUE:'}
              </span>
              <span>
                {formatAmount(order.total_amount || 0)}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
              <span>
                {language === 'km' ? 'វិធីទូទាត់:' : language === 'zh' ? '支付方式:' : 'Payment Method:'}
              </span>
              <span style={{ textTransform: 'uppercase', fontWeight: 700 }}>
                {order.payment_method === 'cash'
                  ? (language === 'km' ? 'សាច់ប្រាក់សុទ្ធ (CASH)' : language === 'zh' ? '现金 (CASH)' : 'CASH')
                  : (order.payment_method === 'bakong_khqr'
                      ? (language === 'km' ? 'បាគង KHQR' : 'BAKONG KHQR')
                      : order.payment_method)}
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
              <span>
                {language === 'km' ? 'ស្ថានភាពទូទាត់:' : language === 'zh' ? '支付状态:' : 'Payment Status:'}
              </span>
              <span
                style={{
                  fontWeight: 900,
                  textTransform: 'uppercase',
                  color: order.payment_status === 'paid' ? '#047857' : order.payment_status === 'cancelled' ? '#dc2626' : '#b45309',
                }}
              >
                {order.payment_status === 'paid'
                  ? (language === 'km' ? 'បានទូទាត់ (PAID)' : language === 'zh' ? '已付款 (PAID)' : 'PAID')
                  : order.payment_status === 'cancelled'
                  ? (language === 'km' ? 'បានបោះបង់ (CANCELLED)' : language === 'zh' ? '已取消 (CANCELLED)' : 'CANCELLED')
                  : (language === 'km' ? 'មិនទាន់ទូទាត់ (UNPAID)' : language === 'zh' ? '未付款 (UNPAID)' : 'UNPAID')}
              </span>
            </div>
          </div>

          {/* Footer Separator */}
          <div style={{ borderTop: '2px solid #000000', margin: '12px 0 8px' }} />

          {/* Footer Message */}
          <div style={{ textAlign: 'center', fontSize: 11, color: '#333333', lineHeight: '1.4' }}>
            <div style={{ fontWeight: 700 }}>
              {language === 'km'
                ? 'សូមអរគុណសម្រាប់ការអញ្ជើញមកកាន់ហាងយើងខ្ញុំ!'
                : language === 'zh'
                ? '感谢您的光临！'
                : 'Thank you for dining with us!'}
            </div>
            <div>
              {language === 'km'
                ? 'សូមអញ្ជើញមកពិសាម្តងទៀត។'
                : language === 'zh'
                ? '欢迎再次光临。'
                : 'Please come again.'}
            </div>
          </div>

          <div style={{ borderTop: '1px solid #000000', marginTop: 8 }} />
        </div>

        {/* Buttons (Hidden when printing) */}
        <div className="no-print" style={{ display: 'flex', gap: 10, marginTop: 18 }}>
          <button onClick={onClose} className="btn btn-outline" style={{ flex: 1 }}>
            {language === 'km' ? 'បិទ' : language === 'zh' ? '关闭' : 'Close'}
          </button>
          <button onClick={handlePrint} className="btn btn-primary" style={{ flex: 1 }}>
            <Printer size={16} />
            <span>{language === 'km' ? 'បោះពុម្ពវិក្កយបត្រ' : language === 'zh' ? '打印小票' : 'Print Receipt'}</span>
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
