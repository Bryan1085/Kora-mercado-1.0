import React, { useState } from 'react';
import { Send, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPrice, safeUrl } from '../utils/format';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  recommendedProductIds?: string[];
  comparisonSummary?: string;
}

export function AiAssistantDrawer() {
  const {
    aiOpen,
    setAiOpen,
    products,
    currency,
    config,
    addToCart,
    setSelectedProduct,
  } = useStore();

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: 'Hola, soy tu asistente de compras en Kora Mercado. Pregúntame por productos disponibles, comparativas, ideas según tu presupuesto en colones o existencias reales.',
    },
  ]);

  if (!aiOpen) return null;

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    const nextHistory = [...messages, { role: 'user' as const, text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const catalogSnapshot = products.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        brand: p.brand,
        priceCrc: p.price,
        salePriceCrc: p.salePrice || null,
        stock: p.stock,
        shortDescription: p.shortDescription,
        variants: p.variants?.map((v) => v.label) || [],
      }));

      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: messages.map((m) => ({ role: m.role, text: m.text })),
          catalogSnapshot,
          currency,
          exchangeRate: config.usdExchangeRate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error consultando al asistente.');

      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text: data.reply || 'Aquí tienes las opciones del catálogo actual.',
          recommendedProductIds: Array.isArray(data.recommendedProductIds)
            ? data.recommendedProductIds
            : [],
          comparisonSummary: data.comparisonSummary || '',
        },
      ]);
    } catch (err: unknown) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'model',
          text:
            err instanceof Error
              ? err.message
              : 'No se pudo conectar con el asistente en este momento.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      onClick={() => setAiOpen(false)}
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white dark:bg-[#16181A] h-full flex flex-col border-l border-zinc-200 dark:border-zinc-800 shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div>
            <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100">
              Asistente comercial
            </h2>
            <p className="text-[11px] text-zinc-500">
              Conectado al catálogo e inventario real
            </p>
          </div>
          <button
            type="button"
            aria-label="Cerrar asistente"
            onClick={() => setAiOpen(false)}
            className="w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {messages.map((msg, idx) => {
            const recs = (msg.recommendedProductIds || [])
              .map((id) => products.find((p) => p.id === id))
              .filter((p): p is NonNullable<typeof p> => Boolean(p));

            return (
              <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[88%] px-4 py-3 rounded-xl text-xs leading-relaxed whitespace-pre-line ${
                    msg.role === 'user'
                      ? 'bg-teal-700 text-white'
                      : 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-800 dark:text-zinc-200'
                  }`}
                >
                  {msg.text}
                  {msg.comparisonSummary && (
                    <p className="mt-2 pt-2 border-t border-zinc-300/40 dark:border-zinc-700 font-medium">
                      {msg.comparisonSummary}
                    </p>
                  )}
                </div>

                {recs.length > 0 && (
                  <div className="mt-2 w-full space-y-2">
                    {recs.map((prod) => (
                      <div
                        key={prod.id}
                        className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center gap-3"
                      >
                        <img
                          src={safeUrl(prod.images[0])}
                          alt={prod.name}
                          referrerPolicy="no-referrer"
                          onClick={() => setSelectedProduct(prod)}
                          className="w-12 h-12 rounded-lg object-cover cursor-pointer shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p
                            onClick={() => setSelectedProduct(prod)}
                            className="text-xs font-semibold truncate cursor-pointer hover:underline"
                          >
                            {prod.name}
                          </p>
                          <p className="text-[11px] font-price font-medium text-zinc-600 dark:text-zinc-300">
                            {formatPrice(
                              prod.salePrice && prod.salePrice > 0 ? prod.salePrice : prod.price,
                              currency,
                              config.usdExchangeRate
                            )}{' '}
                            · {prod.stock > 0 ? `${prod.stock} disp.` : 'Agotado'}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={prod.stock <= 0}
                          onClick={() => addToCart(prod, 1)}
                          className="px-2.5 py-1.5 rounded-lg bg-teal-700 text-white text-[11px] font-medium disabled:opacity-40 cursor-pointer shrink-0 inline-flex items-center gap-1"
                        >
                          <ShoppingBag className="w-3 h-3" />
                          <span>Agregar</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {loading && (
            <div className="text-xs text-zinc-500 px-2">Consultando catálogo en tiempo real...</div>
          )}
        </div>

        {/* Quick prompts */}
        <div className="px-4 pb-2 flex gap-1.5 overflow-x-auto">
          {[
            '¿Qué ofertas hay hoy?',
            'Regalo por menos de ₡45.000',
            'Compara audífonos y reloj',
          ].map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setInput(q)}
              className="px-2.5 py-1 rounded-md border border-zinc-200 dark:border-zinc-700 text-[11px] text-zinc-600 dark:text-zinc-300 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        <form onSubmit={sendMessage} className="p-4 border-t border-zinc-200 dark:border-zinc-800 flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Escribe lo que buscas o tu presupuesto..."
            className="flex-1 px-3.5 py-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
