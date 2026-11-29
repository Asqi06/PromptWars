import type { FamilyProfile, RoomProfile } from '@saanssaathi/schemas';

export interface PersonaPreset {
  id: string;
  label: string;
  tagline: string;
  profile: FamilyProfile;
  room: RoomProfile;
}

export const PERSONA_PRESETS: PersonaPreset[] = [
  {
    id: 'sunita',
    label: 'Sunita (34) — Mother in Delhi',
    tagline: '2 kids (Aryan has asthma), 2BHK flat, LPG stove, morning school walk',
    profile: {
      id: 'preset-sunita',
      label: 'Sunita & Family',
      geohash5: 'ttnfu',
      cityLabel: 'New Delhi (NCR)',
      language: 'en',
      commuteMode: 'walk',
      cookingFuel: 'lpg',
      heatingSource: 'none',
      members: [
        {
          id: 'aryan',
          name: 'Aryan (8)',
          ageGroup: 'child',
          sensitivity: { asthma: true, copd: false, pregnant: false },
          defaultMask: 'n95_loose',
        },
        {
          id: 'meera',
          name: 'Meera (5)',
          ageGroup: 'toddler',
          sensitivity: { asthma: false, copd: false, pregnant: false },
          defaultMask: 'none',
        },
        {
          id: 'sunita',
          name: 'Sunita (34)',
          ageGroup: 'adult',
          sensitivity: { asthma: false, copd: false, pregnant: false },
          defaultMask: 'none',
        },
      ],
      routine: [
        {
          id: 'school-walk',
          label: 'Morning school walk',
          startHour: 8,
          endHour: 9,
          environment: 'outdoor',
          activity: 'moderate',
          mask: 'none',
          flexible: true,
        },
        {
          id: 'park-play',
          label: 'Evening play / tuition walk',
          startHour: 17,
          endHour: 18,
          environment: 'outdoor',
          activity: 'light',
          mask: 'none',
          flexible: true,
        },
      ],
    },
    room: {
      name: '2BHK Living + Kids Room',
      areaM2: 24,
      ceilingHeightM: 3,
      leakiness: 'leaky',
      purifierId: 'eureka_150',
      cadrM3h: 200,
      cookingFuel: 'lpg',
      hasExhaustFan: false,
      usesIncenseOrCoil: true,
      windowsOpenHours: [8, 9],
      cookingHours: [8, 19],
    },
  },
  {
    id: 'dadaji',
    label: 'Dadaji (72) — Lucknow (COPD)',
    tagline: 'Voice-first, large text, daytime home alone, high-risk COPD tier',
    profile: {
      id: 'preset-dadaji',
      label: 'Dadaji Home',
      geohash5: 'tu9v5',
      cityLabel: 'Lucknow',
      language: 'hi',
      commuteMode: 'walk',
      cookingFuel: 'lpg',
      heatingSource: 'none',
      members: [
        {
          id: 'dadaji',
          name: 'Dadaji (72)',
          ageGroup: 'elder',
          sensitivity: { asthma: false, copd: true, pregnant: false },
          defaultMask: 'n95_fitted',
        },
      ],
      routine: [
        {
          id: 'morning-walk',
          label: 'Morning park walk',
          startHour: 7,
          endHour: 8,
          environment: 'outdoor',
          activity: 'light',
          mask: 'cloth',
          flexible: true,
        },
      ],
    },
    room: {
      name: 'Dadaji Bedroom',
      areaM2: 16,
      ceilingHeightM: 3,
      leakiness: 'average',
      purifierId: 'mi_4_lite',
      cadrM3h: 360,
      cookingFuel: 'lpg',
      hasExhaustFan: true,
      usesIncenseOrCoil: false,
      windowsOpenHours: [14],
      cookingHours: [12, 19],
    },
  },
  {
    id: 'rakesh',
    label: 'Rakesh — RWA Secretary (Noida)',
    tagline: '400-flat society, car commute, leaf burning & Mohalla Circle lead',
    profile: {
      id: 'preset-rakesh',
      label: 'Rakesh (RWA)',
      geohash5: 'ttng4',
      cityLabel: 'Noida',
      language: 'en',
      commuteMode: 'car',
      cookingFuel: 'induction',
      heatingSource: 'electric',
      members: [
        {
          id: 'rakesh',
          name: 'Rakesh (46)',
          ageGroup: 'adult',
          sensitivity: { asthma: false, copd: false, pregnant: false },
          defaultMask: 'n95_loose',
        },
      ],
      routine: [
        {
          id: 'rwa-round',
          label: 'Society parking inspection',
          startHour: 9,
          endHour: 10,
          environment: 'outdoor',
          activity: 'light',
          mask: 'none',
          flexible: true,
        },
      ],
    },
    room: {
      name: '3BHK Study',
      areaM2: 20,
      ceilingHeightM: 3,
      leakiness: 'tight',
      purifierId: 'coway_150',
      cadrM3h: 303,
      cookingFuel: 'induction',
      hasExhaustFan: true,
      usesIncenseOrCoil: false,
      windowsOpenHours: [13, 14],
      cookingHours: [8, 20],
    },
  },
  {
    id: 'mskaur',
    label: 'Ms. Kaur — School Principal (Patna)',
    tagline: '1,200 students, outdoor assembly & sports Go/Modify/No-Go',
    profile: {
      id: 'preset-mskaur',
      label: 'Ms. Kaur School',
      geohash5: 'tutg4',
      cityLabel: 'Patna',
      language: 'en',
      commuteMode: 'car',
      cookingFuel: 'lpg',
      heatingSource: 'none',
      members: [
        {
          id: 'student-rep',
          name: 'Grade 5 Student',
          ageGroup: 'child',
          sensitivity: { asthma: false, copd: false, pregnant: false },
          defaultMask: 'surgical',
        },
      ],
      routine: [
        {
          id: 'pt-period',
          label: 'Morning assembly & PT',
          startHour: 8,
          endHour: 10,
          environment: 'outdoor',
          activity: 'vigorous',
          mask: 'none',
          flexible: true,
        },
      ],
    },
    room: {
      name: 'Classroom (35 students)',
      areaM2: 45,
      ceilingHeightM: 3.2,
      leakiness: 'leaky',
      purifierId: 'none',
      cadrM3h: 0,
      cookingFuel: 'induction',
      hasExhaustFan: false,
      usesIncenseOrCoil: false,
      windowsOpenHours: [13],
      cookingHours: [],
    },
  },
];

const STORAGE_KEY_PROFILE = 'saanssaathi:profile:v1';
const STORAGE_KEY_ROOM = 'saanssaathi:room:v1';
const STORAGE_KEY_ANON_ID = 'saanssaathi:anon_id:v1';
const STORAGE_KEY_CACHED_PLAN = 'saanssaathi:last_plan:v1';
const STORAGE_KEY_ADOPTED_SWAPS = 'saanssaathi:adopted_swaps:v1';

export function loadAdoptedSwaps(): string[] {
  if (typeof window === 'undefined') return ['lpg_to_induction', 'stop_leaf_burning'];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_ADOPTED_SWAPS);
    if (raw) return JSON.parse(raw) as string[];
  } catch {
    // ignore
  }
  return ['lpg_to_induction', 'stop_leaf_burning'];
}

export function saveAdoptedSwaps(ids: string[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY_ADOPTED_SWAPS, JSON.stringify(ids));
}

export function getAnonymousMemberId(): string {
  if (typeof window === 'undefined') return 'anon-ssr-0001';
  let id = window.localStorage.getItem(STORAGE_KEY_ANON_ID);
  if (!id) {
    id = `anon-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(STORAGE_KEY_ANON_ID, id);
  }
  return id;
}

export function loadStoredProfile(): FamilyProfile {
  if (typeof window === 'undefined') return PERSONA_PRESETS[0]!.profile;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_PROFILE);
    if (raw) return JSON.parse(raw) as FamilyProfile;
  } catch {
    // ignore corrupt storage
  }
  return PERSONA_PRESETS[0]!.profile;
}

export function saveStoredProfile(profile: FamilyProfile): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(profile));
}

export function loadStoredRoom(): RoomProfile {
  if (typeof window === 'undefined') return PERSONA_PRESETS[0]!.room;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_ROOM);
    if (raw) return JSON.parse(raw) as RoomProfile;
  } catch {
    // ignore
  }
  return PERSONA_PRESETS[0]!.room;
}

export function saveStoredRoom(room: RoomProfile): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_KEY_ROOM, JSON.stringify(room));
}

export function saveLastPlanSnapshot(snapshot: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY_CACHED_PLAN, JSON.stringify(snapshot));
  } catch {
    // quota full
  }
}

export function loadLastPlanSnapshot<T>(): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_CACHED_PLAN);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function deleteMyLocalAndCircleData(): Promise<void> {
  if (typeof window === 'undefined') return;
  const anonId = window.localStorage.getItem(STORAGE_KEY_ANON_ID);
  if (anonId) {
    try {
      await fetch('/api/circles', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'delete_my_data', anonymousMemberId: anonId }),
      });
    } catch {
      // Offline deletion still clears local storage
    }
  }
  window.localStorage.removeItem(STORAGE_KEY_PROFILE);
  window.localStorage.removeItem(STORAGE_KEY_ROOM);
  window.localStorage.removeItem(STORAGE_KEY_ANON_ID);
  window.localStorage.removeItem(STORAGE_KEY_CACHED_PLAN);
  window.localStorage.removeItem(STORAGE_KEY_ADOPTED_SWAPS);
}
