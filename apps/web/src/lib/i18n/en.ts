export interface UiDictionary {
  brandName: string;
  tagline: string;
  skipToContent: string;
  navHome: string;
  navPlanner: string;
  navRoomDoctor: string;
  navSwaps: string;
  navEmergency: string;
  navCircles: string;
  navSchool: string;
  heroTitle: string;
  heroSubtitle: string;
  whoBenchmarkNote: string;
  topActionsHeading: string;
  physicsBadge: string;
  changeProfile: string;
  largeText: string;
  highContrast: string;
  deleteData: string;
  voiceAsk: string;
  cigToggleLabel: string;
  statusSafe: string;
  statusWatch: string;
  statusHigh: string;
  statusSevere: string;
  receiptToggle: string;
  bestWindowLabel: string;
  emergencyHeading: string;
}

export const EN_DICT: UiDictionary = {
  brandName: 'SaansSaathi',
  tagline: 'Aapki hawa, aapka hisaab.',
  skipToContent: 'Skip to main content',
  navHome: 'Breath Budget',
  navPlanner: 'Smog Planner',
  navRoomDoctor: 'Room Doctor',
  navSwaps: 'Swaps & Ledgers',
  navEmergency: 'Emergency',
  navCircles: 'Mohalla Circles',
  navSchool: 'School Mode',
  heroTitle: 'Today’s Family Breath Budget',
  heroSubtitle:
    'Deterministic PM2.5 inhaled dose vs WHO 2021 24-hour guideline (15 µg/m³). Every number is physics-calculated, never guessed by AI.',
  whoBenchmarkNote: 'Benchmark: WHO 2021 PM2.5 24h = 15 µg/m³ (Annual = 5 µg/m³)',
  topActionsHeading: 'Top Actions with Impact Receipts',
  physicsBadge: 'Deterministic Physics Engine · 200-sample Monte-Carlo',
  changeProfile: 'Switch Persona / Profile',
  largeText: 'Large Text',
  highContrast: 'High Contrast',
  deleteData: 'Delete My Data',
  voiceAsk: 'Ask SaansSaathi',
  cigToggleLabel: 'Show cigarette analogy (communication aid, not medical claim)',
  statusSafe: 'Safe',
  statusWatch: 'Watch',
  statusHigh: 'High',
  statusSevere: 'Severe',
  receiptToggle: 'Impact Receipt — How calculated',
  bestWindowLabel: 'Best Window-Opening Hours',
  emergencyHeading: 'Severe Smog Action Checklist',
};
