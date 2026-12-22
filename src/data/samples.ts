export interface SampleProduceItem {
  id: string;
  label: string;
  subtitle: string;
  fileName: string;
  imageUrl: string;
  expectedHint: 'Fresh sample' | 'Spoiled sample';
}

export const HERO_IMAGE_URL = '/src/assets/images/hero_fresh_produce_1797962727387.jpg';

export const SAMPLE_PRODUCE_ITEMS: SampleProduceItem[] = [
  {
    id: 'sample-apple',
    label: 'Honeycrisp Apples',
    subtitle: 'Firm glossy skin, natural leaf',
    fileName: 'honeycrisp_apples.jpg',
    imageUrl: '/src/assets/images/sample_fresh_apple_1797962727693.jpg',
    expectedHint: 'Fresh sample',
  },
  {
    id: 'sample-banana',
    label: 'Overripe Bananas',
    subtitle: 'Heavy browning & soft lesions',
    fileName: 'spoiled_bananas.jpg',
    imageUrl: '/src/assets/images/sample_rotten_banana_1797962728308.jpg',
    expectedHint: 'Spoiled sample',
  },
  {
    id: 'sample-broccoli',
    label: 'Broccoli Crown',
    subtitle: 'Tight dense emerald florets',
    fileName: 'fresh_broccoli.jpg',
    imageUrl: '/src/assets/images/sample_fresh_broccoli_1797962725979.jpg',
    expectedHint: 'Fresh sample',
  },
  {
    id: 'sample-tomato',
    label: 'Spoiled Tomatoes',
    subtitle: 'Wrinkled skin & visible mold',
    fileName: 'rotten_tomatoes.jpg',
    imageUrl: '/src/assets/images/sample_rotten_tomato_1797962728399.jpg',
    expectedHint: 'Spoiled sample',
  },
  {
    id: 'sample-strawberry',
    label: 'Fresh Strawberries',
    subtitle: 'Vibrant red with green calyx',
    fileName: 'fresh_strawberries.jpg',
    imageUrl: '/src/assets/images/sample_fresh_strawberry_1797962728332.jpg',
    expectedHint: 'Fresh sample',
  },
];
