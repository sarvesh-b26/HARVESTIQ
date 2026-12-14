export type UserRole = 'farmer' | 'buyer' | 'admin';

export type AppPage =
  | 'landing'
  | 'login'
  | 'register'
  | 'farmer-dashboard'
  | 'crops'
  | 'add-crop'
  | 'buyer-matching'
  | 'price-prediction'
  | 'agribot'
  | 'agrivoice'
  | 'collective-selling'
  | 'market-explorer'
  | 'notifications'
  | 'profile'
  | 'buyer-dashboard'
  | 'buyer-requirements'
  | 'admin-dashboard'
  | 'evaluation';

export interface KarnatakaTalukItem {
  id: number;
  districtId: number;
  name: string;
  isDistrictHq: boolean;
}

export interface DistrictPrimaryCropItem {
  cropId: number;
  name: string;
  category: string;
  season: string;
  isPrimary: boolean;
}

export interface KarnatakaDistrictItem {
  id: number;
  name: string;
  division: string;
  agroClimaticZone: string;
  latitude: number;
  longitude: number;
  taluks: KarnatakaTalukItem[];
  primaryCrops: DistrictPrimaryCropItem[];
}

export interface DistrictCropItem {
  id: number;
  districtId: number;
  cropId: number;
  season: string;
  isPrimary: boolean;
}

export interface UserRecord {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  phone: string;
  location: string;
  state: string;
  district: string;
  taluk?: string | null;
  farmSizeAcres?: number | null;
  preferredCrops?: string[];
  createdAt?: string;
}

export interface CropCatalogItem {
  id: number;
  name: string;
  category: string;
  unit: string;
  baseMspInr: number;
  shelfLifeDays: number;
  description: string;
  imageUrl: string;
}

export interface MarketItem {
  id: number;
  name: string;
  marketType: string;
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  dailyVolumeTons: number;
  facilities: string[];
}

export interface MarketPriceRecord {
  id: number;
  marketId: number;
  cropId: number | null;
  cropName: string;
  pricePerKg: number;
  minPricePerKg: number;
  maxPricePerKg: number;
  demandIndex: number;
  recordedDate: string;
  sourceLabel: string;
}

export interface BuyerProfileItem {
  id: number;
  userId: number;
  companyName: string;
  buyerType: string;
  location: string;
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  rating: number;
  verified: boolean;
  isSimulated: boolean;
}

export interface BuyerRequirementItem {
  id: number;
  buyerProfileId: number;
  companyName: string;
  buyerType: string;
  rating: number;
  cropName: string;
  category: string;
  requiredQuantityKg: number;
  offeredPricePerKg: number;
  requiredGrade: string;
  deliveryLocation: string;
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  status: string;
  isSimulated: boolean;
  createdAt: string;
}

export interface CropListingItem {
  id: number;
  farmerUserId: number;
  farmerName: string;
  farmerPhone?: string;
  cropId: number | null;
  cropName: string;
  category: string;
  quantityKg: number;
  qualityGrade: string;
  harvestDate: string;
  expectedPricePerKg: number;
  farmLocation: string;
  district: string;
  taluk?: string | null;
  state: string;
  latitude: number;
  longitude: number;
  imageUrls: string[];
  aiConfidence: number | null;
  aiObservations: string | null;
  description: string;
  status: string;
  createdAt: string;
}

export interface BuyerOfferItem {
  id: number;
  listingId: number;
  buyerProfileId: number;
  buyerName: string;
  buyerType: string;
  cropName: string;
  farmerUserId: number | null;
  offeredPricePerKg: number;
  quantityKg: number;
  transportSupport: boolean;
  message: string;
  status: string;
  isSimulated: boolean;
  createdAt: string;
}

export interface GroupMemberItem {
  id: number;
  groupId: number;
  userId: number;
  farmerName: string;
  contributedKg: number;
  joinedAt: string;
}

export interface SellingGroupItem {
  id: number;
  name: string;
  cropName: string;
  district: string;
  state: string;
  targetQuantityKg: number;
  targetPricePerKg: number;
  currentQuantityKg: number;
  creatorUserId: number;
  status: string;
  members: GroupMemberItem[];
}

export interface NotificationItem {
  id: number;
  userId: number;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface BuyerMatchResult {
  buyerRequirementId: number;
  buyerProfileId: number;
  companyName: string;
  buyerType: string;
  deliveryLocation: string;
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  cropName: string;
  requiredQuantityKg: number;
  sellableQuantityKg: number;
  offeredPricePerKg: number;
  requiredGrade: string;
  distanceKm: number;
  transportCostInr: number;
  handlingCostInr: number;
  grossRevenueInr: number;
  netReturnInr: number;
  netPricePerKg: number;
  matchScore: number;
  categories: Array<'best_net_return' | 'closest_buyer' | 'best_price_offer'>;
  explanation: string;
  rating: number;
  isSimulated: boolean;
}

export interface ForecastOutput {
  cropName: string;
  district: string;
  currentPrice: number;
  forecast7DayPrice: number;
  forecast14DayPrice: number;
  projectedChangePct: number;
  trendDirection: 'up' | 'down' | 'stable';
  suggestedSellingWindow: string;
  mae: number;
  rmse: number;
  mape: number;
  rSquared: number;
  modelName: string;
  disclaimer: string;
  series: Array<{
    date: string;
    actualPrice: number | null;
    predictedPrice: number;
    lowerBound: number;
    upperBound: number;
    isForecast: boolean;
  }>;
}

export interface BootstrapPayload {
  currentUser: UserRecord | null;
  crops: CropCatalogItem[];
  districts: KarnatakaDistrictItem[];
  taluks: KarnatakaTalukItem[];
  districtCrops: DistrictCropItem[];
  markets: MarketItem[];
  marketPrices: MarketPriceRecord[];
  buyerProfiles: BuyerProfileItem[];
  buyerRequirements: BuyerRequirementItem[];
  listings: CropListingItem[];
  offers: BuyerOfferItem[];
  sellingGroups: SellingGroupItem[];
  notifications: NotificationItem[];
  users: UserRecord[];
}
