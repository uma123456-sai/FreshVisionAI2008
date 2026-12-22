export type FreshnessStatus = 'Fresh' | 'Rotten';

export type ProduceCategory = 'Fruit' | 'Vegetable' | 'Other';

export type ExpiryRiskLevel = 'Low' | 'Moderate' | 'High' | 'Expired';

export type PageId =
  | 'home'
  | 'dashboard'
  | 'inspect'
  | 'history'
  | 'analytics'
  | 'reports'
  | 'about';

export interface VisualCue {
  label: string;
  finding: string;
  impact: 'positive' | 'negative' | 'neutral';
}

export interface AttentionRegion {
  /** Normalized horizontal center coordinate (0 to 1) */
  x: number;
  /** Normalized vertical center coordinate (0 to 1) */
  y: number;
  /** Normalized Gaussian radius (0.06 to 0.45) */
  radius: number;
  /** Normalized activation weight (0.1 to 1.0) */
  intensity: number;
  label: string;
  type: 'fresh' | 'spoilage' | 'structure';
}

export interface ExpiryEstimate {
  /** Percentage of shelf life consumed / spoilage progression (0 to 100) */
  expiryRatePercent: number;
  riskLevel: ExpiryRiskLevel;
  remainingDaysRoomTemp: string;
  remainingDaysRefrigerated: string;
  spoilageVelocity: string;
  recommendedAction: string;
  storageTips: string[];
}

export interface MicronutrientItem {
  name: string;
  amount: string;
  dailyValuePercent: number;
}

export interface HealthBenefitItem {
  title: string;
  description: string;
}

export interface NutritionProfile {
  servingBasis: string;
  calories: number;
  waterPercent: number;
  carbsG: number;
  fiberG: number;
  sugarG: number;
  proteinG: number;
  fatG: number;
  glycemicIndex: string;
  vitaminsAndMinerals: MicronutrientItem[];
  healthBenefits: HealthBenefitItem[];
  safetyNote: string;
}

export interface InspectionRecord {
  id: string;
  imageName: string;
  imageDataUrl: string;
  produceName: string;
  category: ProduceCategory;
  scientificName: string;
  status: FreshnessStatus;
  confidence: number;
  freshnessSummary: string;
  visualCues: VisualCue[];
  attentionRegions: AttentionRegion[];
  expiry: ExpiryEstimate;
  nutrition: NutritionProfile;
  modelEngine: string;
  inspectedAt: string;
}

export interface SystemStatus {
  aiConfigured: boolean;
  engineLabel: string;
  referenceModel: string;
  totalRecords: number;
}
