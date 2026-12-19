import { ArrowLeftRight, Check, UserPlus, X } from 'lucide-react';
import { CARD_MAP } from '../data/catalog';
import { FINISH_MAP } from '../data/finishes';
import { PROFILE_BADGE_MAP, type ProfileBadgeDef } from '../utils/badgeLogic';
import type { IncomingFriendNotice, TradeInvitePayload } from '../utils/socialLogic';
import { ProfileAvatarCrop } from './ProfileAvatarCrop';
import { ProfileBadgesRow } from './ProfileBadgeIcon';
import { ChamferPanel, TacticalButton } from './TacticalUI';

interface TradeInviteToastProps {
  invites: TradeInvitePayload[];
  friendNotices: IncomingFriendNotice[];
  existingFriendIds: Set<string>;
  onAcceptInvite: (invite: TradeInvitePayload) => void;
  onDeclineInvite: (invite: TradeInvitePayload) => void;
  onAddFriendBack: (playerId: string, noticeId: string) => void;
  onDismissNotice: (noticeId: string) => void;
}

function resolveSummaryBadges(showBadges: boolean, ids: string[]): ProfileBadgeDef[] {
  if (!showBadges) return [];
  const out: ProfileBadgeDef[] = [];
  for (const id of ids) {
    const def = PROFILE_BADGE_MAP[id];
    if (def) out.push(def);
  }
  return out;
}

export function TradeInviteToast({
  invites,
  friendNotices,
  existingFriendIds,
  onAcceptInvite,
  onDeclineInvite,
  onAddFriendBack,
  onDismissNotice,
}: TradeInviteToastProps) {
  if (invites.length === 0 && friendNotices.length === 0) return null;

  return (
    <div
      className="fixed top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))] left-4 sm:left-auto z-[70] flex flex-col items-end gap-2.5 sm:w-[23rem] pointer-events-none [&>*]:pointer-events-auto"
      data-testid="social-notifications-stack"
    >
      {invites.map((invite) => {
        const rawAvatar = invite.from.avatar?.card ?? null;
        const avatarCard =
          rawAvatar && CARD_MAP[rawAvatar.cardId] && FINISH_MAP[rawAvatar.finishId]
            ? rawAvatar
            : null;
        const badges = resolveSummaryBadges(invite.from.showBadges, invite.from.equippedBadgeIds);
        return (
          <div
            key={invite.inviteId}
            role="alert"
            aria-live="assertive"
            data-testid="incoming-trade-invite-toast"
            className="w-full animate-tactical-enter shadow-[0_14px_38px_rgba(0,0,0,0.5)]"
          >
            <ChamferPanel
              variant="dark"
              cut="sm"
              showMarks
              innerClassName="p-3.5 space-y-3 border-l-4 border-[#22C55E]"
            >
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  <ProfileAvatarCrop
                    avatar={invite.from.avatar?.config ?? null}
                    card={avatarCard}
                    username={invite.from.username}
                    sizeClass="w-11 h-11"
                    shape="circle"
                    compact
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#22C55E] border-2 border-[#1D2026]"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono-num uppercase tracking-[0.12em] text-[#4ADE80]">
                    <ArrowLeftRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Invitación de intercambio</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                    <span className="font-display text-sm font-bold text-white truncate max-w-[10rem]">
                      {invite.from.username}
                    </span>
                    {badges.length > 0 && <ProfileBadgesRow badges={badges} size="xs" />}
                  </div>
                  <p className="text-[11px] text-[#CBD5E1] mt-0.5">
                    Te invita a su sala privada <strong className="font-mono-num text-[#FFE600]">{invite.roomCode}</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeclineInvite(invite)}
                  aria-label="Rechazar invitación"
                  className="text-[#94A3B8] hover:text-white cursor-pointer p-0.5 shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <TacticalButton
                  type="button"
                  variant="hazard"
                  size="sm"
                  data-testid="accept-trade-invite-btn"
                  onClick={() => onAcceptInvite(invite)}
                  className="flex-1"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Aceptar e ir</span>
                </TacticalButton>
                <button
                  type="button"
                  data-testid="decline-trade-invite-btn"
                  onClick={() => onDeclineInvite(invite)}
                  className="px-3 py-1.5 chamfer-sm border border-white/25 text-xs font-semibold text-[#E2E8F0] hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Rechazar
                </button>
              </div>
            </ChamferPanel>
          </div>
        );
      })}

      {friendNotices.map((notice) => {
        const alreadyFriend = existingFriendIds.has(notice.from.playerId);
        const rawAvatar = notice.from.avatar?.card ?? null;
        const avatarCard =
          rawAvatar && CARD_MAP[rawAvatar.cardId] && FINISH_MAP[rawAvatar.finishId]
            ? rawAvatar
            : null;
        return (
          <div
            key={notice.noticeId}
            role="status"
            aria-live="polite"
            className="w-full animate-tactical-enter shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
          >
            <ChamferPanel
              variant="dark"
              cut="sm"
              innerClassName="p-3 flex items-center gap-3 border-l-4 border-[#FFE600]"
            >
              <div className="relative shrink-0">
                <ProfileAvatarCrop
                  avatar={notice.from.avatar?.config ?? null}
                  card={avatarCard}
                  username={notice.from.username}
                  sizeClass="w-10 h-10"
                  shape="circle"
                  compact
                />
                <span
                  aria-hidden="true"
                  className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-[#22C55E] border-2 border-[#1D2026]"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-mono-num uppercase tracking-wider text-[#FFE600]">
                  Nuevo amigo
                </p>
                <p className="text-xs text-white truncate">
                  <strong>{notice.from.username}</strong> te ha agregado.
                </p>
              </div>
              {!alreadyFriend && (
                <button
                  type="button"
                  onClick={() => onAddFriendBack(notice.from.playerId, notice.noticeId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 chamfer-sm bg-[#FFE600] text-[#111316] text-[11px] font-bold hover:brightness-105 cursor-pointer shrink-0"
                >
                  <UserPlus className="w-3 h-3" aria-hidden="true" />
                  <span>Agregar</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismissNotice(notice.noticeId)}
                aria-label="Cerrar aviso"
                className="text-[#94A3B8] hover:text-white cursor-pointer p-0.5 shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </ChamferPanel>
          </div>
        );
      })}
    </div>
  );
}
