export type AppRole = 'user' | 'taskmaster' | 'admin';
export type AttemptStatus = 'in_progress' | 'completed' | 'abandoned';
export type CompletionMode = 'web' | 'goober' | 'together';
export type FriendshipStatus = 'pending' | 'accepted' | 'declined';
export type ObjectivePref = 'favorite' | 'hidden';

export type Profile = {
  id: string;
  username: string;
  display_name: string;
  avatar_emoji: string;
  avatar_path: string | null;
  role: AppRole;
  created_at: string;
};

export type ProfileSummary = Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_path'>;

export type ManagedUser = Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_path' | 'role' | 'created_at'> & {
  email: string | null;
};

export type ChallengeStatus = 'pending' | 'accepted' | 'dismissed';

export type Challenge = {
  id: string;
  challenger_id: string;
  challengee_id: string;
  objective_id: string;
  status: ChallengeStatus;
  created_at: string;
  responded_at: string | null;
};

export type Category = {
  slug: string;
  name: string;
  emoji: string;
  sort_order: number;
};

export type Objective = {
  id: string;
  title: string;
  description: string;
  category: string;
  base_points: number;
  is_active: boolean;
  created_at: string;
};

export type Attempt = {
  id: string;
  user_id: string;
  objective_id: string;
  status: AttemptStatus;
  together_requested: boolean;
  started_at: string;
  completed_at: string | null;
  abandoned_at: string | null;
  last_activity_at: string;
  scanner_id: string | null;
  completion_mode: CompletionMode | null;
  doer_points: number | null;
  scanner_points: number | null;
  photo_path: string | null;
};

export type AttemptWithDetails = Attempt & {
  objective: Objective & { category_info: Category | null };
  doer: ProfileSummary | null;
  scanner: ProfileSummary | null;
};

export type ProfileStats = {
  total_points: number;
  completed_count: number;
  scans_count: number;
  top_category: string | null;
  top_category_name: string | null;
  top_category_emoji: string | null;
  connections_count: number;
  friends_count: number;
};

export type FriendRow = {
  user_id: string;
  username: string;
  display_name: string;
  avatar_path: string | null;
  status: FriendshipStatus;
  requested_by_me: boolean;
  total_points: number | null;
  completed_count: number | null;
  top_category_name: string | null;
  top_category_emoji: string | null;
  connections_count: number | null;
};

export type Friendship = {
  user_low: string;
  user_high: string;
  requested_by: string;
  status: FriendshipStatus;
};

export type PublicAttempt = {
  attempt_id: string;
  doer_id: string;
  doer_display_name: string;
  doer_avatar_path: string | null;
  objective_title: string;
  objective_description: string;
  category_name: string;
  category_emoji: string;
  base_points: number;
  together_requested: boolean;
  is_expired: boolean;
};

export type CompletionResult = {
  attempt_id: string;
  doer_id: string;
  scanner_id: string | null;
  mode: CompletionMode;
  doer_points: number;
  scanner_points: number;
};

export type ScoringConfig = {
  goober_doer_multiplier: number;
  scanner_multiplier: number;
  together_multiplier: number;
  token_ttl_minutes: number;
  pair_cooldown_hours: number;
};
