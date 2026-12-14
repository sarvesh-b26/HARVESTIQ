import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  buyerOffers,
  buyerProfiles,
  buyerRequirements,
  cropListings,
  crops,
  districtCrops,
  farmerProfiles,
  groupMembers,
  karnatakaDistricts,
  karnatakaTaluks,
  marketPrices,
  markets,
  notifications,
  pricePredictions,
  recommendations,
  sellingGroups,
  users,
} from './schema.ts';
import { COMPREHENSIVE_CROP_SEEDS, KARNATAKA_DISTRICTS } from './karnatakaData.ts';
import { computeBuyerMatches, computePriceForecast } from '../lib/mlEngine.ts';

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

const EXPANDED_KARNATAKA_MARKETS: Array<typeof markets.$inferInsert> = [
  {
    name: 'Mysuru Bandipalya APMC Mandi',
    marketType: 'APMC Mandi',
    district: 'Mysuru',
    state: 'Karnataka',
    latitude: 12.2602,
    longitude: 76.6413,
    dailyVolumeTons: 420,
    facilities: ['Electronic Weighing', 'Cold Storage', 'e-NAM Bidding', 'Grading Bay'],
  },
  {
    name: 'Yeshwanthpur Terminal Market',
    marketType: 'e-NAM Hub',
    district: 'Bengaluru Urban',
    state: 'Karnataka',
    latitude: 13.025,
    longitude: 77.547,
    dailyVolumeTons: 1280,
    facilities: ['Cold Chain', 'Direct Exporter Desk', 'Assaying Lab', '24x7 Unloading'],
  },
  {
    name: 'Mandya Agri Wholesale Yard',
    marketType: 'APMC Mandi',
    district: 'Mandya',
    state: 'Karnataka',
    latitude: 12.5218,
    longitude: 76.8951,
    dailyVolumeTons: 310,
    facilities: ['Moisture Meter', 'Covered Auction Shed', 'Paddy Dryer'],
  },
  {
    name: 'Kolar Tomato & Vegetable Hub',
    marketType: 'Cold Chain Park',
    district: 'Kolar',
    state: 'Karnataka',
    latitude: 13.1362,
    longitude: 78.1291,
    dailyVolumeTons: 690,
    facilities: ['Crate Dispatch', 'Ripening Chamber', 'Interstate Logistics'],
  },
  {
    name: 'Hubballi Amargol APMC',
    marketType: 'e-NAM Hub',
    district: 'Dharwad',
    state: 'Karnataka',
    latitude: 15.394,
    longitude: 75.083,
    dailyVolumeTons: 540,
    facilities: ['Spice Auction Ring', 'Pulse Cleaner', 'Digital Payment Desk'],
  },
  {
    name: 'Belagavi APMC Kangrali Yard',
    marketType: 'APMC Mandi',
    district: 'Belagavi',
    state: 'Karnataka',
    latitude: 15.882,
    longitude: 74.525,
    dailyVolumeTons: 740,
    facilities: ['Vegetable Shed', 'Jaggery & Cane Desk', 'e-NAM Bidding'],
  },
  {
    name: 'Byadgi Spice & Chilli APMC',
    marketType: 'e-NAM Hub',
    district: 'Haveri',
    state: 'Karnataka',
    latitude: 14.677,
    longitude: 75.489,
    dailyVolumeTons: 580,
    facilities: ['Spice Grading Lab', 'Cold Storage', 'Export Auction'],
  },
  {
    name: 'Kalaburagi Toor & Pulse Mandi',
    marketType: 'e-NAM Hub',
    district: 'Kalaburagi',
    state: 'Karnataka',
    latitude: 17.335,
    longitude: 76.842,
    dailyVolumeTons: 610,
    facilities: ['Dal Mill Weighbridge', 'Silo Storage', 'Moisture Assaying'],
  },
  {
    name: 'Shivamogga Arecanut & Malnad Yard',
    marketType: 'APMC Mandi',
    district: 'Shivamogga',
    state: 'Karnataka',
    latitude: 13.938,
    longitude: 75.575,
    dailyVolumeTons: 490,
    facilities: ['Areca Moisture Lab', 'Covered Dryers', 'Digital Settlement'],
  },
  {
    name: 'Sirsi Totgars Plantation Market',
    marketType: 'Cooperative Hub',
    district: 'Uttara Kannada',
    state: 'Karnataka',
    latitude: 14.619,
    longitude: 74.835,
    dailyVolumeTons: 380,
    facilities: ['Areca & Pepper Auction', 'Cardamom Grading', 'Farmer Credit Desk'],
  },
  {
    name: 'Tiptur Copra & Coconut APMC',
    marketType: 'APMC Mandi',
    district: 'Tumakuru',
    state: 'Karnataka',
    latitude: 13.256,
    longitude: 76.477,
    dailyVolumeTons: 460,
    facilities: ['Copra Auction Yard', 'Ball Copra Grading', 'Direct Mill Dispatch'],
  },
  {
    name: 'Raichur Paddy & Cotton APMC',
    marketType: 'e-NAM Hub',
    district: 'Raichur',
    state: 'Karnataka',
    latitude: 16.208,
    longitude: 77.355,
    dailyVolumeTons: 820,
    facilities: ['Cotton Ginning Link', 'Paddy Weighbridge', 'e-NAM Terminal'],
  },
  {
    name: 'Chikkamagaluru Coffee & Spice Hub',
    marketType: 'Cooperative Hub',
    district: 'Chikkamagaluru',
    state: 'Karnataka',
    latitude: 13.318,
    longitude: 75.778,
    dailyVolumeTons: 290,
    facilities: ['Coffee Curing Works', 'Cupping Lab', 'Pepper Sorting'],
  },
  {
    name: 'Vijayapura Grape & Horticulture Yard',
    marketType: 'Cold Chain Park',
    district: 'Vijayapura',
    state: 'Karnataka',
    latitude: 16.832,
    longitude: 75.714,
    dailyVolumeTons: 510,
    facilities: ['Pre-Cooling Units', 'Packhouse', 'Raisin & Pomegranate Desk'],
  },
  {
    name: 'Mangaluru Baikampady Agro Terminal',
    marketType: 'Port Export Hub',
    district: 'Dakshina Kannada',
    state: 'Karnataka',
    latitude: 12.956,
    longitude: 74.819,
    dailyVolumeTons: 430,
    facilities: ['Port Logistics', 'Areca & Cashew Terminal', 'Rubber Grading'],
  },
  {
    name: 'Chitradurga Onion & Groundnut APMC',
    marketType: 'APMC Mandi',
    district: 'Chitradurga',
    state: 'Karnataka',
    latitude: 14.228,
    longitude: 76.404,
    dailyVolumeTons: 470,
    facilities: ['Onion Sorting Shed', 'Oilseed Testing', 'Electronic Weighing'],
  },
  {
    name: 'Hassan Potato & Malnad APMC',
    marketType: 'APMC Mandi',
    district: 'Hassan',
    state: 'Karnataka',
    latitude: 13.01,
    longitude: 76.101,
    dailyVolumeTons: 410,
    facilities: ['Cold Storage', 'Coffee & Ginger Desk', 'e-NAM Bidding'],
  },
  {
    name: 'Davanagere Maize & Paddy APMC',
    marketType: 'e-NAM Hub',
    district: 'Davanagere',
    state: 'Karnataka',
    latitude: 14.468,
    longitude: 75.927,
    dailyVolumeTons: 760,
    facilities: ['Grain Silos', 'Dryer Units', 'Starch Mill Link'],
  },
  {
    name: 'Ballari Cotton & Paddy Mandi',
    marketType: 'APMC Mandi',
    district: 'Ballari',
    state: 'Karnataka',
    latitude: 15.142,
    longitude: 76.925,
    dailyVolumeTons: 520,
    facilities: ['Cotton Bidding Ring', 'Paddy Testing', 'Bulk Transport Bay'],
  },
  {
    name: 'Chikkaballapura Fruit & Veg Terminal',
    marketType: 'Cold Chain Park',
    district: 'Chikkaballapura',
    state: 'Karnataka',
    latitude: 13.437,
    longitude: 77.734,
    dailyVolumeTons: 445,
    facilities: ['Grape Packhouse', 'Cold Storage', 'Airport Cargo Link'],
  },
];

async function seedBaseDemoWorkspaceIfEmpty(): Promise<void> {
  const existingUsers = await db.select({ value: count() }).from(users);
  if ((existingUsers[0]?.value ?? 0) > 0) {
    return;
  }

  // 1. Seed Demo Users (Farmers, Buyers, Admin)
  const insertedUsers = await db
    .insert(users)
    .values([
      {
        uid: 'demo-farmer-ramesh',
        email: 'ramesh.gowda@harvestiq.demo',
        name: 'Ramesh Gowda',
        role: 'farmer',
        phone: '+91 98452 11840',
        location: 'Nanjangud Taluk',
        state: 'Karnataka',
        district: 'Mysuru',
        taluk: 'Nanjangud',
      },
      {
        uid: 'demo-farmer-lakshmi',
        email: 'lakshmi.devi@harvestiq.demo',
        name: 'Lakshmi Devi',
        role: 'farmer',
        phone: '+91 97410 32915',
        location: 'Maddur Block',
        state: 'Karnataka',
        district: 'Mandya',
        taluk: 'Maddur',
      },
      {
        uid: 'demo-farmer-harpreet',
        email: 'harpreet.singh@harvestiq.demo',
        name: 'Harpreet Singh',
        role: 'farmer',
        phone: '+91 98140 55210',
        location: 'Khanna',
        state: 'Punjab',
        district: 'Ludhiana',
        taluk: 'Khanna',
      },
      {
        uid: 'demo-buyer-kaveri',
        email: 'procurement@kaveriagro.demo',
        name: 'Anand Deshmukh',
        role: 'buyer',
        phone: '+91 99001 44120',
        location: 'Yeshwanthpur APMC Yard',
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        taluk: 'Bengaluru North',
      },
      {
        uid: 'demo-buyer-sahyadri',
        email: 'sourcing@sahyadrifresh.demo',
        name: 'Meera Kulkarni',
        role: 'buyer',
        phone: '+91 98220 77831',
        location: 'APMC Market Yard',
        state: 'Karnataka',
        district: 'Belagavi',
        taluk: 'Belagavi',
      },
      {
        uid: 'demo-admin-iq',
        email: 'admin@harvestiq.demo',
        name: 'Priya Nair',
        role: 'admin',
        phone: '+91 98800 10022',
        location: 'AgriTech Operations Center',
        state: 'Karnataka',
        district: 'Bengaluru Urban',
        taluk: 'Bengaluru South',
      },
    ])
    .onConflictDoNothing({ target: users.uid })
    .returning();

  const allUsers = insertedUsers.length > 0 ? insertedUsers : await db.select().from(users);
  const ramesh = allUsers.find((u) => u.uid === 'demo-farmer-ramesh') ?? allUsers[0];
  const lakshmi = allUsers.find((u) => u.uid === 'demo-farmer-lakshmi') ?? allUsers[0];
  const harpreet = allUsers.find((u) => u.uid === 'demo-farmer-harpreet') ?? allUsers[0];
  const anand = allUsers.find((u) => u.uid === 'demo-buyer-kaveri') ?? allUsers[0];
  const meera = allUsers.find((u) => u.uid === 'demo-buyer-sahyadri') ?? allUsers[0];

  await db
    .insert(farmerProfiles)
    .values([
      {
        userId: ramesh.id,
        farmSizeAcres: 6.5,
        preferredCrops: ['Tomato', 'Paddy', 'Ragi', 'Onion'],
        latitude: 12.1194,
        longitude: 76.6821,
        verified: true,
      },
      {
        userId: lakshmi.id,
        farmSizeAcres: 4.2,
        preferredCrops: ['Paddy', 'Sugarcane', 'Tomato'],
        latitude: 12.5841,
        longitude: 77.0439,
        verified: true,
      },
      {
        userId: harpreet.id,
        farmSizeAcres: 11.0,
        preferredCrops: ['Wheat', 'Paddy', 'Maize'],
        latitude: 30.7046,
        longitude: 76.222,
        verified: true,
      },
    ])
    .onConflictDoNothing({ target: farmerProfiles.userId });
}

async function seedKarnatakaGeographyAndCrops(): Promise<void> {
  // 1. Insert all 31 Karnataka Districts (non-destructive, skip conflicts)
  await db
    .insert(karnatakaDistricts)
    .values(
      KARNATAKA_DISTRICTS.map((d) => ({
        name: d.name,
        division: d.division,
        agroClimaticZone: d.agroClimaticZone,
        latitude: d.latitude,
        longitude: d.longitude,
      })),
    )
    .onConflictDoNothing({ target: karnatakaDistricts.name });

  const dbDistricts = await db.select().from(karnatakaDistricts);
  const districtByName = new Map(dbDistricts.map((d) => [d.name, d]));

  // 2. Insert all verified Taluks per district
  const talukInserts: Array<typeof karnatakaTaluks.$inferInsert> = [];
  const hqOverride: Record<string, string> = {
    'Dakshina Kannada': 'Mangaluru',
    'Uttara Kannada': 'Karwar',
    'Bengaluru Urban': 'Bengaluru North',
    'Bengaluru Rural': 'Devanahalli',
    Vijayanagara: 'Hosapete',
    Kodagu: 'Madikeri',
  };

  for (const dSeed of KARNATAKA_DISTRICTS) {
    const districtRow = districtByName.get(dSeed.name);
    if (!districtRow) continue;
    const expectedHq = hqOverride[dSeed.name] ?? dSeed.name;
    for (const talukName of dSeed.taluks) {
      talukInserts.push({
        districtId: districtRow.id,
        name: talukName,
        isDistrictHq: talukName === expectedHq,
      });
    }
  }

  if (talukInserts.length > 0) {
    await db.insert(karnatakaTaluks).values(talukInserts).onConflictDoNothing();
  }

  // 3. Insert all 54+ Karnataka Crops and sync updated catalog imageUrls
  await db
    .insert(crops)
    .values(
      COMPREHENSIVE_CROP_SEEDS.map((c) => ({
        name: c.name,
        category: c.category,
        unit: 'kg',
        baseMspInr: c.baseMspInr,
        shelfLifeDays: c.shelfLifeDays,
        description: c.description,
        imageUrl: c.imageUrl,
      })),
    )
    .onConflictDoNothing({ target: crops.name });

  const existingCropsForSync = await db.select().from(crops);
  const existingCropImageMap = new Map(existingCropsForSync.map((c) => [c.name, c.imageUrl]));
  for (const seedCrop of COMPREHENSIVE_CROP_SEEDS) {
    if (existingCropImageMap.get(seedCrop.name) !== seedCrop.imageUrl) {
      await db
        .update(crops)
        .set({ imageUrl: seedCrop.imageUrl })
        .where(eq(crops.name, seedCrop.name));
    }
  }

  const dbCrops = await db.select().from(crops);
  const cropByName = new Map(dbCrops.map((c) => [c.name, c]));

  // 4. Insert District <-> Crop mappings
  const districtCropInserts: Array<typeof districtCrops.$inferInsert> = [];
  for (const dSeed of KARNATAKA_DISTRICTS) {
    const districtRow = districtByName.get(dSeed.name);
    if (!districtRow) continue;
    for (let i = 0; i < dSeed.primaryCrops.length; i++) {
      const mapping = dSeed.primaryCrops[i];
      const cropRow = cropByName.get(mapping.name);
      if (!cropRow) continue;
      districtCropInserts.push({
        districtId: districtRow.id,
        cropId: cropRow.id,
        season: mapping.season,
        isPrimary: i < 5,
      });
    }
  }

  if (districtCropInserts.length > 0) {
    await db.insert(districtCrops).values(districtCropInserts).onConflictDoNothing();
  }
}

async function seedMarketsPricesBuyersAndWorkspace(): Promise<void> {
  const [dbCrops, existingMarkets, existingBuyers, existingUsers] = await Promise.all([
    db.select().from(crops),
    db.select().from(markets),
    db.select().from(buyerProfiles),
    db.select().from(users),
  ]);

  const cropMap = new Map(dbCrops.map((c) => [c.name, c]));

  // 1. Incrementally add missing Karnataka APMC markets
  const existingMarketNames = new Set(existingMarkets.map((m) => m.name));
  const missingMarkets = EXPANDED_KARNATAKA_MARKETS.filter((m) => !existingMarketNames.has(m.name));
  if (missingMarkets.length > 0) {
    await db.insert(markets).values(missingMarkets);
  }
  const allMarkets = await db.select().from(markets);

  // 2. Incrementally ensure every crop in `crops` has 30 days of historical market_prices
  const existingPriceCropRows = await db
    .select({ cropName: marketPrices.cropName })
    .from(marketPrices);
  const cropsWithPrices = new Set(existingPriceCropRows.map((r) => r.cropName));
  const cropsNeedingPrices = dbCrops.filter((c) => !cropsWithPrices.has(c.name));

  if (cropsNeedingPrices.length > 0 && allMarkets.length > 0) {
    const today = new Date();
    const priceRows: Array<typeof marketPrices.$inferInsert> = [];
    for (let dayOffset = 29; dayOffset >= 0; dayOffset--) {
      const dt = new Date(today);
      dt.setDate(today.getDate() - dayOffset);
      const dateStr = dt.toISOString().slice(0, 10);
      const t = 29 - dayOffset;

      for (const crop of cropsNeedingPrices) {
        const base = crop.baseMspInr * 1.06;
        const slope = crop.category === 'Vegetables' || crop.category === 'Fruits' ? base * 0.005 : base * 0.002;
        const amp = Math.max(0.2, base * 0.045);
        const market = allMarkets[(t + crop.id) % allMarkets.length];
        const wave =
          Math.sin((2 * Math.PI * t) / 7) * amp + Math.cos((2 * Math.PI * t) / 14) * (amp * 0.45);
        const pseudoNoise = (((t * 17 + crop.id * 13) % 9) - 4) * (base * 0.006);
        const price = Math.max(2, Math.round((base + slope * t + wave + pseudoNoise) * 100) / 100);
        priceRows.push({
          marketId: market.id,
          cropId: crop.id,
          cropName: crop.name,
          pricePerKg: price,
          minPricePerKg: Math.round(price * 0.93 * 100) / 100,
          maxPricePerKg: Math.round(price * 1.07 * 100) / 100,
          demandIndex: 68 + ((t * 7 + crop.id * 11) % 30),
          recordedDate: dateStr,
          sourceLabel: 'Sample Historical Mandi Dataset',
        });
      }
    }

    // Insert in chunks of 400 to avoid parameter limits
    for (let i = 0; i < priceRows.length; i += 400) {
      await db.insert(marketPrices).values(priceRows.slice(i, i + 400));
    }
  }

  // 3. Ensure buyer profiles exist across Karnataka divisions
  const anand = existingUsers.find((u) => u.uid === 'demo-buyer-kaveri') ?? existingUsers[0];
  const meera = existingUsers.find((u) => u.uid === 'demo-buyer-sahyadri') ?? existingUsers[0];

  const desiredBuyerProfiles: Array<typeof buyerProfiles.$inferInsert> = [
    {
      userId: anand.id,
      companyName: 'Kaveri Agro Exports Pvt Ltd',
      buyerType: 'Exporter',
      location: 'Yeshwanthpur Industrial Hub',
      district: 'Bengaluru Urban',
      state: 'Karnataka',
      latitude: 13.025,
      longitude: 77.547,
      rating: 4.9,
      verified: true,
      isSimulated: true,
    },
    {
      userId: anand.id,
      companyName: 'Deccan Fresh Supermarkets',
      buyerType: 'Retail Chain',
      location: 'Hebbal Distribution Center',
      district: 'Mysuru',
      state: 'Karnataka',
      latitude: 12.356,
      longitude: 76.609,
      rating: 4.8,
      verified: true,
      isSimulated: true,
    },
    {
      userId: meera.id,
      companyName: 'Sahyadri Food Processing Co.',
      buyerType: 'Processor',
      location: 'Kolar Agro Park',
      district: 'Kolar',
      state: 'Karnataka',
      latitude: 13.136,
      longitude: 78.129,
      rating: 4.6,
      verified: true,
      isSimulated: true,
    },
    {
      userId: meera.id,
      companyName: 'Malnad Grain Mills & Traders',
      buyerType: 'Wholesaler',
      location: 'Mandya Mill Complex',
      district: 'Mandya',
      state: 'Karnataka',
      latitude: 12.521,
      longitude: 76.895,
      rating: 4.7,
      verified: true,
      isSimulated: true,
    },
    {
      userId: anand.id,
      companyName: 'Nandi Spice & Pulses Collective',
      buyerType: 'FPO Partner',
      location: 'Hubballi Logistics Yard',
      district: 'Dharwad',
      state: 'Karnataka',
      latitude: 15.364,
      longitude: 75.124,
      rating: 4.8,
      verified: true,
      isSimulated: true,
    },
    {
      userId: meera.id,
      companyName: 'Malnad Estate & Plantation Procurement',
      buyerType: 'Exporter',
      location: 'Shivamogga & Chikkamagaluru Curing Hub',
      district: 'Shivamogga',
      state: 'Karnataka',
      latitude: 13.9299,
      longitude: 75.5681,
      rating: 4.9,
      verified: true,
      isSimulated: true,
    },
    {
      userId: anand.id,
      companyName: 'Kalyana Karnataka Dal & Grain Mills',
      buyerType: 'Processor',
      location: 'Kalaburagi Dal Industrial Area',
      district: 'Kalaburagi',
      state: 'Karnataka',
      latitude: 17.3297,
      longitude: 76.8343,
      rating: 4.7,
      verified: true,
      isSimulated: true,
    },
    {
      userId: meera.id,
      companyName: 'Kittur Belagavi Cane & Horticulture Corp',
      buyerType: 'Wholesaler',
      location: 'Belagavi APMC Terminal',
      district: 'Belagavi',
      state: 'Karnataka',
      latitude: 15.8497,
      longitude: 74.4977,
      rating: 4.7,
      verified: true,
      isSimulated: true,
    },
    {
      userId: anand.id,
      companyName: 'Karavali Coastal Agro & Dairy Supply',
      buyerType: 'FPO Partner',
      location: 'Mangaluru Baikampady Agro Park',
      district: 'Dakshina Kannada',
      state: 'Karnataka',
      latitude: 12.9141,
      longitude: 74.856,
      rating: 4.8,
      verified: true,
      isSimulated: true,
    },
  ];

  const existingCompanyNames = new Set(existingBuyers.map((b) => b.companyName));
  const missingBuyers = desiredBuyerProfiles.filter((b) => !existingCompanyNames.has(b.companyName));
  if (missingBuyers.length > 0) {
    await db.insert(buyerProfiles).values(missingBuyers);
  }
  const allBuyers = await db.select().from(buyerProfiles);

  // 4. Incrementally ensure every crop in `crops` has at least 2 active simulated buyer requirements
  const existingReqs = await db.select().from(buyerRequirements);
  const reqCountByCrop = new Map<string, number>();
  for (const r of existingReqs) {
    reqCountByCrop.set(r.cropName, (reqCountByCrop.get(r.cropName) ?? 0) + 1);
  }

  const reqInserts: Array<typeof buyerRequirements.$inferInsert> = [];
  for (let idx = 0; idx < dbCrops.length; idx++) {
    const crop = dbCrops[idx];
    const currentCount = reqCountByCrop.get(crop.name) ?? 0;
    if (currentCount >= 2) continue;

    // Pick suitable Karnataka buyer profiles based on category
    const preferredBuyers =
      crop.category === 'Plantation Crops' || crop.category === 'Spices'
        ? allBuyers.filter((b) => ['Shivamogga', 'Dakshina Kannada', 'Dharwad', 'Bengaluru Urban'].includes(b.district))
        : crop.category === 'Pulses' || crop.category === 'Oilseeds'
        ? allBuyers.filter((b) => ['Kalaburagi', 'Dharwad', 'Belagavi', 'Bengaluru Urban'].includes(b.district))
        : allBuyers;

    const pool = preferredBuyers.length >= 2 ? preferredBuyers : allBuyers;
    const needed = 2 - currentCount;

    for (let k = 0; k < needed; k++) {
      const buyer = pool[(idx + k) % pool.length];
      const markup = k === 0 ? 1.16 : 1.1;
      const offeredPrice = Math.round(crop.baseMspInr * markup * 100) / 100;
      const qtyKg =
        crop.category === 'Commercial Crops' || crop.category === 'Fodder'
          ? 8000 + ((idx * 500) % 6000)
          : crop.category === 'Plantation Crops' || crop.category === 'Spices'
          ? 1000 + ((idx * 250) % 1500)
          : 2000 + ((idx * 400) % 3500);

      reqInserts.push({
        buyerProfileId: buyer.id,
        cropName: crop.name,
        category: crop.category,
        requiredQuantityKg: qtyKg,
        offeredPricePerKg: offeredPrice,
        requiredGrade: k === 0 ? 'Grade A' : 'Grade B',
        deliveryLocation: `${buyer.location}, ${buyer.district}`,
        district: buyer.district,
        state: buyer.state,
        latitude: buyer.latitude,
        longitude: buyer.longitude,
        status: 'open',
        isSimulated: true,
      });
    }
  }

  if (reqInserts.length > 0) {
    for (let i = 0; i < reqInserts.length; i += 200) {
      await db.insert(buyerRequirements).values(reqInserts.slice(i, i + 200));
    }
  }

  // 5. Seed initial listings, offers, predictions, collective groups, notifications ONLY if listings table is empty
  const existingListingsCount = await db.select({ value: count() }).from(cropListings);
  if ((existingListingsCount[0]?.value ?? 0) === 0) {
    const ramesh = existingUsers.find((u) => u.uid === 'demo-farmer-ramesh') ?? existingUsers[0];
    const lakshmi = existingUsers.find((u) => u.uid === 'demo-farmer-lakshmi') ?? existingUsers[0];
    const harpreet = existingUsers.find((u) => u.uid === 'demo-farmer-harpreet') ?? existingUsers[0];
    const todayStr = new Date().toISOString().slice(0, 10);

    const insertedListings = await db
      .insert(cropListings)
      .values([
        {
          farmerUserId: ramesh.id,
          cropId: cropMap.get('Tomato')?.id ?? null,
          cropName: 'Tomato',
          category: 'Vegetables',
          quantityKg: 1200,
          qualityGrade: 'Grade A+',
          harvestDate: todayStr,
          expectedPricePerKg: 30.0,
          farmLocation: 'Nanjangud Road, Mysuru',
          district: 'Mysuru',
          taluk: 'Nanjangud',
          state: 'Karnataka',
          latitude: 12.1194,
          longitude: 76.6821,
          imageUrls: ['/src/assets/images/crop_tomato_harvest_1796891290628.jpg'],
          aiConfidence: 96.4,
          aiObservations: 'Uniform deep-red ripening, low surface blemishes, firm skin suitable for crate shipping.',
          description: 'Fresh morning harvest hybrid tomatoes packed in ventilated 25 kg crates.',
          status: 'active',
        },
        {
          farmerUserId: ramesh.id,
          cropId: cropMap.get('Paddy')?.id ?? cropMap.get('Rice')?.id ?? null,
          cropName: 'Paddy',
          category: 'Cereals',
          quantityKg: 2800,
          qualityGrade: 'Grade A',
          harvestDate: todayStr,
          expectedPricePerKg: 26.5,
          farmLocation: 'Nanjangud Road, Mysuru',
          district: 'Mysuru',
          taluk: 'Nanjangud',
          state: 'Karnataka',
          latitude: 12.1194,
          longitude: 76.6821,
          imageUrls: ['/src/assets/images/crop_rice_paddy_1796891289364.jpg'],
          aiConfidence: 94.8,
          aiObservations: 'Golden uniform grain fill, clean husk color, minimal chaff.',
          description: 'Sona Masoori paddy dried to 12.5% moisture content, bagged in 50 kg jute sacks.',
          status: 'active',
        },
        {
          farmerUserId: lakshmi.id,
          cropId: cropMap.get('Ragi')?.id ?? null,
          cropName: 'Ragi',
          category: 'Cereals',
          quantityKg: 950,
          qualityGrade: 'Grade A',
          harvestDate: todayStr,
          expectedPricePerKg: 42.0,
          farmLocation: 'Maddur, Mandya',
          district: 'Mandya',
          taluk: 'Maddur',
          state: 'Karnataka',
          latitude: 12.5841,
          longitude: 77.0439,
          imageUrls: ['/src/assets/images/crop_rice_paddy_1796891289364.jpg'],
          aiConfidence: 92.1,
          aiObservations: 'Clean threshed finger millet with uniform dark-reddish kernel color.',
          description: 'Rainfed organic ragi cleaned and winnowed for direct retail or processor sale.',
          status: 'active',
        },
        {
          farmerUserId: harpreet.id,
          cropId: cropMap.get('Wheat')?.id ?? null,
          cropName: 'Wheat',
          category: 'Cereals',
          quantityKg: 4500,
          qualityGrade: 'Grade A+',
          harvestDate: todayStr,
          expectedPricePerKg: 29.0,
          farmLocation: 'Khanna Sector 4, Ludhiana',
          district: 'Ludhiana',
          taluk: 'Khanna',
          state: 'Punjab',
          latitude: 30.7046,
          longitude: 76.222,
          imageUrls: ['/src/assets/images/crop_wheat_grain_1796891290690.jpg'],
          aiConfidence: 97.2,
          aiObservations: 'Bold golden kernels with clean vitreous texture and low broken grain count.',
          description: 'HD-3086 high-protein milling wheat ready for bulk procurement.',
          status: 'active',
        },
      ])
      .returning();

    const allReqsNow = await db.select().from(buyerRequirements);
    const buyerMapNow = new Map(allBuyers.map((b) => [b.id, b]));
    const tomatoReq = allReqsNow.find((r) => r.cropName === 'Tomato');
    const paddyReq = allReqsNow.find((r) => r.cropName === 'Paddy' || r.cropName === 'Rice');

    if (tomatoReq && insertedListings[0]) {
      await db.insert(buyerOffers).values({
        listingId: insertedListings[0].id,
        buyerProfileId: tomatoReq.buyerProfileId,
        offeredPricePerKg: tomatoReq.offeredPricePerKg,
        quantityKg: 1200,
        transportSupport: true,
        message: 'We can dispatch a refrigerated pickup van from Bengaluru tomorrow at 6:00 AM.',
        status: 'pending',
        isSimulated: true,
      });
    }
    if (paddyReq && insertedListings[1]) {
      await db.insert(buyerOffers).values({
        listingId: insertedListings[1].id,
        buyerProfileId: paddyReq.buyerProfileId,
        offeredPricePerKg: paddyReq.offeredPricePerKg,
        quantityKg: 2800,
        transportSupport: false,
        message: 'Mandya mill gate delivery accepted; instant digital settlement upon weighbridge slip.',
        status: 'pending',
        isSimulated: true,
      });
    }

    const joinedReqs = allReqsNow.map((req) => {
      const bp = buyerMapNow.get(req.buyerProfileId)!;
      return {
        ...req,
        companyName: bp?.companyName ?? 'Agri Buyer',
        buyerType: bp?.buyerType ?? 'Wholesaler',
        rating: bp?.rating ?? 4.7,
      };
    });

    const firstListing = insertedListings[0];
    if (firstListing) {
      const matches = computeBuyerMatches(
        {
          id: firstListing.id,
          cropName: firstListing.cropName,
          quantityKg: firstListing.quantityKg,
          qualityGrade: firstListing.qualityGrade,
          expectedPricePerKg: firstListing.expectedPricePerKg,
          latitude: firstListing.latitude,
          longitude: firstListing.longitude,
          district: firstListing.district,
        },
        joinedReqs,
      );
      if (matches.length > 0) {
        await db.insert(recommendations).values(
          matches.slice(0, 3).map((m) => ({
            listingId: firstListing.id,
            buyerRequirementId: m.buyerRequirementId,
            category: m.categories[0] ?? 'best_net_return',
            distanceKm: m.distanceKm,
            transportCostInr: m.transportCostInr,
            grossRevenueInr: m.grossRevenueInr,
            netReturnInr: m.netReturnInr,
            matchScore: m.matchScore,
            explanation: m.explanation,
          })),
        );
      }
    }

    const existingGroupsCount = await db.select({ value: count() }).from(sellingGroups);
    if ((existingGroupsCount[0]?.value ?? 0) === 0) {
      const insertedGroups = await db
        .insert(sellingGroups)
        .values([
          {
            name: 'Cauvery Valley Tomato Growers Pool',
            cropName: 'Tomato',
            district: 'Mysuru',
            state: 'Karnataka',
            targetQuantityKg: 5000,
            targetPricePerKg: 35.0,
            currentQuantityKg: 3450,
            creatorUserId: ramesh.id,
            status: 'forming',
          },
          {
            name: 'Mandya Sona Masoori Paddy Collective',
            cropName: 'Paddy',
            district: 'Mandya',
            state: 'Karnataka',
            targetQuantityKg: 10000,
            targetPricePerKg: 28.5,
            currentQuantityKg: 8200,
            creatorUserId: lakshmi.id,
            status: 'ready',
          },
          {
            name: 'Kalaburagi GI Toor Dal Farmers Pool',
            cropName: 'Toor',
            district: 'Kalaburagi',
            state: 'Karnataka',
            targetQuantityKg: 12000,
            targetPricePerKg: 88.0,
            currentQuantityKg: 7500,
            creatorUserId: harpreet.id,
            status: 'forming',
          },
        ])
        .returning();

      await db.insert(groupMembers).values([
        { groupId: insertedGroups[0].id, userId: ramesh.id, farmerName: 'Ramesh Gowda', contributedKg: 1850 },
        { groupId: insertedGroups[0].id, userId: lakshmi.id, farmerName: 'Lakshmi Devi', contributedKg: 1600 },
        { groupId: insertedGroups[1].id, userId: lakshmi.id, farmerName: 'Lakshmi Devi', contributedKg: 4800 },
        { groupId: insertedGroups[1].id, userId: ramesh.id, farmerName: 'Ramesh Gowda', contributedKg: 3400 },
        { groupId: insertedGroups[2].id, userId: harpreet.id, farmerName: 'Harpreet Singh', contributedKg: 7500 },
      ]);
    }

    const existingNotifCount = await db.select({ value: count() }).from(notifications);
    if ((existingNotifCount[0]?.value ?? 0) === 0) {
      await db.insert(notifications).values([
        {
          userId: ramesh.id,
          type: 'match',
          title: '94% Buyer Match for Tomato Lot',
          message: 'Kaveri Agro Exports offers ₹35.50/kg (Simulated Offer) — estimated net return ₹39,180 after freight.',
          isRead: false,
        },
        {
          userId: ramesh.id,
          type: 'price_alert',
          title: 'Tomato Price Forecast Rising',
          message: 'Time-series estimate shows +6.4% upward pressure in Bengaluru & Mysuru mandis over the next 7 days.',
          isRead: false,
        },
        {
          userId: ramesh.id,
          type: 'group_update',
          title: 'Cauvery Valley Pool reached 69% target',
          message: 'Only 1,550 kg remaining to unlock bulk exporter pricing at ₹35/kg.',
          isRead: false,
        },
        {
          userId: ramesh.id,
          type: 'buyer_interest',
          title: 'Malnad Grain Mills sent a simulated offer',
          message: 'Offered ₹26.70/kg for your 2,800 kg Paddy listing at Mandya Mill Complex.',
          isRead: true,
        },
      ]);
    }

    const existingPredCount = await db.select({ value: count() }).from(pricePredictions);
    if ((existingPredCount[0]?.value ?? 0) === 0) {
      const priceRowsAll = await db.select().from(marketPrices);
      const predictionTargets = ['Tomato', 'Paddy', 'Arecanut', 'Onion'];
      const predInserts: Array<typeof pricePredictions.$inferInsert> = [];
      for (const cropName of predictionTargets) {
        const series = priceRowsAll
          .filter((r) => r.cropName === cropName)
          .map((r) => ({ date: r.recordedDate, pricePerKg: r.pricePerKg }));
        if (series.length < 5) continue;
        const fc = computePriceForecast(cropName, 'Mysuru', series);
        for (const pt of fc.series.filter((s) => s.isForecast).slice(0, 7)) {
          predInserts.push({
            cropName,
            district: 'Mysuru',
            targetDate: pt.date,
            predictedPricePerKg: pt.predictedPrice,
            lowerBoundInr: pt.lowerBound,
            upperBoundInr: pt.upperBound,
            trendDirection: fc.trendDirection,
            mae: fc.mae,
            rmse: fc.rmse,
            modelMethod: fc.modelName,
          });
        }
      }
      if (predInserts.length > 0) {
        await db.insert(pricePredictions).values(predInserts);
      }
    }
  }

  // Ensure existing demo farmer users have taluks populated if blank
  const rameshUser = existingUsers.find((u) => u.uid === 'demo-farmer-ramesh');
  if (rameshUser && !rameshUser.taluk) {
    await db.update(users).set({ taluk: 'Nanjangud' }).where(eq(users.id, rameshUser.id));
  }
}

async function runSeed(): Promise<void> {
  await seedBaseDemoWorkspaceIfEmpty();
  await seedKarnatakaGeographyAndCrops();
  await seedMarketsPricesBuyersAndWorkspace();
}
