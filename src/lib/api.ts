import { photoUrls } from './photos';
import { supabase } from './supabase';
import type {
  AppRole,
  Attempt,
  AttemptWithDetails,
  Category,
  Challenge,
  CompletionResult,
  FriendRow,
  Friendship,
  ManagedUser,
  Objective,
  ObjectivePref,
  Profile,
  ProfileStats,
  ProfileSummary,
  PublicAttempt,
  ScoringConfig,
} from './types';

type Result<T> = { data: T | null; error: { message: string } | null };

function unwrap<T>({ data, error }: Result<T>): T {
  if (error) throw new Error(error.message);
  return data as T;
}

const ATTEMPT_DETAILS = `
  *,
  objective:objectives (*, category_info:categories (*)),
  doer:profiles!attempts_user_id_fkey (id, username, display_name, avatar_path),
  scanner:profiles!attempts_scanner_id_fkey (id, username, display_name, avatar_path)
`;

// Profiles

export async function getProfile(id: string) {
  return unwrap<Profile>(await supabase.from('profiles').select('*').eq('id', id).single());
}

export async function updateProfile(id: string, patch: Partial<Pick<Profile, 'display_name' | 'username'>>) {
  return unwrap<Profile>(await supabase.from('profiles').update(patch).eq('id', id).select('*').single());
}

export async function getStats(userId: string) {
  const rows = unwrap<ProfileStats[]>(await supabase.rpc('get_profile_stats', { p_user: userId }));
  return rows[0];
}

// Objectives and preferences

export async function listCategories() {
  return unwrap<Category[]>(await supabase.from('categories').select('*').order('sort_order'));
}

export async function listObjectives() {
  return unwrap<Objective[]>(await supabase.from('objectives').select('*').order('created_at', { ascending: false }));
}

export async function getObjective(id: string) {
  return unwrap<Objective>(await supabase.from('objectives').select('*').eq('id', id).single());
}

export type Preferences = {
  objectives: Record<string, ObjectivePref>;
  categories: string[];
};

export async function getPreferences(): Promise<Preferences> {
  const [objectivePrefs, categoryPrefs] = await Promise.all([
    supabase.from('objective_preferences').select('objective_id, preference'),
    supabase.from('category_preferences').select('category'),
  ]);
  const objectives: Record<string, ObjectivePref> = {};
  for (const row of unwrap<{ objective_id: string; preference: ObjectivePref }[]>(objectivePrefs)) {
    objectives[row.objective_id] = row.preference;
  }
  return {
    objectives,
    categories: unwrap<{ category: string }[]>(categoryPrefs).map((row) => row.category),
  };
}

export async function setObjectivePreference(userId: string, objectiveId: string, preference: ObjectivePref | null) {
  if (preference === null) {
    unwrap(await supabase.from('objective_preferences').delete().eq('user_id', userId).eq('objective_id', objectiveId));
  } else {
    unwrap(
      await supabase
        .from('objective_preferences')
        .upsert({ user_id: userId, objective_id: objectiveId, preference }),
    );
  }
}

export async function setCategoryPreference(userId: string, category: string, preferred: boolean) {
  if (preferred) {
    // Users may insert and delete these rows but not update them, so a plain upsert is refused.
    unwrap(await supabase.from('category_preferences').upsert({ user_id: userId, category }, { ignoreDuplicates: true }));
  } else {
    unwrap(await supabase.from('category_preferences').delete().eq('user_id', userId).eq('category', category));
  }
}

// Attempts (doer side)

export async function startObjective(objectiveId: string) {
  return unwrap<Attempt>(await supabase.rpc('start_objective', { p_objective_id: objectiveId }));
}

export async function getCurrentAttempt(userId: string) {
  return unwrap<AttemptWithDetails | null>(
    await supabase
      .from('attempts')
      .select(ATTEMPT_DETAILS)
      .eq('user_id', userId)
      .eq('status', 'in_progress')
      .maybeSingle(),
  );
}

export async function getAttempt(id: string) {
  return unwrap<AttemptWithDetails>(await supabase.from('attempts').select(ATTEMPT_DETAILS).eq('id', id).single());
}

export async function getAttemptQr(attemptId: string) {
  const rows = unwrap<{ token: string; expires_at: string }[]>(
    await supabase.rpc('get_attempt_qr', { p_attempt_id: attemptId }),
  );
  return rows[0];
}

export async function setAttemptTogether(attemptId: string, together: boolean) {
  return unwrap<Attempt>(await supabase.rpc('set_attempt_together', { p_attempt_id: attemptId, p_together: together }));
}

export async function abandonAttempt(attemptId: string) {
  return unwrap<Attempt>(await supabase.rpc('abandon_attempt', { p_attempt_id: attemptId }));
}

// Scanning

export async function getPublicAttempt(token: string) {
  const rows = unwrap<PublicAttempt[]>(await supabase.rpc('get_attempt_public', { p_token: token }));
  return rows[0] ?? null;
}

export async function completeAsGoober(token: string, together: boolean) {
  return unwrap<CompletionResult>(
    await supabase.rpc('complete_attempt_as_goober', { p_token: token, p_together: together }),
  );
}

export async function completeAsGuest(token: string) {
  return unwrap<CompletionResult>(await supabase.rpc('complete_attempt_as_guest', { p_token: token }));
}

// Feed and history

export async function getFeed(limit = 50) {
  return unwrap<AttemptWithDetails[]>(
    await supabase
      .from('attempts')
      .select(ATTEMPT_DETAILS)
      .neq('status', 'abandoned')
      .order('last_activity_at', { ascending: false })
      .limit(limit),
  );
}

export async function getHistory(userId: string) {
  return unwrap<AttemptWithDetails[]>(
    await supabase
      .from('attempts')
      .select(ATTEMPT_DETAILS)
      .or(`user_id.eq.${userId},scanner_id.eq.${userId}`)
      .neq('status', 'in_progress')
      .order('last_activity_at', { ascending: false })
      .limit(200),
  );
}

/** Latest completion of an objective by each accepted friend, newest first. */
export async function getFriendCompletions(objectiveId: string) {
  const friendIds = (await getFriends()).filter((f) => f.status === 'accepted').map((f) => f.user_id);
  if (!friendIds.length) return [];
  const rows = unwrap<AttemptWithDetails[]>(
    await supabase
      .from('attempts')
      .select(ATTEMPT_DETAILS)
      .eq('objective_id', objectiveId)
      .eq('status', 'completed')
      .in('user_id', friendIds)
      .order('completed_at', { ascending: false }),
  );
  const seen = new Set<string>();
  const latest = rows.filter((a) => !seen.has(a.user_id) && seen.add(a.user_id));
  const urls = await photoUrls(latest.flatMap((a) => (a.photo_path ? [a.photo_path] : []))).catch(() => ({}) as Record<string, string>);
  return latest.map((a) => ({ ...a, photo_url: a.photo_path ? (urls[a.photo_path] ?? null) : null }));
}

/**
 * Changes whenever the user completes or drops an objective or waives a challenge: the
 * events that should give them a fresh objective mix.
 */
export async function getMixEpoch(userId: string) {
  const [attempts, waived] = await Promise.all([
    supabase.from('attempts').select('id', { count: 'exact', head: true }).eq('user_id', userId).in('status', ['completed', 'abandoned']),
    supabase.from('challenges').select('id', { count: 'exact', head: true }).eq('challengee_id', userId).eq('status', 'dismissed'),
  ]);
  if (attempts.error) throw new Error(attempts.error.message);
  if (waived.error) throw new Error(waived.error.message);
  return `${attempts.count ?? 0}:${waived.count ?? 0}`;
}

// Challenges

export type IncomingChallenge = Challenge & { challenger: ProfileSummary | null; objective: Objective | null };

export async function getIncomingChallenges(userId: string) {
  return unwrap<IncomingChallenge[]>(
    await supabase
      .from('challenges')
      .select('*, challenger:profiles!challenges_challenger_id_fkey (id, username, display_name, avatar_path), objective:objectives (*)')
      .eq('challengee_id', userId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false }),
  );
}

/**
 * Challenges from one person that this user hasn't waived or completed yet, whether or not
 * they've taken them on. Completing the objective after the challenge was sent closes it.
 */
export async function getOpenChallengesFrom(userId: string, challengerId: string) {
  const challenges = unwrap<IncomingChallenge[]>(
    await supabase
      .from('challenges')
      .select('*, challenger:profiles!challenges_challenger_id_fkey (id, username, display_name, avatar_path), objective:objectives (*)')
      .eq('challengee_id', userId)
      .eq('challenger_id', challengerId)
      .in('status', ['pending', 'accepted'])
      .order('created_at', { ascending: false }),
  );
  if (!challenges.length) return [];
  const completions = unwrap<Pick<Attempt, 'objective_id' | 'completed_at'>[]>(
    await supabase
      .from('attempts')
      .select('objective_id, completed_at')
      .eq('user_id', userId)
      .eq('status', 'completed')
      .in('objective_id', [...new Set(challenges.map((c) => c.objective_id))]),
  );
  return challenges.filter(
    (c) => !completions.some((a) => a.objective_id === c.objective_id && a.completed_at && a.completed_at > c.created_at),
  );
}

/** Friends this user has an open challenge with for one objective. */
export async function getSentChallengeIds(userId: string, objectiveId: string) {
  const rows = unwrap<Pick<Challenge, 'challengee_id'>[]>(
    await supabase
      .from('challenges')
      .select('challengee_id')
      .eq('challenger_id', userId)
      .eq('objective_id', objectiveId)
      .eq('status', 'pending'),
  );
  return new Set(rows.map((r) => r.challengee_id));
}

export async function sendChallenge(friendId: string, objectiveId: string) {
  return unwrap<Challenge>(await supabase.rpc('send_challenge', { p_friend: friendId, p_objective_id: objectiveId }));
}

export async function respondChallenge(challengeId: string, accept: boolean) {
  return unwrap<Challenge>(await supabase.rpc('respond_challenge', { p_challenge_id: challengeId, p_accept: accept }));
}

/** Open challenges plus incoming friend requests: what the friends button flags. */
export async function getFriendsNotificationCount(userId: string) {
  const [challenges, friends] = await Promise.all([
    supabase.from('challenges').select('id', { count: 'exact', head: true }).eq('challengee_id', userId).eq('status', 'pending'),
    getFriends(),
  ]);
  if (challenges.error) throw new Error(challenges.error.message);
  return (challenges.count ?? 0) + friends.filter((f) => f.status === 'pending' && !f.requested_by_me).length;
}

// Friends

export async function getFriends() {
  return unwrap<FriendRow[]>(await supabase.rpc('get_friends'));
}

export async function getFriendship(me: string, other: string) {
  const [low, high] = me < other ? [me, other] : [other, me];
  return unwrap<Friendship | null>(
    await supabase.from('friendships').select('*').eq('user_low', low).eq('user_high', high).maybeSingle(),
  );
}

export async function sendFriendRequest(userId: string) {
  return unwrap<Friendship>(await supabase.rpc('send_friend_request', { p_user: userId }));
}

export async function respondFriendRequest(userId: string, accept: boolean) {
  return unwrap<Friendship>(await supabase.rpc('respond_friend_request', { p_user: userId, p_accept: accept }));
}

export async function removeFriend(userId: string) {
  unwrap(await supabase.rpc('remove_friend', { p_user: userId }));
}

// Objective management (taskmasters and admins)

export type ObjectiveInput = Pick<Objective, 'title' | 'description' | 'category' | 'base_points' | 'is_active'>;

export async function createObjective(input: ObjectiveInput) {
  return unwrap<Objective>(await supabase.from('objectives').insert(input).select('*').single());
}

export async function updateObjective(id: string, input: Partial<ObjectiveInput>) {
  return unwrap<Objective>(await supabase.from('objectives').update(input).eq('id', id).select('*').single());
}

export async function deleteObjective(id: string) {
  unwrap(await supabase.from('objectives').delete().eq('id', id));
}

// Admin only

export async function createCategory(input: Category) {
  return unwrap<Category>(await supabase.from('categories').insert(input).select('*').single());
}

export async function updateCategory(slug: string, patch: Partial<Omit<Category, 'slug'>>) {
  return unwrap<Category>(await supabase.from('categories').update(patch).eq('slug', slug).select('*').single());
}

export async function deleteCategory(slug: string) {
  unwrap(await supabase.from('categories').delete().eq('slug', slug));
}

export async function listUsers(query: string) {
  return unwrap<ManagedUser[]>(await supabase.rpc('admin_list_users', { p_query: query }));
}

export async function setUserRole(userId: string, role: AppRole) {
  return unwrap<Profile>(await supabase.rpc('set_user_role', { p_user: userId, p_role: role }));
}

export async function getScoringConfig() {
  return unwrap<ScoringConfig>(await supabase.from('scoring_config').select('*').single());
}

export async function updateScoringConfig(patch: Partial<ScoringConfig>) {
  return unwrap<ScoringConfig>(await supabase.from('scoring_config').update(patch).eq('id', true).select('*').single());
}
