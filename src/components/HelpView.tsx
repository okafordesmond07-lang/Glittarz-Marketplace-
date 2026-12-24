import { HelpCircle, ShieldCheck, Truck } from 'lucide-react';
import { FAQ_ITEMS } from '../data/launchCatalog';
import { buildWhatsAppUrl, DeliveryZone, formatNaira, MarketplaceSettings } from '../types';

interface HelpViewProps {
  deliveryZones: DeliveryZone[];
  settings: MarketplaceSettings;
}

export function HelpView({ deliveryZones, settings }: HelpViewProps) {
  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-12">
      <div className="border-b border-[#E5E3DD] pb-6">
        <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8A5B06]">
          Customer Care &amp; Marketplace Governance
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase text-[#111113] mt-1">
          Help, Delivery &amp; Policies
        </h1>
      </div>

      {/* Delivery Zones Table */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold uppercase text-[#111113] flex items-center gap-2">
          <Truck className="w-6 h-6 text-[#8A5B06]" /> Nigerian Delivery Zones &amp; Flat Fees
        </h2>
        <div className="bg-white border border-[#E5E3DD] overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#111113] text-white text-xs uppercase tracking-[0.1em]">
              <tr>
                <th className="px-4 py-3">Zone</th>
                <th className="px-4 py-3">Covered Areas</th>
                <th className="px-4 py-3">Estimated Delivery</th>
                <th className="px-4 py-3 text-right">Flat Fee</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E3DD]">
              {deliveryZones
                .filter((z) => z.active)
                .map((zone) => (
                  <tr key={zone.id}>
                    <td className="px-4 py-3 font-semibold text-[#111113]">{zone.name}</td>
                    <td className="px-4 py-3 text-[#52525B]">{zone.areas}</td>
                    <td className="px-4 py-3 text-[#111113]">{zone.eta}</td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-[#111113]">
                      {formatNaira(zone.fee)}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQs */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold uppercase text-[#111113] flex items-center gap-2">
          <HelpCircle className="w-6 h-6 text-[#8A5B06]" /> Frequently Asked Questions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {FAQ_ITEMS.map((faq) => (
            <div key={faq.question} className="bg-white border border-[#E5E3DD] p-5 space-y-2">
              <h3 className="font-semibold text-sm text-[#111113]">{faq.question}</h3>
              <p className="text-xs text-[#52525B] leading-relaxed">{faq.answer}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Returns, Privacy & Support */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E5E3DD] p-6 space-y-3">
          <h3 className="font-display text-2xl font-semibold uppercase text-[#111113] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#8A5B06]" /> Returns &amp; Refunds Policy
          </h3>
          <p className="text-xs text-[#52525B] leading-relaxed">
            Items delivered damaged, defective, or significantly different from the approved listing
            may be submitted for return within 7 days of delivery. Every refund request is reviewed
            and logged by Glittarz management with an audit trail and settled back through Paystack.
          </p>
        </div>

        <div className="bg-[#000000] text-white p-6 space-y-3">
          <h3 className="font-display text-2xl font-semibold uppercase text-[#F2B529]">
            Direct Support Desk
          </h3>
          <p className="text-xs text-white/75 leading-relaxed">
            Need help with an order number, vendor onboarding, or reseller payout? Reach our Lagos
            operations desk directly.
          </p>
          <div className="flex flex-wrap gap-4 pt-2 text-xs">
            <a
              href={buildWhatsAppUrl(
                'Hello Glittarz Support Desk, I need assistance with The Marketplace.',
                settings.supportWhatsApp,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 bg-[#F2B529] text-[#000000] font-bold uppercase tracking-[0.1em]"
            >
              Chat on WhatsApp
            </a>
            <a
              href={`mailto:${settings.supportEmail}`}
              className="px-4 py-2.5 border border-white/25 text-white font-semibold"
            >
              {settings.supportEmail}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
