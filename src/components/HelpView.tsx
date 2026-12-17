import { ChevronDown, MessageCircle } from 'lucide-react';
import { useState } from 'react';
import { buildWhatsAppUrl, DeliveryZone, formatNaira } from '../types';

interface HelpViewProps {
  deliveryZones: DeliveryZone[];
}

const FAQS = [
  {
    q: 'How do payments work on Glittarz — The Marketplace?',
    a: 'All online orders are settled in Nigerian Naira (₦) through Paystack or Flutterwave using debit/credit cards, instant bank transfer, or USSD. Every payment is verified automatically against the gateway before dispatch—no manual transfer screenshots required.',
  },
  {
    q: 'Can I place an order without creating an account?',
    a: 'Yes. Guest checkout lets you complete an order immediately with your delivery details and phone number. You receive a unique GLM order number to track delivery progress, and you can sign in with Google anytime if you want saved addresses and full cloud order history.',
  },
  {
    q: 'How are delivery fees calculated?',
    a: 'We operate clear flat-rate Nigerian launch zones. Your exact delivery fee is shown upfront in the shopping bag and checkout summary before payment, with zero hidden charges at the doorstep.',
  },
  {
    q: 'Who handles product quality when items come from partner vendors?',
    a: 'Every partner studio operates under a signed Glittarz vendor agreement. Our operations team reviews listings, retail pricing, and imagery before items go live, and tracks each order to its supplying vendor for rapid resolution.',
  },
  {
    q: 'What if my payment fails or gets debited twice?',
    a: 'Failed transactions are logged cleanly without clearing your shopping bag so you can retry immediately. If a bank debit occurs on a failed attempt, contact our Lagos WhatsApp Order Desk with your GLM order number and payment reference for gateway reconciliation.',
  },
];

export function HelpView({ deliveryZones }: HelpViewProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [section, setSection] = useState<'faq' | 'delivery' | 'returns' | 'about' | 'privacy'>('faq');

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E6E2D9] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#8A5B06]">Customer Care &amp; Policies</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#111113]">
            Help Centre &amp; Policies
          </h1>
          <p className="text-sm text-[#52525B] max-w-2xl">
            Clear answers on Naira payments, flat-fee Nigerian delivery zones, returns, and how to
            reach our operations desk.
          </p>
        </div>

        <a
          href={buildWhatsAppUrl('Hello Glittarz Marketplace Support, I need help with an enquiry.')}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-5 py-3 bg-[#000000] text-[#F2B529] text-xs font-semibold hover:bg-[#1D1D21] whitespace-nowrap shrink-0"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Chat on WhatsApp</span>
        </a>
      </div>

      {/* Policy Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'faq', label: 'FAQ' },
            { id: 'delivery', label: 'Delivery Zones & Fees' },
            { id: 'returns', label: 'Returns & Refunds' },
            { id: 'about', label: 'About & Contact' },
            { id: 'privacy', label: 'Privacy & Terms' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSection(tab.id)}
            className={`px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
              section === tab.id
                ? 'bg-[#000000] text-[#F2B529]'
                : 'bg-white border border-[#E6E2D9] text-[#52525B] hover:text-[#111113]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* FAQ */}
      {section === 'faq' && (
        <div className="max-w-3xl divide-y divide-[#E6E2D9] bg-white border border-[#E6E2D9]">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="w-full text-left px-6 py-5 flex items-center justify-between gap-4 cursor-pointer"
                  aria-expanded={isOpen}
                >
                  <span className="text-sm font-semibold text-[#111113]">{item.q}</span>
                  <ChevronDown
                    className={`w-4 h-4 text-[#52525B] shrink-0 transition-transform ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="px-6 pb-5 text-sm text-[#52525B] leading-relaxed">{item.a}</div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* DELIVERY ZONES */}
      {section === 'delivery' && (
        <div className="bg-white border border-[#E6E2D9] overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E6E2D9] bg-[#FAF9F6] text-xs text-[#52525B]">
                <th className="py-3.5 px-5 font-semibold">Launch Zone</th>
                <th className="py-3.5 px-5 font-semibold">Covered Areas</th>
                <th className="py-3.5 px-5 font-semibold">Estimated Arrival</th>
                <th className="py-3.5 px-5 font-semibold text-right">Flat Delivery Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE3] text-sm">
              {deliveryZones.map((zone) => (
                <tr key={zone.id}>
                  <td className="py-4 px-5 font-semibold text-[#111113] whitespace-nowrap">
                    {zone.name}
                  </td>
                  <td className="py-4 px-5 text-[#52525B]">{zone.areas}</td>
                  <td className="py-4 px-5 text-[#111113] whitespace-nowrap">{zone.eta}</td>
                  <td className="py-4 px-5 font-mono font-semibold text-[#111113] text-right tabular-nums whitespace-nowrap">
                    {formatNaira(zone.fee)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* RETURNS & REFUNDS */}
      {section === 'returns' && (
        <div className="max-w-3xl bg-white border border-[#E6E2D9] p-8 space-y-5 text-sm text-[#3F3F46] leading-relaxed">
          <h2 className="font-display text-3xl font-bold text-[#111113]">
            7-Day Returns &amp; Audit-Tracked Refunds
          </h2>
          <p>
            Eligible items delivered in damaged, defective, or materially different condition may be
            returned within <strong>7 calendar days</strong> of delivery. Items must remain unused
            in their original packaging with tags and seals intact.
          </p>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#111113]">Non-Returnable Categories</h3>
            <p>
              Opened skincare/beauty products, perishable pantry groceries, and intimate apparel
              cannot be returned unless damaged in transit or expired upon arrival.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#111113]">Approval &amp; Gateway Audit Trail</h3>
            <p>
              Every refund request is reviewed and approved by the Marketplace Owner or designated
              Operations Manager. Approved refunds are logged permanently against your order record
              and returned via the original payment gateway (Paystack or Flutterwave) within 3–5
              business days.
            </p>
          </div>
        </div>
      )}

      {/* ABOUT & CONTACT */}
      {section === 'about' && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-7 bg-white border border-[#E6E2D9] p-8 space-y-4 text-sm text-[#3F3F46] leading-relaxed">
            <h2 className="font-display text-3xl font-bold text-[#111113]">
              About Glittarz — The Marketplace
            </h2>
            <p>
              Built around three commitments—<strong>Quality. Value. Delivered.</strong>—The
              Marketplace brings vetted Nigerian studios and everyday lifestyle essentials into one
              fast, mobile-first shopping destination.
            </p>
            <p>
              Unlike unmoderated classifieds, our operations team curates vendor catalogues,
              standardises product imagery and Naira pricing, verifies payments through trusted
              Nigerian gateways, and coordinates fulfilment from Lagos and Abuja hubs.
            </p>
          </div>

          <div className="md:col-span-5 bg-[#0B0B0D] text-white p-8 space-y-5">
            <h3 className="font-display text-2xl font-bold text-[#F2B529]">Operations Desk</h3>
            <div className="space-y-3 text-sm text-white/80">
              <p>
                <span className="text-white/50 block text-xs">Fulfilment Hub</span>
                Victoria Island &amp; Ikeja, Lagos, Nigeria
              </p>
              <p>
                <span className="text-white/50 block text-xs">Support Hours</span>
                Monday – Saturday, 8:30 AM – 6:30 PM WAT
              </p>
              <p>
                <span className="text-white/50 block text-xs">Email</span>
                support@glittarzmarketplace.ng
              </p>
            </div>
            <a
              href={buildWhatsAppUrl('Hello Glittarz Operations Desk, I would like to speak with customer care.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F2B529] text-[#000000] text-xs font-semibold"
            >
              <MessageCircle className="w-4 h-4" />
              Message Us on WhatsApp
            </a>
          </div>
        </div>
      )}

      {/* PRIVACY & TERMS */}
      {section === 'privacy' && (
        <div className="max-w-3xl bg-white border border-[#E6E2D9] p-8 space-y-5 text-sm text-[#3F3F46] leading-relaxed">
          <h2 className="font-display text-3xl font-bold text-[#111113]">
            Privacy Policy &amp; Terms of Service
          </h2>
          <p>
            We collect only the contact and delivery details required to fulfil your order, notify
            you of dispatch milestones, and resolve customer care requests. Customer profiles,
            addresses, and order contact records are isolated strictly to the account owner and
            authorised Marketplace staff.
          </p>
          <p>
            Public order tracking displays status, delivery zone, and Naira total only—never your
            personal address, phone number, or email. All card and bank payments are processed
            exclusively by licensed PCI-DSS payment gateways.
          </p>
        </div>
      )}
    </div>
  );
}
