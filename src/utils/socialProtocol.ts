import type {
  FriendRecord,
  IncomingFriendNotice,
  PublicProfileSnapshot,
  TradeInvitePayload,
} from './socialLogic';

export type SocialClientMessage =
  | { type: 'ping' }
  | {
      type: 'register';
      playerId: string;
      authSecret: string;
      profile: PublicProfileSnapshot;
      knownFriendIds?: string[];
    }
  | {
      type: 'update_profile';
      playerId: string;
      authSecret: string;
      profile: PublicProfileSnapshot;
    }
  | {
      type: 'add_friend';
      playerId: string;
      authSecret: string;
      targetCode: string;
    }
  | {
      type: 'remove_friend';
      playerId: string;
      authSecret: string;
      targetCode: string;
    }
  | {
      type: 'get_friend_profile';
      playerId: string;
      targetCode: string;
    }
  | {
      type: 'send_trade_invite';
      playerId: string;
      authSecret: string;
      targetCode: string;
      roomCode: string;
    }
  | {
      type: 'respond_trade_invite';
      playerId: string;
      authSecret: string;
      inviteId: string;
      targetCode: string;
      roomCode: string;
      accepted: boolean;
    };

export type SocialServerMessage =
  | { type: 'pong' }
  | {
      type: 'registered';
      playerId: string;
      friends: FriendRecord[];
    }
  | {
      type: 'friends_sync';
      friends: FriendRecord[];
    }
  | {
      type: 'friend_added';
      friend: FriendRecord;
    }
  | {
      type: 'friend_removed';
      playerId: string;
    }
  | {
      type: 'friend_presence';
      playerId: string;
      online: boolean;
      lastSeenAt: number;
    }
  | {
      type: 'friend_profile_updated';
      friend: FriendRecord;
    }
  | {
      type: 'incoming_friend_notice';
      notice: IncomingFriendNotice;
    }
  | {
      type: 'trade_invite_received';
      invite: TradeInvitePayload;
    }
  | {
      type: 'trade_invite_status';
      inviteId: string;
      targetCode: string;
      targetName: string;
      roomCode: string;
      status: 'sent' | 'offline' | 'accepted' | 'declined';
    }
  | {
      type: 'social_error';
      errorCode: string;
      message: string;
    };
