import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SaansSaathi — Family & Community Air Copilot',
    short_name: 'SaansSaathi',
    description:
      'Aapki hawa, aapka hisaab. Deterministic Breath Budget, Room Doctor, Impact Receipts, and Mohalla Circles.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FAF8F4',
    theme_color: '#0F6B5E',
    lang: 'en',
  };
}
