import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';

import { supabase } from './supabase';
import type { Attempt } from './types';

const BUCKET = 'attempt-photos';
const URL_TTL_SECONDS = 60 * 60;
const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
};

/** Lets the doer take or pick a square photo, uploads it and attaches it. Resolves to null if they cancel. */
export async function addAttemptPhoto(attempt: Pick<Attempt, 'id' | 'user_id' | 'photo_path'>, source: 'camera' | 'library') {
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.6 };
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) throw new Error('Camera access is off. Turn it on in Settings, or choose a photo instead.');
  }
  const picked = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (picked.canceled || !picked.assets[0]) return null;

  const asset = picked.assets[0];
  const contentType = asset.mimeType && EXTENSIONS[asset.mimeType] ? asset.mimeType : 'image/jpeg';
  const path = `${attempt.user_id}/${attempt.id}.${EXTENSIONS[contentType]}`;
  const body = await (await fetch(asset.uri)).arrayBuffer();

  const upload = await supabase.storage.from(BUCKET).upload(path, body, { contentType, upsert: true });
  if (upload.error) throw new Error(upload.error.message);
  if (attempt.photo_path && attempt.photo_path !== path) await supabase.storage.from(BUCKET).remove([attempt.photo_path]);

  const { error } = await supabase.rpc('set_attempt_photo', { p_attempt_id: attempt.id, p_path: path });
  if (error) throw new Error(error.message);
  return path;
}

export async function removeAttemptPhoto(attempt: Pick<Attempt, 'id' | 'photo_path'>) {
  const { error } = await supabase.rpc('set_attempt_photo', { p_attempt_id: attempt.id, p_path: null });
  if (error) throw new Error(error.message);
  if (attempt.photo_path) await supabase.storage.from(BUCKET).remove([attempt.photo_path]);
}

/** Short-lived URLs for private photos, keyed by path. Paths the caller can't read are left out. */
export async function photoUrls(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, URL_TTL_SECONDS);
  if (error) throw new Error(error.message);
  const urls: Record<string, string> = {};
  for (const d of data) if (d.path && d.signedUrl) urls[d.path] = d.signedUrl;
  return urls;
}

export function usePhotoUrl(path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!path) {
      setUrl(null);
      return;
    }
    photoUrls([path])
      .then((urls) => !cancelled && setUrl(urls[path] ?? null))
      .catch(() => !cancelled && setUrl(null));
    return () => {
      cancelled = true;
    };
  }, [path]);
  return url;
}
