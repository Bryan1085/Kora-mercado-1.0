import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  MessageCircle,
  MessageSquare,
  Send,
  ShoppingBag,
  Sparkles,
  Store as StoreIcon,
  X,
} from 'lucide-react';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '../firebase';
import { useStore } from '../context/StoreContext';
import type { DirectChatMessage } from '../types';
import { formatDateCR, formatPrice, safeUrl } from '../utils/format';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  recommendedProductIds?: string[];
  comparisonSummary?: string;
}

export function AiAssistantDrawer() {
  const {
    user,
    signInWithGoogle,
    aiOpen,
    setAiOpen,
    products,
    currency,
    config,
    addToCart,
    setSelectedProduct,
    directChats,
    activeChatId,
    setActiveChatId,
    chatTab,
    setChatTab,
    unreadChatCount,
    sendDirectChatMessage,
    markChatRead,
  } = useStore();

  // Direct chat state
  const [threadMessages, setThreadMessages] = useState<DirectChatMessage[]>([]);
  const [directInput, setDirectInput] = useState('');
  const [sendingDirect, setSendingDirect] = useState(false);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  // AI Assistant state
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: 'Hola, soy tu asistente de compras en Kora Mercado. Pregúntame por productos disponibles, comparativas, ideas según tu presupuesto en colones o existencias reales.',
    },
  ]);

  const activeChat = useMemo(
    () => directChats.find((c) => c.id === activeChatId) || null,
    [directChats, activeChatId]
  );

  // Listen to messages of the selected direct chat
  useEffect(() => {
    if (!aiOpen || !user || !activeChatId) {
      setThreadMessages([]);
      return;
    }

    const toMs = (val: unknown): number => {
      if (!val) return Date.now();
      if (
        typeof val === 'object' &&
        val !== null &&
        'toMillis' in val &&
        typeof (val as { toMillis: () => number }).toMillis === 'function'
      ) {
        return (val as { toMillis: () => number }).toMillis();
      }
      if (val instanceof Date) return val.getTime();
      return 0;
    };

    const unsub = onSnapshot(
      query(collection(db, 'chats', activeChatId, 'messages')),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<DirectChatMessage, 'id'>) }))
          .sort((a, b) => toMs(a.createdAt) - toMs(b.createdAt));
        setThreadMessages(list);
      },
      () => {
        // Ignore transient permission error during chat creation
      }
    );

    void markChatRead(activeChatId);
    return () => unsub();
  }, [aiOpen, user, activeChatId, markChatRead]);

  useEffect(() => {
    if (chatTab === 'direct' && activeChatId) {
      threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [threadMessages.length, chatTab, activeChatId]);

  if (!aiOpen) return null;

  const handleSendDirect = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = directInput.trim();
    if (!trimmed || !activeChatId || sendingDirect) return;
    setSendingDirect(true);
    setDirectInput('');
    try {
      await sendDirectChatMessage(activeChatId, trimmed);
    } finally {
      setSendingDirect(false);
    }
  };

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
        {/* Header & Mode Switcher */}
        <div className="px-4 pt-4 pb-3 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {chatTab === 'direct' && activeChat && (
                <button
                  type="button"
                  aria-label="Volver a conversaciones"
                  onClick={() => setActiveChatId(null)}
                  className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
                  {chatTab === 'direct'
                    ? activeChat
                      ? activeChat.buyerId === user?.uid
                        ? activeChat.storeName
                        : activeChat.buyerName
                      : 'Mensajes'
                    : 'Asistente comercial'}
                </h2>
                <p className="text-[11px] text-zinc-500 truncate">
                  {chatTab === 'direct'
                    ? activeChat?.productName || 'Chat directo entre comprador y vendedor'
                    : 'Conectado al catálogo e inventario real'}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Cerrar chat"
              onClick={() => setAiOpen(false)}
              className="w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setChatTab('direct')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                chatTab === 'direct'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5 text-teal-600" />
              <span>Mensajes</span>
              {unreadChatCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-mono-num font-bold flex items-center justify-center">
                  {unreadChatCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setChatTab('ai')}
              className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                chatTab === 'ai'
                  ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-white shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-teal-600" />
              <span>Asistente</span>
            </button>
          </div>
        </div>

        {/* Tab 1: Direct Seller-Buyer Messages */}
        {chatTab === 'direct' ? (
          !user ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
              <MessageSquare className="w-10 h-10 text-teal-600" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Chatea directo con vendedores y clientes
                </p>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-xs">
                  Inicia sesión con Google para enviar mensajes desde cualquier publicación y responder tus consultas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
              >
                Iniciar sesión con Google
              </button>
            </div>
          ) : !activeChat ? (
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {directChats.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 text-center space-y-2 my-6">
                  <MessageCircle className="w-9 h-9 mx-auto text-zinc-400" />
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Aún no tienes conversaciones
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Abre cualquier publicación en Tiendas y toca &ldquo;Enviar mensaje al vendedor&rdquo; para iniciar un chat.
                  </p>
                </div>
              ) : (
                directChats.map((chat) => {
                  const isBuyer = chat.buyerId === user.uid;
                  const unread = isBuyer
                    ? chat.buyerUnreadCount || 0
                    : chat.sellerUnreadCount || 0;
                  const title = isBuyer ? chat.storeName : chat.buyerName;
                  return (
                    <button
                      key={chat.id}
                      type="button"
                      onClick={() => setActiveChatId(chat.id)}
                      className="w-full text-left p-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 hover:border-teal-600 transition-colors flex items-center gap-3 cursor-pointer"
                    >
                      {chat.productImage ? (
                        <img
                          src={safeUrl(chat.productImage)}
                          alt={chat.productName || title}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-lg object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                          <StoreIcon className="w-5 h-5" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                            {title}
                          </p>
                          <span className="text-[10px] text-zinc-400 shrink-0">
                            {isBuyer ? 'Tienda' : 'Cliente'}
                          </span>
                        </div>
                        {chat.productName && (
                          <p className="text-[11px] font-medium text-teal-700 dark:text-teal-400 truncate">
                            {chat.productName}
                          </p>
                        )}
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                          {chat.lastMessageText || 'Toca para escribir un mensaje...'}
                        </p>
                      </div>
                      {unread > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose-600 text-white text-[10px] font-mono-num font-bold flex items-center justify-center shrink-0">
                          {unread}
                        </span>
                      )}
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <>
              {/* Product Context Card */}
              {activeChat.productId && (
                <div className="px-4 py-2.5 bg-zinc-50 dark:bg-zinc-900/70 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-3">
                  {activeChat.productImage && (
                    <img
                      src={safeUrl(activeChat.productImage)}
                      alt={activeChat.productName || ''}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-lg object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {activeChat.productName || 'Artículo consultado'}
                    </p>
                    <p className="text-[11px] text-zinc-500 truncate">{activeChat.storeName}</p>
                  </div>
                  {(() => {
                    const matchedProd = products.find((p) => p.id === activeChat.productId);
                    if (!matchedProd) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProduct(matchedProd);
                          setAiOpen(false);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 shrink-0 cursor-pointer"
                      >
                        Ver artículo
                      </button>
                    );
                  })()}
                </div>
              )}

              {/* Messages Thread */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {threadMessages.length === 0 ? (
                  <p className="text-center text-xs text-zinc-500 py-8">
                    Escribe tu consulta para iniciar la conversación sobre este artículo.
                  </p>
                ) : (
                  threadMessages.map((msg) => {
                    const isMine = msg.senderId === user.uid;
                    return (
                      <div key={msg.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed whitespace-pre-line ${
                            isMine
                              ? 'bg-teal-700 text-white rounded-br-sm'
                              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 rounded-bl-sm'
                          }`}
                        >
                          {!isMine && (
                            <p className="text-[10px] font-semibold text-teal-700 dark:text-teal-400 mb-0.5">
                              {msg.senderName}
                            </p>
                          )}
                          <p>{msg.text}</p>
                        </div>
                        <span className="text-[10px] text-zinc-400 mt-1 px-1">
                          {formatDateCR(msg.createdAt)}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={threadEndRef} />
              </div>

              {/* Message Input */}
              <form
                onSubmit={handleSendDirect}
                className="p-4 border-t border-zinc-200 dark:border-zinc-800 flex gap-2"
              >
                <input
                  type="text"
                  maxLength={1000}
                  value={directInput}
                  onChange={(e) => setDirectInput(e.target.value)}
                  placeholder="Escribe tu mensaje al vendedor..."
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs"
                />
                <button
                  type="submit"
                  disabled={sendingDirect || !directInput.trim()}
                  className="px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          )
        ) : (
          /* Tab 2: AI Shopping Assistant */
          <>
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
          </>
        )}
      </div>
    </div>
  );
}
