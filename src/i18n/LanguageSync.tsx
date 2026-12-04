import { useCallback, useEffect, useRef } from 'react';

import { updateProfile } from '@/api/endpoints';
import { useStore } from '@/state/store';

import { isLang, useI18n, type Lang } from './index';

/**
 * The language follows the person, as on the website (AuthContext.tsx): the account's saved
 * choice (users.language) is applied once when they sign in, so it carries to a new phone.
 * Renders nothing; mounted once inside the store.
 */
export function LanguageSync() {
  const { state, usingApi } = useStore();
  const { lang, setLang } = useI18n();
  const userId = usingApi && state.signedIn ? state.user.id : '';
  const applied = useRef('');
  const saved = state.user.language;

  useEffect(() => {
    if (!userId || applied.current === userId) return;
    // The account answers after sign-in; wait for it rather than marking this user done early.
    if (saved === undefined) return;
    applied.current = userId;
    if (isLang(saved) && saved !== lang) setLang(saved);
    // Only on a change of person, as the website: a later pick here is not undone.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, saved]);

  return null;
}

/**
 * Picking a language on Account -> Language: switch now, keep it on the phone, and save it to the
 * account when signed in (best effort; the phone keeps it anyway), as the website does.
 */
export function usePickLanguage(): (lang: Lang) => void {
  const { state, usingApi, setUser } = useStore();
  const { setLang } = useI18n();
  const signedIn = usingApi && state.signedIn;
  return useCallback(
    (next: Lang) => {
      setLang(next);
      if (!signedIn) return;
      setUser({ language: next });
      void updateProfile({ language: next }).catch(() => {});
    },
    [setLang, signedIn, setUser]
  );
}
