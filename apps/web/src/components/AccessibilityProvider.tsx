'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import type { FamilyProfile, Language, RoomProfile } from '@saanssaathi/schemas';
import { getDictionary, getLanguageDir, type UiDictionary } from '@/lib/i18n';
import {
  PERSONA_PRESETS,
  deleteMyLocalAndCircleData,
  loadAdoptedSwaps,
  loadStoredProfile,
  loadStoredRoom,
  saveAdoptedSwaps,
  saveStoredProfile,
  saveStoredRoom,
} from '@/lib/profile-store';

interface AppContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  dict: UiDictionary;
  dir: 'ltr' | 'rtl';
  largeText: boolean;
  setLargeText: (v: boolean) => void;
  highContrast: boolean;
  setHighContrast: (v: boolean) => void;
  profile: FamilyProfile;
  setProfile: (p: FamilyProfile) => void;
  room: RoomProfile;
  setRoom: (r: RoomProfile) => void;
  adoptedSwapIds: string[];
  toggleAdoptedSwap: (id: string) => void;
  applyPreset: (presetId: string) => void;
  deleteAllData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>('en');
  const [largeText, setLargeText] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [profile, setProfileState] = useState<FamilyProfile>(PERSONA_PRESETS[0]!.profile);
  const [room, setRoomState] = useState<RoomProfile>(PERSONA_PRESETS[0]!.room);
  const [adoptedSwapIds, setAdoptedSwapIds] = useState<string[]>([
    'lpg_to_induction',
    'stop_leaf_burning',
  ]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const storedProfile = loadStoredProfile();
      const storedRoom = loadStoredRoom();
      setProfileState(storedProfile);
      setRoomState(storedRoom);
      setLanguageState(storedProfile.language);
      setAdoptedSwapIds(loadAdoptedSwaps());
    });
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((err: unknown) => {
        console.warn('Service worker registration skipped:', String(err));
      });
    }
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const dir = getLanguageDir(language);
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
  }, [language]);

  useEffect(() => {
    document.documentElement.setAttribute('data-large-text', largeText ? 'true' : 'false');
  }, [largeText]);

  useEffect(() => {
    document.documentElement.setAttribute('data-contrast', highContrast ? 'high' : 'normal');
  }, [highContrast]);

  function setLanguage(lang: Language) {
    setLanguageState(lang);
    const updated = { ...profile, language: lang };
    setProfileState(updated);
    saveStoredProfile(updated);
  }

  function setProfile(next: FamilyProfile) {
    setProfileState(next);
    setLanguageState(next.language);
    saveStoredProfile(next);
  }

  function setRoom(next: RoomProfile) {
    setRoomState(next);
    saveStoredRoom(next);
  }

  function toggleAdoptedSwap(id: string) {
    setAdoptedSwapIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveAdoptedSwaps(next);
      return next;
    });
  }

  function applyPreset(presetId: string) {
    const found = PERSONA_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setProfile(found.profile);
    setRoom(found.room);
    if (presetId === 'dadaji') {
      setLargeText(true);
    }
  }

  async function deleteAllData() {
    await deleteMyLocalAndCircleData();
    setProfileState(PERSONA_PRESETS[0]!.profile);
    setRoomState(PERSONA_PRESETS[0]!.room);
    setLanguageState('en');
    setLargeText(false);
    setHighContrast(false);
  }

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        dict: getDictionary(language),
        dir: getLanguageDir(language),
        largeText,
        setLargeText,
        highContrast,
        setHighContrast,
        profile,
        setProfile,
        room,
        setRoom,
        adoptedSwapIds,
        toggleAdoptedSwap,
        applyPreset,
        deleteAllData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AccessibilityProvider');
  return ctx;
}
