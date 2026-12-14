import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  name: text('name').notNull(),
  role: text('role').notNull().default('farmer'), // 'farmer' | 'buyer' | 'admin'
  phone: text('phone').default(''),
  location: text('location').default(''),
  state: text('state').default('Karnataka'),
  district: text('district').default('Mysuru'),
  taluk: text('taluk').default('Nanjangud'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const adminCredentials = pgTable('admin_credentials', {
  id: serial('id').primaryKey(),
  handle: text('handle').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  salt: text('salt').notNull(),
  claimedAt: timestamp('claimed_at').defaultNow().notNull(),
});

export const accountCredentials = pgTable('account_credentials', {
  id: serial('id').primaryKey(),
  handle: text('handle').notNull().unique(),
  uid: text('uid').notNull(),
  role: text('role').notNull(), // 'farmer' | 'buyer' | 'admin'
  passwordHash: text('password_hash').notNull(),
  salt: text('salt').notNull(),
  claimedAt: timestamp('claimed_at').defaultNow().notNull(),
});

export const karnatakaDistricts = pgTable('karnataka_districts', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  division: text('division').notNull().default('Mysuru'),
  agroClimaticZone: text('agro_climatic_zone').notNull().default('Southern Dry Zone'),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const karnatakaTaluks = pgTable(
  'karnataka_taluks',
  {
    id: serial('id').primaryKey(),
    districtId: integer('district_id')
      .references(() => karnatakaDistricts.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    isDistrictHq: boolean('is_district_hq').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('karnataka_taluks_district_name_idx').on(table.districtId, table.name)],
);

export const farmerProfiles = pgTable('farmer_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  farmSizeAcres: doublePrecision('farm_size_acres').notNull().default(4.5),
  preferredCrops: jsonb('preferred_crops').$type<string[]>().notNull().default([]),
  latitude: doublePrecision('latitude').notNull().default(12.2958),
  longitude: doublePrecision('longitude').notNull().default(76.6394),
  verified: boolean('verified').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const buyerProfiles = pgTable('buyer_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  companyName: text('company_name').notNull(),
  buyerType: text('buyer_type').notNull().default('Wholesaler'), // 'Wholesaler' | 'Processor' | 'Retail Chain' | 'Exporter' | 'FPO Partner'
  location: text('location').notNull(),
  district: text('district').notNull(),
  state: text('state').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  rating: doublePrecision('rating').notNull().default(4.7),
  verified: boolean('verified').notNull().default(true),
  isSimulated: boolean('is_simulated').notNull().default(true),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const crops = pgTable('crops', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  category: text('category').notNull(),
  unit: text('unit').notNull().default('kg'),
  baseMspInr: doublePrecision('base_msp_inr').notNull(),
  shelfLifeDays: integer('shelf_life_days').notNull().default(14),
  description: text('description').notNull(),
  imageUrl: text('image_url').notNull(),
});

export const districtCrops = pgTable(
  'district_crops',
  {
    id: serial('id').primaryKey(),
    districtId: integer('district_id')
      .references(() => karnatakaDistricts.id, { onDelete: 'cascade' })
      .notNull(),
    cropId: integer('crop_id')
      .references(() => crops.id, { onDelete: 'cascade' })
      .notNull(),
    season: text('season').notNull().default('Kharif / Rabi'),
    isPrimary: boolean('is_primary').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('district_crops_unique_idx').on(table.districtId, table.cropId)],
);

export const cropListings = pgTable('crop_listings', {
  id: serial('id').primaryKey(),
  farmerUserId: integer('farmer_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  cropId: integer('crop_id').references(() => crops.id),
  cropName: text('crop_name').notNull(),
  category: text('category').notNull(),
  quantityKg: doublePrecision('quantity_kg').notNull(),
  qualityGrade: text('quality_grade').notNull().default('Grade A'),
  harvestDate: text('harvest_date').notNull(),
  expectedPricePerKg: doublePrecision('expected_price_per_kg').notNull(),
  farmLocation: text('farm_location').notNull(),
  district: text('district').notNull(),
  taluk: text('taluk').default(''),
  state: text('state').notNull(),
  latitude: doublePrecision('latitude').notNull().default(12.2958),
  longitude: doublePrecision('longitude').notNull().default(76.6394),
  imageUrls: jsonb('image_urls').$type<string[]>().notNull().default([]),
  aiConfidence: doublePrecision('ai_confidence'),
  aiObservations: text('ai_observations'),
  description: text('description').default(''),
  status: text('status').notNull().default('active'), // 'active' | 'matched' | 'sold'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const markets = pgTable('markets', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  marketType: text('market_type').notNull(),
  district: text('district').notNull(),
  state: text('state').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  dailyVolumeTons: doublePrecision('daily_volume_tons').notNull(),
  facilities: jsonb('facilities').$type<string[]>().notNull().default([]),
});

export const marketPrices = pgTable('market_prices', {
  id: serial('id').primaryKey(),
  marketId: integer('market_id')
    .references(() => markets.id, { onDelete: 'cascade' })
    .notNull(),
  cropId: integer('crop_id').references(() => crops.id),
  cropName: text('crop_name').notNull(),
  pricePerKg: doublePrecision('price_per_kg').notNull(),
  minPricePerKg: doublePrecision('min_price_per_kg').notNull(),
  maxPricePerKg: doublePrecision('max_price_per_kg').notNull(),
  demandIndex: integer('demand_index').notNull().default(80),
  recordedDate: text('recorded_date').notNull(),
  sourceLabel: text('source_label').notNull().default('Sample Historical Mandi Dataset'),
});

export const buyerRequirements = pgTable('buyer_requirements', {
  id: serial('id').primaryKey(),
  buyerProfileId: integer('buyer_profile_id')
    .references(() => buyerProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  cropName: text('crop_name').notNull(),
  category: text('category').notNull(),
  requiredQuantityKg: doublePrecision('required_quantity_kg').notNull(),
  offeredPricePerKg: doublePrecision('offered_price_per_kg').notNull(),
  requiredGrade: text('required_grade').notNull().default('Grade A'),
  deliveryLocation: text('delivery_location').notNull(),
  district: text('district').notNull(),
  state: text('state').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  status: text('status').notNull().default('open'),
  isSimulated: boolean('is_simulated').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const buyerOffers = pgTable('buyer_offers', {
  id: serial('id').primaryKey(),
  listingId: integer('listing_id')
    .references(() => cropListings.id, { onDelete: 'cascade' })
    .notNull(),
  buyerProfileId: integer('buyer_profile_id')
    .references(() => buyerProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  offeredPricePerKg: doublePrecision('offered_price_per_kg').notNull(),
  quantityKg: doublePrecision('quantity_kg').notNull(),
  transportSupport: boolean('transport_support').notNull().default(false),
  message: text('message').default(''),
  status: text('status').notNull().default('pending'), // 'pending' | 'accepted' | 'declined'
  isSimulated: boolean('is_simulated').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const recommendations = pgTable('recommendations', {
  id: serial('id').primaryKey(),
  listingId: integer('listing_id')
    .references(() => cropListings.id, { onDelete: 'cascade' })
    .notNull(),
  buyerRequirementId: integer('buyer_requirement_id')
    .references(() => buyerRequirements.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').notNull(), // 'best_net_return' | 'closest_buyer' | 'best_price_offer'
  distanceKm: doublePrecision('distance_km').notNull(),
  transportCostInr: doublePrecision('transport_cost_inr').notNull(),
  grossRevenueInr: doublePrecision('gross_revenue_inr').notNull(),
  netReturnInr: doublePrecision('net_return_inr').notNull(),
  matchScore: doublePrecision('match_score').notNull(),
  explanation: text('explanation').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pricePredictions = pgTable('price_predictions', {
  id: serial('id').primaryKey(),
  cropName: text('crop_name').notNull(),
  district: text('district').notNull(),
  targetDate: text('target_date').notNull(),
  predictedPricePerKg: doublePrecision('predicted_price_per_kg').notNull(),
  lowerBoundInr: doublePrecision('lower_bound_inr').notNull(),
  upperBoundInr: doublePrecision('upper_bound_inr').notNull(),
  trendDirection: text('trend_direction').notNull(), // 'up' | 'down' | 'stable'
  mae: doublePrecision('mae').notNull(),
  rmse: doublePrecision('rmse').notNull(),
  modelMethod: text('model_method').notNull().default('Ridge Linear + Seasonal Fourier Trend'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sellingGroups = pgTable('selling_groups', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  cropName: text('crop_name').notNull(),
  district: text('district').notNull(),
  state: text('state').notNull(),
  targetQuantityKg: doublePrecision('target_quantity_kg').notNull(),
  targetPricePerKg: doublePrecision('target_price_per_kg').notNull(),
  currentQuantityKg: doublePrecision('current_quantity_kg').notNull().default(0),
  creatorUserId: integer('creator_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status').notNull().default('forming'), // 'forming' | 'ready' | 'sold'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const groupMembers = pgTable('group_members', {
  id: serial('id').primaryKey(),
  groupId: integer('group_id')
    .references(() => sellingGroups.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  farmerName: text('farmer_name').notNull(),
  contributedKg: doublePrecision('contributed_kg').notNull(),
  joinedAt: timestamp('joined_at').defaultNow().notNull(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(), // 'match' | 'price_alert' | 'buyer_interest' | 'group_update' | 'market_offer'
  title: text('title').notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Drizzle Relations
export const karnatakaDistrictsRelations = relations(karnatakaDistricts, ({ many }) => ({
  taluks: many(karnatakaTaluks),
  districtCrops: many(districtCrops),
}));

export const karnatakaTaluksRelations = relations(karnatakaTaluks, ({ one }) => ({
  district: one(karnatakaDistricts, {
    fields: [karnatakaTaluks.districtId],
    references: [karnatakaDistricts.id],
  }),
}));

export const districtCropsRelations = relations(districtCrops, ({ one }) => ({
  district: one(karnatakaDistricts, {
    fields: [districtCrops.districtId],
    references: [karnatakaDistricts.id],
  }),
  crop: one(crops, {
    fields: [districtCrops.cropId],
    references: [crops.id],
  }),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  farmerProfile: one(farmerProfiles, {
    fields: [users.id],
    references: [farmerProfiles.userId],
  }),
  buyerProfiles: many(buyerProfiles),
  cropListings: many(cropListings),
  notifications: many(notifications),
}));

export const buyerProfilesRelations = relations(buyerProfiles, ({ one, many }) => ({
  user: one(users, {
    fields: [buyerProfiles.userId],
    references: [users.id],
  }),
  requirements: many(buyerRequirements),
  offers: many(buyerOffers),
}));

export const sellingGroupsRelations = relations(sellingGroups, ({ many }) => ({
  members: many(groupMembers),
}));

export const groupMembersRelations = relations(groupMembers, ({ one }) => ({
  group: one(sellingGroups, {
    fields: [groupMembers.groupId],
    references: [sellingGroups.id],
  }),
}));
