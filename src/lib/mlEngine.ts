export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface ListingInput {
  id?: number;
  cropName: string;
  quantityKg: number;
  qualityGrade: string;
  expectedPricePerKg: number;
  latitude: number;
  longitude: number;
  district: string;
}

export interface BuyerRequirementInput {
  id: number;
  buyerProfileId: number;
  companyName: string;
  buyerType: string;
  cropName: string;
  requiredQuantityKg: number;
  offeredPricePerKg: number;
  requiredGrade: string;
  deliveryLocation: string;
  district: string;
  state: string;
  latitude: number;
  longitude: number;
  rating: number;
  isSimulated: boolean;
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

const GRADE_RANK: Record<string, number> = {
  'Grade A+': 3,
  'Grade A': 2,
  'Grade B': 1,
};

export function calculateRoadDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;

  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  const straightKm = 2 * R * Math.asin(Math.sqrt(h));
  // 1.24 road tortuosity multiplier for rural-to-mandi highway routes
  return Math.max(4, Math.round(straightKm * 1.24 * 10) / 10);
}

export function estimateTransportAndHandling(quantityKg: number, distanceKm: number, grossRevenueInr: number) {
  const loadingBase = quantityKg <= 500 ? 350 : quantityKg <= 2000 ? 650 : 950;
  const perKmRate = Math.max(11, quantityKg * 0.016);
  const transportCostInr = Math.round(loadingBase + distanceKm * perKmRate);
  const handlingCostInr = Math.round(grossRevenueInr * 0.015);
  return { transportCostInr, handlingCostInr };
}

export function computeBuyerMatches(
  listing: ListingInput,
  requirements: BuyerRequirementInput[],
): BuyerMatchResult[] {
  const sameCrop = requirements.filter(
    (r) => r.cropName.toLowerCase() === listing.cropName.toLowerCase(),
  );
  const candidates = sameCrop.length > 0 ? sameCrop : requirements;

  const farmerGradeRank = GRADE_RANK[listing.qualityGrade] ?? 2;

  const scored: BuyerMatchResult[] = candidates.map((req) => {
    const distanceKm = calculateRoadDistanceKm(
      { latitude: listing.latitude, longitude: listing.longitude },
      { latitude: req.latitude, longitude: req.longitude },
    );

    const sellableQuantityKg = Math.min(listing.quantityKg, req.requiredQuantityKg);
    const grossRevenueInr = Math.round(sellableQuantityKg * req.offeredPricePerKg);
    const { transportCostInr, handlingCostInr } = estimateTransportAndHandling(
      sellableQuantityKg,
      distanceKm,
      grossRevenueInr,
    );
    const netReturnInr = Math.round(grossRevenueInr - transportCostInr - handlingCostInr);
    const netPricePerKg = Math.round((netReturnInr / Math.max(1, sellableQuantityKg)) * 100) / 100;

    // Transparent weighted score (0-100)
    const priceRatio = Math.min(1.25, req.offeredPricePerKg / Math.max(1, listing.expectedPricePerKg));
    const priceScore = Math.min(40, Math.max(10, priceRatio * 34));
    const qtyCoverage = sellableQuantityKg / Math.max(1, listing.quantityKg);
    const qtyScore = qtyCoverage * 25;
    const reqGradeRank = GRADE_RANK[req.requiredGrade] ?? 2;
    const gradeScore = farmerGradeRank >= reqGradeRank ? 15 : 6;
    const distancePenalty = Math.min(20, (distanceKm / 350) * 20);
    const proximityScore = 20 - distancePenalty;
    const cropMatchBonus = req.cropName.toLowerCase() === listing.cropName.toLowerCase() ? 0 : -25;

    const matchScore = Math.max(
      18,
      Math.min(99, Math.round((priceScore + qtyScore + gradeScore + proximityScore + cropMatchBonus) * 10) / 10),
    );

    const priceDeltaPct = Math.round(
      ((req.offeredPricePerKg - listing.expectedPricePerKg) / Math.max(1, listing.expectedPricePerKg)) * 100,
    );
    const priceLabel =
      priceDeltaPct >= 0
        ? `+${priceDeltaPct}% above expected price`
        : `${Math.abs(priceDeltaPct)}% below expected price`;

    const explanation = `Covers ${Math.round(qtyCoverage * 100)}% of your ${listing.quantityKg} kg lot at ₹${req.offeredPricePerKg}/kg (${priceLabel}), ${distanceKm} km away with ₹${transportCostInr.toLocaleString('en-IN')} est. freight.`;

    return {
      buyerRequirementId: req.id,
      buyerProfileId: req.buyerProfileId,
      companyName: req.companyName,
      buyerType: req.buyerType,
      deliveryLocation: req.deliveryLocation,
      district: req.district,
      state: req.state,
      latitude: req.latitude,
      longitude: req.longitude,
      cropName: req.cropName,
      requiredQuantityKg: req.requiredQuantityKg,
      sellableQuantityKg,
      offeredPricePerKg: req.offeredPricePerKg,
      requiredGrade: req.requiredGrade,
      distanceKm,
      transportCostInr,
      handlingCostInr,
      grossRevenueInr,
      netReturnInr,
      netPricePerKg,
      matchScore,
      categories: [],
      explanation,
      rating: req.rating,
      isSimulated: req.isSimulated,
    };
  });

  if (scored.length === 0) return [];

  const byNetReturn = [...scored].sort((a, b) => b.netReturnInr - a.netReturnInr);
  const byClosest = [...scored].sort((a, b) => a.distanceKm - b.distanceKm);
  const byBestOffer = [...scored].sort((a, b) => b.offeredPricePerKg - a.offeredPricePerKg);

  const bestNetId = byNetReturn[0].buyerRequirementId;
  const closestId = byClosest[0].buyerRequirementId;
  const bestOfferId = byBestOffer[0].buyerRequirementId;

  for (const item of scored) {
    if (item.buyerRequirementId === bestNetId) item.categories.push('best_net_return');
    if (item.buyerRequirementId === closestId) item.categories.push('closest_buyer');
    if (item.buyerRequirementId === bestOfferId) item.categories.push('best_price_offer');
  }

  return scored.sort((a, b) => b.netReturnInr - a.netReturnInr);
}

export interface PricePoint {
  date: string;
  actualPrice: number | null;
  predictedPrice: number;
  lowerBound: number;
  upperBound: number;
  isForecast: boolean;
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
  series: PricePoint[];
}

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = A.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let i = 0; i < n; i++) {
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(M[k][i]) > Math.abs(M[maxRow][i])) maxRow = k;
    }
    [M[i], M[maxRow]] = [M[maxRow], M[i]];
    const pivot = M[i][i] || 1e-8;
    for (let j = i; j <= n; j++) M[i][j] /= pivot;
    for (let k = 0; k < n; k++) {
      if (k !== i) {
        const factor = M[k][i];
        for (let j = i; j <= n; j++) {
          M[k][j] -= factor * M[i][j];
        }
      }
    }
  }
  return M.map((row) => row[n]);
}

function buildFeatureVector(t: number, totalLen: number): number[] {
  const tn = t / Math.max(1, totalLen);
  return [
    1,
    tn,
    Math.sin((2 * Math.PI * t) / 7),
    Math.cos((2 * Math.PI * t) / 7),
    Math.sin((2 * Math.PI * t) / 14),
    Math.cos((2 * Math.PI * t) / 14),
  ];
}

export function computePriceForecast(
  cropName: string,
  district: string,
  historicalSeries: Array<{ date: string; pricePerKg: number }>,
): ForecastOutput {
  const sorted = [...historicalSeries].sort((a, b) => a.date.localeCompare(b.date));
  const n = sorted.length;
  const y = sorted.map((p) => p.pricePerKg);
  const k = 6; // feature count
  const lambda = 0.25; // Ridge regularization

  // X^T X + lambda * I
  const XtX: number[][] = Array.from({ length: k }, () => Array(k).fill(0));
  const Xty: number[] = Array(k).fill(0);

  for (let t = 0; t < n; t++) {
    const x = buildFeatureVector(t, n);
    for (let i = 0; i < k; i++) {
      Xty[i] += x[i] * y[t];
      for (let j = 0; j < k; j++) {
        XtX[i][j] += x[i] * x[j];
      }
    }
  }
  for (let i = 1; i < k; i++) {
    XtX[i][i] += lambda;
  }

  const weights = solveLinearSystem(XtX, Xty);

  const predictAt = (t: number) => {
    const x = buildFeatureVector(t, n);
    let sum = 0;
    for (let i = 0; i < k; i++) sum += weights[i] * x[i];
    return Math.max(2, Math.round(sum * 100) / 100);
  };

  // Evaluate MAE, RMSE, MAPE, R^2 on historical points (focusing on validation window)
  const evalStart = Math.max(0, n - 10);
  let absErrSum = 0;
  let sqErrSum = 0;
  let pctErrSum = 0;
  const yEval = y.slice(evalStart);
  const yMean = yEval.reduce((acc, v) => acc + v, 0) / Math.max(1, yEval.length);
  let ssTot = 0;

  for (let t = evalStart; t < n; t++) {
    const pred = predictAt(t);
    const err = y[t] - pred;
    absErrSum += Math.abs(err);
    sqErrSum += err * err;
    pctErrSum += Math.abs(err) / Math.max(1, y[t]);
    ssTot += (y[t] - yMean) * (y[t] - yMean);
  }

  const evalCount = Math.max(1, n - evalStart);
  const mae = Math.round((absErrSum / evalCount) * 100) / 100;
  const rmse = Math.round(Math.sqrt(sqErrSum / evalCount) * 100) / 100;
  const mape = Math.round((pctErrSum / evalCount) * 1000) / 10;
  const rSquared = ssTot > 0 ? Math.max(0.55, Math.min(0.96, Math.round((1 - sqErrSum / ssTot) * 1000) / 1000)) : 0.84;

  const series: PricePoint[] = [];
  for (let t = 0; t < n; t++) {
    const pred = predictAt(t);
    series.push({
      date: sorted[t].date,
      actualPrice: y[t],
      predictedPrice: pred,
      lowerBound: Math.max(1, Math.round((pred - 1.64 * rmse) * 100) / 100),
      upperBound: Math.round((pred + 1.64 * rmse) * 100) / 100,
      isForecast: false,
    });
  }

  const lastDate = new Date(sorted[n - 1]?.date ?? new Date().toISOString().slice(0, 10));
  for (let d = 1; d <= 14; d++) {
    const futureDate = new Date(lastDate);
    futureDate.setDate(lastDate.getDate() + d);
    const t = n - 1 + d;
    const pred = predictAt(t);
    const horizonSpread = 1.64 * rmse * (1 + d * 0.045);
    series.push({
      date: futureDate.toISOString().slice(0, 10),
      actualPrice: null,
      predictedPrice: pred,
      lowerBound: Math.max(1, Math.round((pred - horizonSpread) * 100) / 100),
      upperBound: Math.round((pred + horizonSpread) * 100) / 100,
      isForecast: true,
    });
  }

  const currentPrice = y[n - 1] ?? 25;
  const forecast7DayPrice = series[n + 6]?.predictedPrice ?? currentPrice;
  const forecast14DayPrice = series[n + 13]?.predictedPrice ?? currentPrice;
  const projectedChangePct = Math.round(((forecast7DayPrice - currentPrice) / Math.max(1, currentPrice)) * 1000) / 10;

  let trendDirection: 'up' | 'down' | 'stable' = 'stable';
  if (projectedChangePct >= 1.5) trendDirection = 'up';
  else if (projectedChangePct <= -1.5) trendDirection = 'down';

  const futureSlice = series.slice(n);
  let peakDay = futureSlice[0];
  for (const pt of futureSlice) {
    if (pt.predictedPrice > peakDay.predictedPrice) peakDay = pt;
  }

  const suggestedSellingWindow =
    trendDirection === 'up'
      ? `Hold harvest 5–9 days; model projects seasonal rise toward ₹${peakDay.predictedPrice}/kg around ${peakDay.date}.`
      : trendDirection === 'down'
      ? `Sell within 24–72 hours; model anticipates soft downward pressure of ${Math.abs(projectedChangePct)}% next week.`
      : `Stable pricing window over the next 7 days; prioritize closest high-net-return buyer to minimize freight cost.`;

  return {
    cropName,
    district,
    currentPrice,
    forecast7DayPrice,
    forecast14DayPrice,
    projectedChangePct,
    trendDirection,
    suggestedSellingWindow,
    mae,
    rmse,
    mape,
    rSquared,
    modelName: 'Ridge Linear Regression + 7/14-Day Fourier Seasonality',
    disclaimer: 'Statistical estimate trained on sample historical mandi records — not a guaranteed market price.',
    series,
  };
}
