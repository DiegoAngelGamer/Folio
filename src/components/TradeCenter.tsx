import { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, Copy, LogIn, Search } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import type { CollectorState, FinishId, OwnedCardInstance, TradeOffer } from '../types/cards';
import { getPinnedInstanceIds } from '../utils/gameLogic';
import { CollectibleCard } from './CollectibleCard';
import { ChamferPanel, DiamondPips, TacticalButton, TacticalSectionHeader } from './TacticalUI';

interface TradeCenterProps {
  state: CollectorState;
  deployedCardIds?: Set<string>;
  isCloudSignedIn: boolean;
  currentUid: string;
  trades: TradeOffer[];
  onSignIn: () => void;
  onCreateTrade: (offeredCard: OwnedCardInstance, desiredNote: string) => Promise<TradeOffer>;
  onLookupTrade: (code: string) => Promise<TradeOffer | null>;
  onAcceptTrade: (trade: TradeOffer, responderCard: OwnedCardInstance) => Promise<void>;
  onCancelTrade: (trade: TradeOffer) => Promise<void>;
  onClaimTrade: (trade: TradeOffer) => Promise<void>;
}

export function TradeCenter({
  state,
  deployedCardIds,
  isCloudSignedIn,
  currentUid,
  trades,
  onSignIn,
  onCreateTrade,
  onLookupTrade,
  onAcceptTrade,
  onCancelTrade,
  onClaimTrade,
}: TradeCenterProps) {
  const lockedIds = useMemo(() => {
    const pinned = getPinnedInstanceIds(state);
    deployedCardIds?.forEach((id) => pinned.add(id));
    return pinned;
  }, [state, deployedCardIds]);

  const tradableCards = useMemo(
    () =>
      state.cards
        .filter((c) => !lockedIds.has(c.instanceId))
        .sort((a, b) => FINISH_MAP[b.finishId].order - FINISH_MAP[a.finishId].order),
    [state.cards, lockedIds]
  );

  const [selectedOfferId, setSelectedOfferId] = useState<string>('');
  const [desiredNote, setDesiredNote] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdCode, setCreatedCode] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  const [lookupCode, setLookupCode] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [foundTrade, setFoundTrade] = useState<TradeOffer | null>(null);
  const [responderCardId, setResponderCardId] = useState('');
  const [accepting, setAccepting] = useState(false);

  const activeOfferId =
    tradableCards.some((c) => c.instanceId === selectedOfferId)
      ? selectedOfferId
      : tradableCards[0]?.instanceId || '';
  const activeResponderId =
    tradableCards.some((c) => c.instanceId === responderCardId)
      ? responderCardId
      : tradableCards[0]?.instanceId || '';

  const handleCreate = async () => {
    const card = tradableCards.find((c) => c.instanceId === activeOfferId);
    if (!card || creating) return;
    setCreating(true);
    try {
      const offer = await onCreateTrade(card, desiredNote.trim());
      setCreatedCode(offer.code);
      setDesiredNote('');
    } finally {
      setCreating(false);
    }
  };

  const handleLookup = async (codeOverride?: string) => {
    const target = (codeOverride ?? lookupCode).trim().toUpperCase();
    setLookupError('');
    setFoundTrade(null);
    if (target.length < 6) {
      setLookupError('Introduce un código privado de 6 caracteres.');
      return;
    }
    const res = await onLookupTrade(target);
    if (!res) {
      setLookupError('No existe ningún intercambio activo con ese código.');
      return;
    }
    setFoundTrade(res);
  };

  const handleAccept = async () => {
    if (!foundTrade || foundTrade.status !== 'open') return;
    const myCard = tradableCards.find((c) => c.instanceId === activeResponderId);
    if (!myCard || accepting) return;
    setAccepting(true);
    try {
      await onAcceptTrade(foundTrade, myCard);
      setFoundTrade(null);
      setLookupCode('');
    } finally {
      setAccepting(false);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(''), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <section className="space-y-8">
      <TacticalSectionHeader
        title="Intercambio por código privado"
        rightSlot={
          !isCloudSignedIn ? (
            <TacticalButton type="button" variant="primary" size="sm" onClick={onSignIn}>
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Conectar cuenta Google para intercambio online</span>
            </TacticalButton>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* LEFT: CREATE PRIVATE TRADE CODE */}
        <ChamferPanel variant="light" cut="md" showMarks staggerIndex={0} innerClassName="p-6 space-y-5">
          <div className="border-b border-[#DCE1E7] dark:border-[#2E3644] pb-3 flex items-center justify-between gap-3">
            <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
              01. Ofrecer carta y crear código
            </h3>
            <DiamondPips filled={1} total={2} tone="dark" />
          </div>

          {tradableCards.length === 0 ? (
            <p className="text-sm text-[#525866] dark:text-[#9AA3AF]">
              No tienes cartas libres para intercambiar. Retira alguna del álbum o abre un sobre.
            </p>
          ) : (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="offer-card-select" className="block text-xs font-medium text-[#111316] dark:text-[#E2E8F0]">
                  Carta a ofrecer
                </label>
                <div className="p-[1px] chamfer-sm bg-[#BDC5CE] dark:bg-[#343D4B] focus-within:bg-[#111316] dark:focus-within:bg-[#FFE600] transition-colors">
                  <select
                    id="offer-card-select"
                    value={activeOfferId}
                    onChange={(e) => setSelectedOfferId(e.target.value)}
                    className="chamfer-sm w-full bg-white dark:bg-[#12161D] px-3 py-2 text-sm text-[#111316] dark:text-[#F1F5F9] focus:outline-none"
                  >
                    {tradableCards.map((c) => {
                      const def = CARD_MAP[c.cardId];
                      const fin = FINISH_MAP[c.finishId];
                      return (
                        <option key={c.instanceId} value={c.instanceId}>
                          {def?.title ?? c.cardId} · {fin.name} (#{String(c.serial).padStart(4, '0')})
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="offer-note-input" className="block text-xs font-medium text-[#111316] dark:text-[#E2E8F0]">
                  Preferencia opcional (máx. 80 caracteres)
                </label>
                <div className="p-[1px] chamfer-sm bg-[#BDC5CE] dark:bg-[#343D4B] focus-within:bg-[#111316] dark:focus-within:bg-[#FFE600] transition-colors">
                  <input
                    id="offer-note-input"
                    type="text"
                    maxLength={80}
                    value={desiredNote}
                    onChange={(e) => setDesiredNote(e.target.value)}
                    placeholder="Ej. Busco Pyra o cualquier Starlight"
                    className="chamfer-sm w-full bg-white dark:bg-[#12161D] px-3 py-2 text-sm text-[#111316] dark:text-[#F1F5F9] placeholder:text-[#6B7280] focus:outline-none"
                  />
                </div>
              </div>

              <TacticalButton
                type="button"
                variant="primary"
                disabled={creating || !activeOfferId}
                onClick={handleCreate}
                data-testid="create-trade-code-btn"
                className="w-full"
              >
                {creating ? 'Generando código...' : 'Generar código privado'}
              </TacticalButton>
            </div>
          )}

          {createdCode && (
            <ChamferPanel
              variant="hazard"
              cut="sm"
              showMarks
              data-testid="created-trade-code"
              innerClassName="p-4 flex items-center justify-between gap-4"
            >
              <div>
                <p className="text-[11px] font-mono-num uppercase tracking-[0.1em] text-[#111316]/80">
                  Tu código privado activo
                </p>
                <p className="font-mono-num text-xl font-bold tracking-widest text-[#111316]">
                  {createdCode}
                </p>
              </div>
              <TacticalButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => copyCode(createdCode)}
              >
                {copiedCode === createdCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode === createdCode ? 'Copiado' : 'Copiar'}</span>
              </TacticalButton>
            </ChamferPanel>
          )}
        </ChamferPanel>

        {/* RIGHT: REDEEM PRIVATE TRADE CODE */}
        <ChamferPanel variant="light" cut="md" showMarks staggerIndex={1} innerClassName="p-6 space-y-5">
          <div className="border-b border-[#DCE1E7] dark:border-[#2E3644] pb-3 flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
              02. Canjear código privado
            </h3>
            {!isCloudSignedIn && (
              <button
                type="button"
                onClick={() => {
                  setLookupCode('XENO24');
                  void handleLookup('XENO24');
                }}
                className="chamfer-sm px-2.5 py-1 bg-[#FFE600] border border-[#111316] text-xs font-medium text-[#111316] hover:bg-[#111316] hover:text-[#FFE600] whitespace-nowrap cursor-pointer transition-colors"
              >
                Probar XENO24
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <div className="p-[1px] chamfer-sm bg-[#BDC5CE] dark:bg-[#343D4B] focus-within:bg-[#111316] dark:focus-within:bg-[#FFE600] transition-colors flex-1">
              <input
                type="text"
                maxLength={8}
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
                placeholder="Ej. XENO24"
                aria-label="Código privado de intercambio"
                data-testid="lookup-trade-input"
                className="chamfer-sm w-full bg-white dark:bg-[#12161D] px-3 py-2 text-sm font-mono-num uppercase text-[#111316] dark:text-[#F1F5F9] placeholder:text-[#6B7280] focus:outline-none"
              />
            </div>
            <TacticalButton
              type="button"
              variant="hazard"
              size="sm"
              onClick={() => void handleLookup()}
              data-testid="lookup-trade-btn"
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Buscar</span>
            </TacticalButton>
          </div>

          {lookupError && (
            <p className="text-xs text-[#DC2626] font-medium" role="alert">
              {lookupError}
            </p>
          )}

          {foundTrade && (
            <ChamferPanel
              variant="slate"
              cut="sm"
              showMarks
              data-testid="found-trade-preview"
              innerClassName="p-4 space-y-4"
            >
              <div className="flex items-start gap-4">
                {CARD_MAP[foundTrade.offeredCard.cardId] && (
                  <CollectibleCard
                    card={CARD_MAP[foundTrade.offeredCard.cardId]}
                    finishId={foundTrade.offeredCard.finishId as FinishId}
                    serial={foundTrade.offeredCard.serial}
                    pulledAt={foundTrade.offeredCard.pulledAt}
                    size="sm"
                  />
                )}
                <div className="space-y-1.5 min-w-0">
                  <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                    Ofrece: <span className="font-medium text-[#111316] dark:text-[#F8FAFC]">{foundTrade.creatorName}</span>
                  </p>
                  <p className="font-display text-base font-semibold text-[#111316] dark:text-[#F8FAFC]">
                    {CARD_MAP[foundTrade.offeredCard.cardId]?.title ?? foundTrade.offeredCard.cardId}
                  </p>
                  <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                    {FINISH_MAP[foundTrade.offeredCard.finishId as FinishId]?.name} · #
                    {String(foundTrade.offeredCard.serial).padStart(4, '0')}
                  </p>
                  {foundTrade.desiredNote && (
                    <p className="text-xs text-[#525866] dark:text-[#9AA3AF] pt-1">Nota: {foundTrade.desiredNote}</p>
                  )}
                </div>
              </div>

              {foundTrade.status !== 'open' ? (
                <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">Este intercambio ya no está abierto ({foundTrade.status}).</p>
              ) : foundTrade.creatorId === currentUid ? (
                <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">Este código es tuyo. Compártelo con otro coleccionista.</p>
              ) : tradableCards.length === 0 ? (
                <p className="text-xs text-[#DC2626] dark:text-[#F87171]">Necesitas al menos 1 carta libre para completar el intercambio.</p>
              ) : (
                <div className="space-y-3 border-t border-[#CBD2D9] dark:border-[#2E3644] pt-3">
                  <label htmlFor="responder-card-select" className="block text-xs font-medium text-[#111316] dark:text-[#E2E8F0]">
                    Tu carta a cambio
                  </label>
                  <div className="p-[1px] chamfer-sm bg-[#BDC5CE] dark:bg-[#343D4B] focus-within:bg-[#111316] dark:focus-within:bg-[#FFE600] transition-colors">
                    <select
                      id="responder-card-select"
                      value={activeResponderId}
                      onChange={(e) => setResponderCardId(e.target.value)}
                      className="chamfer-sm w-full bg-white dark:bg-[#12161D] px-3 py-2 text-sm text-[#111316] dark:text-[#F1F5F9] focus:outline-none"
                    >
                      {tradableCards.map((c) => (
                        <option key={c.instanceId} value={c.instanceId}>
                          {CARD_MAP[c.cardId]?.title ?? c.cardId} · {FINISH_MAP[c.finishId].name} (#
                          {String(c.serial).padStart(4, '0')})
                        </option>
                      ))}
                    </select>
                  </div>
                  <TacticalButton
                    type="button"
                    variant="primary"
                    disabled={accepting}
                    onClick={handleAccept}
                    data-testid="accept-trade-btn"
                    className="w-full"
                  >
                    <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                    <span>{accepting ? 'Intercambiando...' : 'Completar intercambio'}</span>
                  </TacticalButton>
                </div>
              )}
            </ChamferPanel>
          )}
        </ChamferPanel>
      </div>

      {/* ACTIVE & COMPLETED TRADES LEDGER */}
      <ChamferPanel variant="light" cut="md" showMarks staggerIndex={2} innerClassName="p-6 space-y-4">
        <div className="flex items-center gap-3">
          <h3 className="font-display text-lg font-semibold text-[#111316] dark:text-[#F8FAFC]">
            Historial de códigos privados
          </h3>
          <div className="flex-1 h-1.5 tactical-hatch" aria-hidden="true" />
        </div>
        {trades.filter((t) => !t.isLocalDemo || t.status !== 'open').length === 0 ? (
          <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
            Aún no has creado ni completado ningún intercambio privado.
          </p>
        ) : (
          <div className="divide-y divide-[#DCE1E7] dark:divide-[#2E3644]">
            {trades
              .filter((t) => !t.isLocalDemo || t.status !== 'open')
              .map((trade) => {
                const offeredDef = CARD_MAP[trade.offeredCard.cardId];
                const responderDef = trade.responderCard ? CARD_MAP[trade.responderCard.cardId] : null;
                const isCreator = trade.creatorId === currentUid;
                return (
                  <div key={trade.code} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-[#111316] dark:text-[#F8FAFC] flex flex-wrap items-center gap-2">
                        <span className="chamfer-sm font-mono-num text-xs bg-[#111316] dark:bg-[#FFE600] text-[#FFE600] dark:text-[#111316] px-2 py-0.5 font-semibold">
                          {trade.code}
                        </span>
                        <span>{offeredDef?.title ?? trade.offeredCard.cardId}</span>
                        {responderDef && (
                          <span className="text-[#525866] dark:text-[#9AA3AF]"> ↔ {responderDef.title}</span>
                        )}
                      </p>
                      <p className="text-xs text-[#525866] dark:text-[#9AA3AF]">
                        Estado:{' '}
                        {trade.status === 'open'
                          ? 'Abierto (esperando código)'
                          : trade.status === 'completed'
                          ? 'Completado (listo para reclamar)'
                          : trade.status === 'claimed'
                          ? 'Finalizado'
                          : 'Cancelado'}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      {isCreator && trade.status === 'open' && (
                        <>
                          <TacticalButton
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => copyCode(trade.code)}
                          >
                            {copiedCode === trade.code ? 'Copiado' : 'Copiar código'}
                          </TacticalButton>
                          <TacticalButton
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => void onCancelTrade(trade)}
                          >
                            Cancelar y recuperar
                          </TacticalButton>
                        </>
                      )}
                      {isCreator && trade.status === 'completed' && (
                        <TacticalButton
                          type="button"
                          variant="hazard"
                          size="sm"
                          onClick={() => void onClaimTrade(trade)}
                        >
                          Reclamar carta recibida
                        </TacticalButton>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </ChamferPanel>
    </section>
  );
}
