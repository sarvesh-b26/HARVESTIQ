import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { asc, desc, eq, ilike } from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  accountCredentials,
  adminCredentials,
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
  sellingGroups,
  users,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  type HandleRole,
  SAMPLE_ADMIN_HANDLE,
  SAMPLE_ADMIN_NAME,
  SAMPLE_ADMIN_UID,
  SAMPLE_ROLE_ACCOUNTS,
  hashAdminPassword,
  resolveSampleAccountByHandle,
  signAdminSessionToken,
  signSessionToken,
  verifyAdminPassword,
  verifyConstantTimeSecret,
} from './src/lib/adminToken.ts';
import { computeBuyerMatches, computePriceForecast } from './src/lib/mlEngine.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '12mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getGeminiBetaClient(): GoogleGenAI {
  const apiKey = process.env['GEMINI_API_KEY'];
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseGeminiJson<T = Record<string, unknown>>(rawText: string | undefined): T {
  const cleaned = (rawText ?? '{}')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned || '{}') as T;
}

function formatGeminiError(err: unknown, fallback: string): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  let extracted = raw;
  try {
    const startIdx = raw.indexOf('{');
    if (startIdx !== -1) {
      const parsed = JSON.parse(raw.slice(startIdx)) as { error?: { message?: string; code?: number } };
      if (parsed?.error?.message) {
        extracted = parsed.error.message;
      }
    }
  } catch {
    // keep raw message
  }

  if (raw.includes('503') || raw.includes('UNAVAILABLE') || extracted.toLowerCase().includes('high demand')) {
    return {
      status: 503,
      message: 'AI model is temporarily busy due to high demand. Please retry in a few seconds.',
    };
  }
  if (raw.includes('429') || raw.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message: 'AI request limit reached temporarily. Please wait a moment and try again.',
    };
  }
  if (raw.includes('GEMINI_API_KEY')) {
    return {
      status: 500,
      message: 'AI service key is not configured on the server.',
    };
  }
  return { status: 502, message: extracted || fallback };
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>,
  preferredModels: string[] = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
) {
  let lastError: unknown;
  for (let i = 0; i < preferredModels.length; i++) {
    const modelName = preferredModels[i];
    const supportsLowThinking =
      modelName.startsWith('gemini-4-') || modelName === 'gemini-3.5-flash-lite';
    const mergedConfig =
      supportsLowThinking && !params.config?.thinkingConfig
        ? {
            ...params.config,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          }
        : params.config;

    try {
      return await ai.models.generateContent({
        model: modelName,
        ...params,
        ...(mergedConfig ? { config: mergedConfig } : {}),
      });
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isRetryable =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('429') ||
        msg.includes('RESOURCE_EXHAUSTED') ||
        msg.includes('404') ||
        msg.includes('NOT_FOUND') ||
        msg.includes('fetch failed') ||
        msg.includes('ETIMEDOUT') ||
        msg.includes('ECONNRESET');
      if (!isRetryable || i === preferredModels.length - 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 350 * (i + 1)));
    }
  }
  throw lastError;
}

async function getOrCreateUserRecord(
  uid: string,
  email: string,
  defaults?: {
    name?: string;
    role?: string;
    phone?: string;
    location?: string;
    state?: string;
    district?: string;
    taluk?: string;
  },
) {
  const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  if (existing.length > 0) {
    return existing[0];
  }
  const inserted = await db
    .insert(users)
    .values({
      uid,
      email: email || `${uid}@harvestiq.app`,
      name: defaults?.name || email?.split('@')[0] || 'Harvest IQ Member',
      role: defaults?.role || 'farmer',
      phone: defaults?.phone || '',
      location: defaults?.location || 'Mysuru',
      state: defaults?.state || 'Karnataka',
      district: defaults?.district || 'Mysuru',
      taluk: defaults?.taluk || 'Nanjangud',
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email: email || `${uid}@harvestiq.app` },
    })
    .returning();
  return inserted[0];
}

async function resolveDistrictCoordinates(districtName?: string): Promise<{ latitude: number; longitude: number }> {
  if (!districtName) return { latitude: 12.2958, longitude: 76.6394 };
  const rows = await db
    .select()
    .from(karnatakaDistricts)
    .where(ilike(karnatakaDistricts.name, districtName.trim()))
    .limit(1);
  if (rows.length > 0) {
    return { latitude: rows[0].latitude, longitude: rows[0].longitude };
  }
  return { latitude: 12.2958, longitude: 76.6394 };
}

// Health endpoint (no startup DB probe)
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'HARVEST IQ API' });
});

// Location API 1: All Karnataka Districts (hierarchical with taluks and primary crop names)
app.get('/api/locations/districts', async (_req, res) => {
  try {
    await ensureSeeded();
    const [allDistricts, allTaluks, allDistrictCrops, allCrops] = await Promise.all([
      db.select().from(karnatakaDistricts).orderBy(asc(karnatakaDistricts.name)),
      db.select().from(karnatakaTaluks).orderBy(asc(karnatakaTaluks.name)),
      db.select().from(districtCrops),
      db.select().from(crops),
    ]);

    const cropById = new Map(allCrops.map((c) => [c.id, c]));
    const districts = allDistricts.map((d) => ({
      ...d,
      taluks: allTaluks.filter((t) => t.districtId === d.id),
      primaryCrops: allDistrictCrops
        .filter((dc) => dc.districtId === d.id)
        .map((dc) => {
          const crop = cropById.get(dc.cropId);
          return crop
            ? {
                cropId: crop.id,
                name: crop.name,
                category: crop.category,
                season: dc.season,
                isPrimary: dc.isPrimary,
              }
            : null;
        })
        .filter((item): item is NonNullable<typeof item> => item !== null),
    }));

    res.json({ districts });
  } catch (error) {
    console.error('Fetch districts failed:', error);
    res.status(500).json({ error: 'Unable to load Karnataka districts.' });
  }
});

// Location API 2: Dynamic Taluks for selected Karnataka District
app.get('/api/locations/taluks', async (req, res) => {
  try {
    await ensureSeeded();
    const districtName = String(req.query['district'] || '').trim();
    if (!districtName) {
      const allTaluks = await db.select().from(karnatakaTaluks).orderBy(asc(karnatakaTaluks.name));
      res.json({ district: null, taluks: allTaluks });
      return;
    }

    const districtRows = await db
      .select()
      .from(karnatakaDistricts)
      .where(ilike(karnatakaDistricts.name, districtName))
      .limit(1);

    if (districtRows.length === 0) {
      res.json({ district: null, taluks: [] });
      return;
    }

    const taluks = await db
      .select()
      .from(karnatakaTaluks)
      .where(eq(karnatakaTaluks.districtId, districtRows[0].id))
      .orderBy(asc(karnatakaTaluks.name));

    res.json({ district: districtRows[0], taluks });
  } catch (error) {
    console.error('Fetch taluks failed:', error);
    res.status(500).json({ error: 'Unable to load taluks for the selected district.' });
  }
});

// Location API 3: Crops recommended for a district + full searchable crop catalog
app.get('/api/locations/crops', async (req, res) => {
  try {
    await ensureSeeded();
    const districtName = String(req.query['district'] || '').trim();
    const [allCrops, allDistrictCrops, districtRows] = await Promise.all([
      db.select().from(crops).orderBy(asc(crops.name)),
      db.select().from(districtCrops),
      districtName
        ? db.select().from(karnatakaDistricts).where(ilike(karnatakaDistricts.name, districtName)).limit(1)
        : Promise.resolve([]),
    ]);

    const district = districtRows[0] ?? null;
    const cropById = new Map(allCrops.map((c) => [c.id, c]));
    const recommendedCrops = district
      ? allDistrictCrops
          .filter((dc) => dc.districtId === district.id)
          .map((dc) => {
            const crop = cropById.get(dc.cropId);
            return crop
              ? {
                  ...crop,
                  season: dc.season,
                  isPrimary: dc.isPrimary,
                }
              : null;
          })
          .filter((item): item is NonNullable<typeof item> => item !== null)
      : [];

    res.json({
      district,
      recommendedCrops,
      allCrops,
    });
  } catch (error) {
    console.error('Fetch location crops failed:', error);
    res.status(500).json({ error: 'Unable to load crop database.' });
  }
});

async function buildEnrichedAuthUser(userRecord: typeof users.$inferSelect) {
  const fp = await db
    .select()
    .from(farmerProfiles)
    .where(eq(farmerProfiles.userId, userRecord.id))
    .limit(1);
  return {
    ...userRecord,
    farmSizeAcres: fp[0]?.farmSizeAcres ?? null,
    preferredCrops: fp[0]?.preferredCrops ?? [],
  };
}

// Unified Role Handle Auth 1: Status of sample login handles for Farmer, Buyer, and Admin
app.get('/api/auth/handles/status', async (_req, res) => {
  try {
    await ensureSeeded();
    const envPass = process.env['ADMIN_PASSCODE']?.trim() || '';
    const [allCreds, legacyAdminCreds] = await Promise.all([
      db.select({ handle: accountCredentials.handle }).from(accountCredentials),
      db
        .select({ handle: adminCredentials.handle })
        .from(adminCredentials)
        .where(eq(adminCredentials.handle, SAMPLE_ADMIN_HANDLE))
        .limit(1),
    ]);

    const claimedHandles = new Set(allCreds.map((c) => c.handle.toLowerCase()));
    if (legacyAdminCreds.length > 0) {
      claimedHandles.add(SAMPLE_ADMIN_HANDLE);
    }

    res.json({
      farmer: {
        configured: claimedHandles.has(SAMPLE_ROLE_ACCOUNTS.farmer.handle),
        sampleHandle: SAMPLE_ROLE_ACCOUNTS.farmer.handle,
        displayName: SAMPLE_ROLE_ACCOUNTS.farmer.name,
        subtitle: 'Mysuru · Nanjangud Taluk',
      },
      buyer: {
        configured: claimedHandles.has(SAMPLE_ROLE_ACCOUNTS.buyer.handle),
        sampleHandle: SAMPLE_ROLE_ACCOUNTS.buyer.handle,
        displayName: `${SAMPLE_ROLE_ACCOUNTS.buyer.name} · ${SAMPLE_ROLE_ACCOUNTS.buyer.companyName}`,
        subtitle: 'Bengaluru Urban · Yeshwanthpur APMC',
      },
      admin: {
        configured: Boolean(envPass || claimedHandles.has(SAMPLE_ROLE_ACCOUNTS.admin.handle)),
        usesEnvSecret: Boolean(envPass),
        sampleHandle: SAMPLE_ROLE_ACCOUNTS.admin.handle,
        displayName: SAMPLE_ROLE_ACCOUNTS.admin.name,
        subtitle: 'Platform Administrator',
      },
    });
  } catch (error) {
    console.error('Role handles status failed:', error);
    res.status(500).json({ error: 'Unable to check role handle authentication status.' });
  }
});

// Unified Role Handle Auth 2: Atomic first-run claim for Farmer, Buyer, or Admin sample handle
app.post('/api/auth/handle/claim', async (req, res) => {
  try {
    await ensureSeeded();
    const roleRaw = String(req.body?.role || '').trim().toLowerCase();
    if (roleRaw !== 'farmer' && roleRaw !== 'buyer' && roleRaw !== 'admin') {
      res.status(400).json({ error: 'Select a valid role (farmer, buyer, or admin).' });
      return;
    }
    const role: HandleRole = roleRaw;

    if (role === 'admin') {
      const envPass = process.env['ADMIN_PASSCODE']?.trim() || '';
      if (envPass) {
        res.status(403).json({
          error: 'Admin access is configured via server environment secret. Sign in directly instead.',
        });
        return;
      }
    }

    const rawHandle = String(req.body?.handle || SAMPLE_ROLE_ACCOUNTS[role].handle).trim().toLowerCase();
    const sampleAccount = resolveSampleAccountByHandle(rawHandle, role);
    if (!sampleAccount) {
      res.status(400).json({
        error: `Use the sample ${role} handle (${SAMPLE_ROLE_ACCOUNTS[role].handle}).`,
      });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const existingCred = await db
      .select({ id: accountCredentials.id })
      .from(accountCredentials)
      .where(eq(accountCredentials.handle, sampleAccount.handle))
      .limit(1);

    const legacyAdminCred =
      role === 'admin'
        ? await db
            .select({ id: adminCredentials.id })
            .from(adminCredentials)
            .where(eq(adminCredentials.handle, SAMPLE_ADMIN_HANDLE))
            .limit(1)
        : [];

    if (existingCred.length > 0 || legacyAdminCred.length > 0) {
      res.status(403).json({
        error: `This sample ${role} handle has already been claimed. Please sign in with your password.`,
      });
      return;
    }

    const { hash, salt } = hashAdminPassword(password);
    const inserted = await db
      .insert(accountCredentials)
      .values({
        handle: sampleAccount.handle,
        uid: sampleAccount.uid,
        role: sampleAccount.role,
        passwordHash: hash,
        salt,
      })
      .onConflictDoNothing({ target: accountCredentials.handle })
      .returning({ id: accountCredentials.id });

    if (inserted.length === 0) {
      res.status(409).json({
        error: `This sample ${role} handle was just claimed. Please sign in with your configured password.`,
      });
      return;
    }

    const userRecord = await getOrCreateUserRecord(sampleAccount.uid, sampleAccount.handle, {
      name: sampleAccount.name,
      role: sampleAccount.role,
      location: sampleAccount.location,
      district: sampleAccount.district,
      taluk: sampleAccount.taluk,
    });

    const token = signSessionToken({
      uid: userRecord.uid,
      email: userRecord.email,
      name: userRecord.name,
      role: sampleAccount.role,
    });

    res.status(201).json({
      token,
      user: await buildEnrichedAuthUser(userRecord),
    });
  } catch (error) {
    console.error('Role handle claim failed:', error);
    res.status(500).json({ error: 'Unable to claim sample login handle.' });
  }
});

// Unified Role Handle Auth 3: Sign in with sample or registered handle + password
app.post('/api/auth/handle/login', async (req, res) => {
  try {
    await ensureSeeded();
    const expectedRoleRaw = String(req.body?.role || '').trim().toLowerCase();
    const expectedRole: HandleRole | undefined =
      expectedRoleRaw === 'farmer' || expectedRoleRaw === 'buyer' || expectedRoleRaw === 'admin'
        ? expectedRoleRaw
        : undefined;

    const rawHandle = String(req.body?.handle || '').trim().toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawHandle || !password) {
      res.status(400).json({ error: 'Login handle and password are required.' });
      return;
    }

    const sampleMatch = resolveSampleAccountByHandle(rawHandle);
    if (expectedRole && sampleMatch && sampleMatch.role !== expectedRole) {
      res.status(401).json({
        error: `This handle belongs to the ${sampleMatch.role} role. Switch to the ${sampleMatch.role} tab or enter a ${expectedRole} handle.`,
      });
      return;
    }

    const lookupHandle = sampleMatch ? sampleMatch.handle : rawHandle;

    // Server ADMIN_PASSCODE override for sample Admin handle
    if (sampleMatch?.role === 'admin') {
      const envPass = process.env['ADMIN_PASSCODE']?.trim() || '';
      if (envPass) {
        if (!verifyConstantTimeSecret(password, envPass)) {
          res.status(401).json({ error: 'Invalid login handle or password.' });
          return;
        }
        const adminUser = await getOrCreateUserRecord(sampleMatch.uid, sampleMatch.handle, {
          name: sampleMatch.name,
          role: 'admin',
          location: sampleMatch.location,
          district: sampleMatch.district,
          taluk: sampleMatch.taluk,
        });
        const token = signSessionToken({
          uid: adminUser.uid,
          email: adminUser.email,
          name: adminUser.name,
          role: 'admin',
        });
        res.json({ token, user: await buildEnrichedAuthUser(adminUser) });
        return;
      }
    }

    const creds = await db
      .select()
      .from(accountCredentials)
      .where(eq(accountCredentials.handle, lookupHandle))
      .limit(1);

    let matchedUid: string | null = null;
    let matchedRole: HandleRole | null = null;
    let storedHash: string | null = null;
    let storedSalt: string | null = null;

    if (creds.length > 0) {
      matchedUid = creds[0].uid;
      matchedRole = creds[0].role as HandleRole;
      storedHash = creds[0].passwordHash;
      storedSalt = creds[0].salt;
    } else if (sampleMatch?.role === 'admin') {
      const legacyAdmin = await db
        .select()
        .from(adminCredentials)
        .where(eq(adminCredentials.handle, SAMPLE_ADMIN_HANDLE))
        .limit(1);
      if (legacyAdmin.length > 0) {
        matchedUid = SAMPLE_ADMIN_UID;
        matchedRole = 'admin';
        storedHash = legacyAdmin[0].passwordHash;
        storedSalt = legacyAdmin[0].salt;
      }
    }

    if (!storedHash || !storedSalt || !matchedUid || !matchedRole) {
      if (sampleMatch) {
        res.status(403).json({
          error: `Sample ${sampleMatch.role} handle has not been claimed yet. Set an initial password first.`,
        });
        return;
      }
      res.status(401).json({ error: 'Invalid login handle or password.' });
      return;
    }

    if (expectedRole && matchedRole !== expectedRole) {
      res.status(401).json({
        error: `This handle is registered as a ${matchedRole}. Switch to the ${matchedRole} tab to sign in.`,
      });
      return;
    }

    if (!verifyAdminPassword(password, storedHash, storedSalt)) {
      res.status(401).json({ error: 'Invalid login handle or password.' });
      return;
    }

    const userRecord = sampleMatch
      ? await getOrCreateUserRecord(matchedUid, sampleMatch.handle, {
          name: sampleMatch.name,
          role: sampleMatch.role,
          location: sampleMatch.location,
          district: sampleMatch.district,
          taluk: sampleMatch.taluk,
        })
      : (await db.select().from(users).where(eq(users.uid, matchedUid)).limit(1))[0];

    if (!userRecord || userRecord.role !== matchedRole) {
      res.status(401).json({ error: 'Account record could not be verified.' });
      return;
    }

    const token = signSessionToken({
      uid: userRecord.uid,
      email: userRecord.email,
      name: userRecord.name,
      role: matchedRole,
    });

    res.json({
      token,
      user: await buildEnrichedAuthUser(userRecord),
    });
  } catch (error) {
    console.error('Handle login failed:', error);
    res.status(500).json({ error: 'Unable to sign in with login handle.' });
  }
});

// Unified Role Handle Auth 4: Register a new Farmer or Buyer with Handle + Password (no Google needed)
app.post('/api/auth/register', async (req, res) => {
  try {
    await ensureSeeded();
    const {
      role,
      handle,
      password,
      name,
      phone,
      location,
      state,
      district,
      taluk,
      farmSizeAcres,
      preferredCrops,
      companyName,
      buyerType,
    } = req.body ?? {};

    if (role !== 'farmer' && role !== 'buyer') {
      res.status(403).json({ error: 'New registrations are supported for Farmer and Buyer accounts only.' });
      return;
    }

    const cleanHandle = String(handle || '').trim().toLowerCase();
    if (!cleanHandle || cleanHandle.length < 3 || cleanHandle.length > 120) {
      res.status(400).json({ error: 'Provide a valid login handle or email (3–120 characters).' });
      return;
    }

    if (resolveSampleAccountByHandle(cleanHandle)) {
      res.status(409).json({
        error: 'This handle is reserved for a sample demo account. Sign in or claim it on the Login tab.',
      });
      return;
    }

    const rawPassword = typeof password === 'string' ? password : '';
    if (rawPassword.length < 8 || rawPassword.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const existingCred = await db
      .select({ id: accountCredentials.id })
      .from(accountCredentials)
      .where(eq(accountCredentials.handle, cleanHandle))
      .limit(1);
    if (existingCred.length > 0) {
      res.status(409).json({ error: 'An account with this login handle already exists. Please sign in.' });
      return;
    }

    const cleanName = String(name || '').trim() || cleanHandle.split('@')[0] || 'Harvest IQ User';
    const uid = `hiq_${crypto.randomUUID()}`;
    const { hash, salt } = hashAdminPassword(rawPassword);

    const insertedCred = await db
      .insert(accountCredentials)
      .values({
        handle: cleanHandle,
        uid,
        role,
        passwordHash: hash,
        salt,
      })
      .onConflictDoNothing({ target: accountCredentials.handle })
      .returning({ id: accountCredentials.id });

    if (insertedCred.length === 0) {
      res.status(409).json({ error: 'An account with this login handle already exists.' });
      return;
    }

    const insertedUsers = await db
      .insert(users)
      .values({
        uid,
        email: cleanHandle,
        name: cleanName,
        role,
        phone: String(phone || '').trim(),
        location: String(location || taluk || district || 'Mysuru').trim(),
        state: String(state || 'Karnataka').trim(),
        district: String(district || 'Mysuru').trim(),
        taluk: String(taluk || 'Nanjangud').trim(),
      })
      .returning();

    const userRecord = insertedUsers[0];
    const coords = await resolveDistrictCoordinates(userRecord.district ?? district);

    if (role === 'farmer') {
      await db.insert(farmerProfiles).values({
        userId: userRecord.id,
        farmSizeAcres: Number(farmSizeAcres) || 5.0,
        preferredCrops: Array.isArray(preferredCrops) ? preferredCrops : ['Tomato', 'Paddy'],
        latitude: coords.latitude,
        longitude: coords.longitude,
        verified: true,
      });
    } else {
      await db.insert(buyerProfiles).values({
        userId: userRecord.id,
        companyName: String(companyName || `${cleanName} Agro Procurement`).trim(),
        buyerType: String(buyerType || 'Wholesaler').trim(),
        location: userRecord.location || 'APMC Yard',
        district: userRecord.district || 'Bengaluru Urban',
        state: userRecord.state || 'Karnataka',
        latitude: coords.latitude,
        longitude: coords.longitude,
        isSimulated: false,
      });
    }

    const token = signSessionToken({
      uid: userRecord.uid,
      email: userRecord.email,
      name: userRecord.name,
      role,
    });

    res.status(201).json({
      token,
      user: await buildEnrichedAuthUser(userRecord),
    });
  } catch (error) {
    console.error('Handle registration failed:', error);
    res.status(500).json({ error: 'Unable to create account. Please try again.' });
  }
});

// Admin Handle Auth 1 (backwards-compatible endpoint): Status check
app.get('/api/admin/auth/status', async (_req, res) => {
  try {
    await ensureSeeded();
    const envPass = process.env['ADMIN_PASSCODE']?.trim() || '';
    const [newCreds, legacyCreds] = await Promise.all([
      db
        .select({ id: accountCredentials.id })
        .from(accountCredentials)
        .where(eq(accountCredentials.handle, SAMPLE_ADMIN_HANDLE))
        .limit(1),
      db
        .select({ id: adminCredentials.id })
        .from(adminCredentials)
        .where(eq(adminCredentials.handle, SAMPLE_ADMIN_HANDLE))
        .limit(1),
    ]);

    res.json({
      configured: Boolean(envPass || newCreds.length > 0 || legacyCreds.length > 0),
      usesEnvSecret: Boolean(envPass),
      sampleHandle: SAMPLE_ADMIN_HANDLE,
      displayName: SAMPLE_ADMIN_NAME,
    });
  } catch (error) {
    console.error('Admin auth status failed:', error);
    res.status(500).json({ error: 'Unable to check admin authentication status.' });
  }
});

// Admin Handle Auth 2 (backwards-compatible endpoint): Atomic first-run credential setup
app.post('/api/admin/auth/setup', async (req, res) => {
  try {
    await ensureSeeded();
    const envPass = process.env['ADMIN_PASSCODE']?.trim() || '';
    if (envPass) {
      res.status(403).json({
        error: 'Admin access is configured via server environment secret. Sign in directly instead.',
      });
      return;
    }

    const [existingNew, existingLegacy] = await Promise.all([
      db
        .select({ id: accountCredentials.id })
        .from(accountCredentials)
        .where(eq(accountCredentials.handle, SAMPLE_ADMIN_HANDLE))
        .limit(1),
      db
        .select({ id: adminCredentials.id })
        .from(adminCredentials)
        .where(eq(adminCredentials.handle, SAMPLE_ADMIN_HANDLE))
        .limit(1),
    ]);

    if (existingNew.length > 0 || existingLegacy.length > 0) {
      res.status(403).json({
        error: 'Sample admin handle has already been claimed. Sign in with your admin password.',
      });
      return;
    }

    const rawHandle = String(req.body?.handle || SAMPLE_ADMIN_HANDLE).trim().toLowerCase();
    const normalizedHandle = rawHandle === 'admin' ? SAMPLE_ADMIN_HANDLE : rawHandle;
    if (normalizedHandle !== SAMPLE_ADMIN_HANDLE) {
      res.status(400).json({ error: `Use the sample admin handle (${SAMPLE_ADMIN_HANDLE}).` });
      return;
    }

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Admin password must be between 8 and 128 characters.' });
      return;
    }

    const { hash, salt } = hashAdminPassword(password);
    const inserted = await db
      .insert(accountCredentials)
      .values({
        handle: SAMPLE_ADMIN_HANDLE,
        uid: SAMPLE_ADMIN_UID,
        role: 'admin',
        passwordHash: hash,
        salt,
      })
      .onConflictDoNothing({ target: accountCredentials.handle })
      .returning({ id: accountCredentials.id });

    if (inserted.length === 0) {
      res.status(409).json({
        error: 'Sample admin handle was just claimed. Please sign in with the configured password.',
      });
      return;
    }

    const userRecord = await getOrCreateUserRecord(SAMPLE_ADMIN_UID, SAMPLE_ADMIN_HANDLE, {
      name: SAMPLE_ADMIN_NAME,
      role: 'admin',
      location: 'Bengaluru',
      district: 'Bengaluru Urban',
      taluk: 'Bengaluru South',
    });

    const token = signAdminSessionToken({
      uid: userRecord.uid,
      email: userRecord.email,
      name: userRecord.name,
    });

    res.status(201).json({
      token,
      user: await buildEnrichedAuthUser(userRecord),
    });
  } catch (error) {
    console.error('Admin setup failed:', error);
    res.status(500).json({ error: 'Unable to configure sample admin credentials.' });
  }
});

// Admin Handle Auth 3 (backwards-compatible endpoint): Sign in with sample admin handle + password
app.post('/api/admin/auth/login', async (req, res) => {
  try {
    await ensureSeeded();
    const rawHandle = String(req.body?.handle || '').trim().toLowerCase();
    const normalizedHandle = rawHandle === 'admin' ? SAMPLE_ADMIN_HANDLE : rawHandle;
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!password) {
      res.status(400).json({ error: 'Admin handle and password are required.' });
      return;
    }

    if (normalizedHandle !== SAMPLE_ADMIN_HANDLE) {
      res.status(401).json({ error: 'Invalid admin handle or password.' });
      return;
    }

    const envPass = process.env['ADMIN_PASSCODE']?.trim() || '';
    if (envPass) {
      if (!verifyConstantTimeSecret(password, envPass)) {
        res.status(401).json({ error: 'Invalid admin handle or password.' });
        return;
      }
    } else {
      const [newCreds, legacyCreds] = await Promise.all([
        db
          .select()
          .from(accountCredentials)
          .where(eq(accountCredentials.handle, SAMPLE_ADMIN_HANDLE))
          .limit(1),
        db
          .select()
          .from(adminCredentials)
          .where(eq(adminCredentials.handle, SAMPLE_ADMIN_HANDLE))
          .limit(1),
      ]);

      const cred = newCreds[0] ?? legacyCreds[0];
      if (!cred) {
        res.status(403).json({
          error: 'Sample admin handle has not been claimed yet. Set your initial admin password first.',
        });
        return;
      }

      if (!verifyAdminPassword(password, cred.passwordHash, cred.salt)) {
        res.status(401).json({ error: 'Invalid admin handle or password.' });
        return;
      }
    }

    const userRecord = await getOrCreateUserRecord(SAMPLE_ADMIN_UID, SAMPLE_ADMIN_HANDLE, {
      name: SAMPLE_ADMIN_NAME,
      role: 'admin',
      location: 'Bengaluru',
      district: 'Bengaluru Urban',
      taluk: 'Bengaluru South',
    });

    const token = signAdminSessionToken({
      uid: userRecord.uid,
      email: userRecord.email,
      name: userRecord.name,
    });

    res.json({
      token,
      user: await buildEnrichedAuthUser(userRecord),
    });
  } catch (error) {
    console.error('Admin login failed:', error);
    res.status(500).json({ error: 'Unable to sign in as admin.' });
  }
});

// Auth user sync & registration profile completion
app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const uid = req.user!.uid;
    const email = req.user!.email ?? req.body?.email ?? '';
    const {
      name,
      role,
      phone,
      location,
      state,
      district,
      taluk,
      farmSizeAcres,
      preferredCrops,
      companyName,
      buyerType,
    } = req.body ?? {};

    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    let userRecord;

    const isAdminSession = req.user!.iss === 'harvest-iq-admin';
    const validRole =
      role === 'buyer' || role === 'farmer' || (role === 'admin' && isAdminSession)
        ? role
        : undefined;

    if (existing.length === 0) {
      const inserted = await db
        .insert(users)
        .values({
          uid,
          email,
          name: name || req.user!.name || email.split('@')[0] || 'Farmer',
          role: validRole || 'farmer',
          phone: phone || '',
          location: location || taluk || 'Nanjangud',
          state: state || 'Karnataka',
          district: district || 'Mysuru',
          taluk: taluk || 'Nanjangud',
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email },
        })
        .returning();
      userRecord = inserted[0];
    } else {
      const updatePayload: Partial<typeof users.$inferInsert> = {};
      if (name) updatePayload.name = name;
      if (validRole) updatePayload.role = validRole;
      if (phone !== undefined) updatePayload.phone = phone;
      if (location !== undefined) updatePayload.location = location;
      if (state) updatePayload.state = state;
      if (district) updatePayload.district = district;
      if (taluk !== undefined) updatePayload.taluk = taluk;

      if (Object.keys(updatePayload).length > 0) {
        const updated = await db
          .update(users)
          .set(updatePayload)
          .where(eq(users.id, existing[0].id))
          .returning();
        userRecord = updated[0];
      } else {
        userRecord = existing[0];
      }
    }

    const coords = await resolveDistrictCoordinates(userRecord.district ?? district);

    if (userRecord.role === 'farmer') {
      const fp = await db
        .select()
        .from(farmerProfiles)
        .where(eq(farmerProfiles.userId, userRecord.id))
        .limit(1);
      if (fp.length === 0) {
        await db.insert(farmerProfiles).values({
          userId: userRecord.id,
          farmSizeAcres: Number(farmSizeAcres) || 5.0,
          preferredCrops: Array.isArray(preferredCrops) ? preferredCrops : ['Tomato', 'Paddy'],
          latitude: coords.latitude,
          longitude: coords.longitude,
          verified: true,
        });
      } else if (farmSizeAcres !== undefined || Array.isArray(preferredCrops) || district) {
        await db
          .update(farmerProfiles)
          .set({
            ...(farmSizeAcres !== undefined ? { farmSizeAcres: Number(farmSizeAcres) } : {}),
            ...(Array.isArray(preferredCrops) ? { preferredCrops } : {}),
            ...(district ? { latitude: coords.latitude, longitude: coords.longitude } : {}),
            updatedAt: new Date(),
          })
          .where(eq(farmerProfiles.userId, userRecord.id));
      }
    } else if (userRecord.role === 'buyer') {
      const bp = await db
        .select()
        .from(buyerProfiles)
        .where(eq(buyerProfiles.userId, userRecord.id))
        .limit(1);
      if (bp.length === 0) {
        await db.insert(buyerProfiles).values({
          userId: userRecord.id,
          companyName: companyName || `${userRecord.name} Agro Procurement`,
          buyerType: buyerType || 'Wholesaler',
          location: userRecord.location || 'APMC Yard',
          district: userRecord.district || 'Bengaluru Urban',
          state: userRecord.state || 'Karnataka',
          latitude: coords.latitude,
          longitude: coords.longitude,
          isSimulated: false,
        });
      }
    }

    const farmerProfile = await db
      .select()
      .from(farmerProfiles)
      .where(eq(farmerProfiles.userId, userRecord.id))
      .limit(1);
    const buyerProfile = await db
      .select()
      .from(buyerProfiles)
      .where(eq(buyerProfiles.userId, userRecord.id))
      .limit(1);

    res.json({
      user: {
        ...userRecord,
        farmSizeAcres: farmerProfile[0]?.farmSizeAcres ?? null,
        preferredCrops: farmerProfile[0]?.preferredCrops ?? [],
      },
      farmerProfile: farmerProfile[0] ?? null,
      buyerProfile: buyerProfile[0] ?? null,
    });
  } catch (error) {
    console.error('Auth sync error:', error);
    res.status(500).json({ error: 'Unable to synchronize user profile. Please try again.' });
  }
});

// Bootstrap entire platform snapshot
app.get('/api/bootstrap', optionalAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();

    const [
      allCrops,
      allMarkets,
      allPrices,
      allBuyers,
      allRequirements,
      allListings,
      allOffers,
      allGroups,
      allMembers,
      allUsers,
      allFarmerProfiles,
      allDistricts,
      allTaluks,
      allDistrictCrops,
    ] = await Promise.all([
      db.select().from(crops).orderBy(asc(crops.name)),
      db.select().from(markets),
      db.select().from(marketPrices).orderBy(desc(marketPrices.recordedDate)),
      db.select().from(buyerProfiles),
      db.select().from(buyerRequirements).orderBy(desc(buyerRequirements.createdAt)),
      db.select().from(cropListings).orderBy(desc(cropListings.createdAt)),
      db.select().from(buyerOffers).orderBy(desc(buyerOffers.createdAt)),
      db.select().from(sellingGroups).orderBy(desc(sellingGroups.createdAt)),
      db.select().from(groupMembers),
      db
        .select({
          id: users.id,
          uid: users.uid,
          name: users.name,
          email: users.email,
          role: users.role,
          phone: users.phone,
          location: users.location,
          state: users.state,
          district: users.district,
          taluk: users.taluk,
          createdAt: users.createdAt,
        })
        .from(users),
      db.select().from(farmerProfiles),
      db.select().from(karnatakaDistricts).orderBy(asc(karnatakaDistricts.name)),
      db.select().from(karnatakaTaluks).orderBy(asc(karnatakaTaluks.name)),
      db.select().from(districtCrops),
    ]);

    const buyerMap = new Map(allBuyers.map((b) => [b.id, b]));
    const fpByUserId = new Map(allFarmerProfiles.map((fp) => [fp.userId, fp]));
    const enrichedUsers = allUsers.map((u) => {
      const fp = fpByUserId.get(u.id);
      return {
        ...u,
        farmSizeAcres: fp?.farmSizeAcres ?? null,
        preferredCrops: fp?.preferredCrops ?? [],
      };
    });
    const userMap = new Map(enrichedUsers.map((u) => [u.id, u]));
    const cropById = new Map(allCrops.map((c) => [c.id, c]));

    const enrichedDistricts = allDistricts.map((d) => ({
      ...d,
      taluks: allTaluks.filter((t) => t.districtId === d.id),
      primaryCrops: allDistrictCrops
        .filter((dc) => dc.districtId === d.id)
        .map((dc) => {
          const crop = cropById.get(dc.cropId);
          return crop
            ? {
                cropId: crop.id,
                name: crop.name,
                category: crop.category,
                season: dc.season,
                isPrimary: dc.isPrimary,
              }
            : null;
        })
        .filter((item): item is NonNullable<typeof item> => item !== null),
    }));

    const enrichedRequirements = allRequirements.map((r) => {
      const bp = buyerMap.get(r.buyerProfileId);
      return {
        ...r,
        companyName: bp?.companyName ?? 'Verified Agri Buyer',
        buyerType: bp?.buyerType ?? 'Wholesaler',
        rating: bp?.rating ?? 4.7,
      };
    });

    const enrichedListings = allListings.map((l) => {
      const farmer = userMap.get(l.farmerUserId);
      return {
        ...l,
        farmerName: farmer?.name ?? 'Partner Farmer',
        farmerPhone: farmer?.phone ?? '',
      };
    });

    const enrichedOffers = allOffers.map((o) => {
      const bp = buyerMap.get(o.buyerProfileId);
      const listing = allListings.find((l) => l.id === o.listingId);
      return {
        ...o,
        buyerName: bp?.companyName ?? 'Agri Buyer',
        buyerType: bp?.buyerType ?? 'Wholesaler',
        cropName: listing?.cropName ?? 'Produce',
        farmerUserId: listing?.farmerUserId ?? null,
      };
    });

    const enrichedGroups = allGroups.map((g) => ({
      ...g,
      members: allMembers.filter((m) => m.groupId === g.id),
    }));

    let currentUser = null;
    let effectiveUser = null;

    if (req.user) {
      const u = enrichedUsers.find((usr) => usr.uid === req.user!.uid);
      if (u) {
        currentUser = u;
        effectiveUser = u;
      }
    } else {
      const rawDemoRole = String(req.query['demoRole'] || 'farmer').toLowerCase();
      const targetDemoUid =
        rawDemoRole === 'buyer'
          ? 'demo-buyer-kaveri'
          : rawDemoRole === 'admin'
          ? 'demo-admin-iq'
          : 'demo-farmer-ramesh';
      effectiveUser =
        enrichedUsers.find((u) => u.uid === targetDemoUid) ??
        enrichedUsers.find((u) => u.role === rawDemoRole) ??
        enrichedUsers[0] ??
        null;
    }

    const effectiveRole = effectiveUser?.role ?? 'farmer';
    const userNotifications = effectiveUser
      ? await db
          .select()
          .from(notifications)
          .where(eq(notifications.userId, effectiveUser.id))
          .orderBy(desc(notifications.createdAt))
      : [];

    // Role-based data isolation:
    // - Farmer: own user profile, own crop listings, offers on own listings, market matching requirements, collective selling groups
    // - Buyer: own user & buyer profile, own posted requirements, own submitted purchase offers, active farmer produce marketplace
    // - Admin: full platform visibility across all users, listings, buyers, requirements, offers, groups
    let scopedUsers = enrichedUsers;
    let scopedBuyerProfiles = allBuyers;
    let scopedRequirements = enrichedRequirements;
    let scopedListings = enrichedListings;
    let scopedOffers = enrichedOffers;
    let scopedGroups = enrichedGroups;

    if (effectiveRole === 'farmer') {
      const myId = effectiveUser?.id ?? -1;
      scopedUsers = effectiveUser ? [effectiveUser] : [];
      scopedListings = enrichedListings.filter((l) => l.farmerUserId === myId);
      const myListingIds = new Set(scopedListings.map((l) => l.id));
      scopedOffers = enrichedOffers.filter((o) => myListingIds.has(o.listingId));
      scopedBuyerProfiles = [];
    } else if (effectiveRole === 'buyer') {
      const myId = effectiveUser?.id ?? -1;
      const myBp = allBuyers.find((b) => b.userId === myId);
      scopedUsers = effectiveUser ? [effectiveUser] : [];
      scopedBuyerProfiles = myBp ? [myBp] : [];
      scopedRequirements = myBp
        ? enrichedRequirements.filter((r) => r.buyerProfileId === myBp.id)
        : [];
      scopedOffers = myBp ? enrichedOffers.filter((o) => o.buyerProfileId === myBp.id) : [];
      const acceptedListingIds = new Set(
        scopedOffers.filter((o) => o.status === 'accepted').map((o) => o.listingId),
      );
      scopedListings = enrichedListings
        .filter((l) => l.status === 'active')
        .map((l) => ({
          ...l,
          farmerPhone: acceptedListingIds.has(l.id) ? l.farmerPhone : '',
        }));
      scopedGroups = [];
    }

    res.json({
      currentUser,
      crops: allCrops,
      districts: enrichedDistricts,
      taluks: allTaluks,
      districtCrops: allDistrictCrops,
      markets: allMarkets,
      marketPrices: allPrices.slice(0, 1800),
      buyerProfiles: scopedBuyerProfiles,
      buyerRequirements: scopedRequirements,
      listings: scopedListings,
      offers: scopedOffers,
      sellingGroups: scopedGroups,
      notifications: userNotifications,
      users: scopedUsers,
    });
  } catch (error) {
    console.error('Bootstrap failed:', error);
    res.status(500).json({ error: 'Database query failed. Please try again shortly.' });
  }
});

// Create new crop listing (requires Firebase Auth)
app.post('/api/listings', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const userRecord = await getOrCreateUserRecord(req.user!.uid, req.user!.email ?? '');
    if (userRecord.role !== 'farmer' && userRecord.role !== 'admin') {
      res.status(403).json({ error: 'Only farmer or admin accounts can create crop listings.' });
      return;
    }
    const {
      cropName,
      category,
      quantityKg,
      qualityGrade,
      harvestDate,
      expectedPricePerKg,
      farmLocation,
      district,
      taluk,
      state,
      latitude,
      longitude,
      imageUrls,
      aiConfidence,
      aiObservations,
      description,
    } = req.body ?? {};

    if (!cropName || !quantityKg || !expectedPricePerKg) {
      res.status(400).json({ error: 'Crop name, quantity, and expected price are required.' });
      return;
    }

    const chosenDistrict = district || userRecord.district || 'Mysuru';
    const chosenTaluk = taluk || userRecord.taluk || '';
    const coords =
      latitude && longitude
        ? { latitude: Number(latitude), longitude: Number(longitude) }
        : await resolveDistrictCoordinates(chosenDistrict);

    const matchedCrop = await db.select().from(crops).where(eq(crops.name, cropName)).limit(1);

    const inserted = await db
      .insert(cropListings)
      .values({
        farmerUserId: userRecord.id,
        cropId: matchedCrop[0]?.id ?? null,
        cropName,
        category: category || matchedCrop[0]?.category || 'Vegetables',
        quantityKg: Number(quantityKg),
        qualityGrade: qualityGrade || 'Grade A',
        harvestDate: harvestDate || new Date().toISOString().slice(0, 10),
        expectedPricePerKg: Number(expectedPricePerKg),
        farmLocation: farmLocation || (chosenTaluk ? `${chosenTaluk}, ${chosenDistrict}` : userRecord.location || 'Mysuru Farm'),
        district: chosenDistrict,
        taluk: chosenTaluk,
        state: state || userRecord.state || 'Karnataka',
        latitude: coords.latitude,
        longitude: coords.longitude,
        imageUrls: Array.isArray(imageUrls) && imageUrls.length > 0
          ? imageUrls
          : [matchedCrop[0]?.imageUrl || '/src/assets/images/crop_tomato_harvest_1796891290628.jpg'],
        aiConfidence: aiConfidence ? Number(aiConfidence) : null,
        aiObservations: aiObservations || null,
        description: description || '',
        status: 'active',
      })
      .returning();

    // Generate automatic notification for matching buyers
    await db.insert(notifications).values({
      userId: userRecord.id,
      type: 'match',
      title: `New Buyer Matches Ready for ${cropName}`,
      message: `Your ${quantityKg} kg ${cropName} listing in ${chosenTaluk ? `${chosenTaluk}, ` : ''}${chosenDistrict} was published and matched against active buyers.`,
      isRead: false,
    });

    res.status(201).json({ listing: { ...inserted[0], farmerName: userRecord.name } });
  } catch (error) {
    console.error('Create listing failed:', error);
    res.status(500).json({ error: 'Unable to publish crop listing.' });
  }
});

// Delete / update listing status
app.delete('/api/listings/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid listing ID' });
      return;
    }
    const userRecord = await getOrCreateUserRecord(req.user!.uid, req.user!.email ?? '');
    const existing = await db.select().from(cropListings).where(eq(cropListings.id, id)).limit(1);
    if (existing.length === 0) {
      res.status(404).json({ error: 'Listing not found' });
      return;
    }
    if (existing[0].farmerUserId !== userRecord.id && userRecord.role !== 'admin') {
      res.status(403).json({ error: 'You can only delete your own listings.' });
      return;
    }
    await db.delete(cropListings).where(eq(cropListings.id, id));
    res.json({ deleted: true, id });
  } catch (error) {
    console.error('Delete listing failed:', error);
    res.status(500).json({ error: 'Unable to delete listing.' });
  }
});

// Buyer Matching Calculation Endpoint (transparent net return model)
app.post('/api/matches/calculate', async (req, res) => {
  try {
    await ensureSeeded();
    const { cropName, quantityKg, qualityGrade, expectedPricePerKg, latitude, longitude, district } =
      req.body ?? {};

    if (!cropName || !quantityKg) {
      res.status(400).json({ error: 'cropName and quantityKg are required.' });
      return;
    }

    const districtStr = String(district || 'Mysuru');
    const coords =
      latitude && longitude
        ? { latitude: Number(latitude), longitude: Number(longitude) }
        : await resolveDistrictCoordinates(districtStr);

    const [allReqs, allBuyers] = await Promise.all([
      db.select().from(buyerRequirements),
      db.select().from(buyerProfiles),
    ]);

    const buyerMap = new Map(allBuyers.map((b) => [b.id, b]));
    const joined = allReqs.map((r) => {
      const bp = buyerMap.get(r.buyerProfileId);
      return {
        id: r.id,
        buyerProfileId: r.buyerProfileId,
        companyName: bp?.companyName ?? 'Agri Buyer',
        buyerType: bp?.buyerType ?? 'Wholesaler',
        cropName: r.cropName,
        requiredQuantityKg: r.requiredQuantityKg,
        offeredPricePerKg: r.offeredPricePerKg,
        requiredGrade: r.requiredGrade,
        deliveryLocation: r.deliveryLocation,
        district: r.district,
        state: r.state,
        latitude: r.latitude,
        longitude: r.longitude,
        rating: bp?.rating ?? 4.7,
        isSimulated: r.isSimulated,
      };
    });

    const matches = computeBuyerMatches(
      {
        cropName: String(cropName),
        quantityKg: Number(quantityKg),
        qualityGrade: String(qualityGrade || 'Grade A'),
        expectedPricePerKg: Number(expectedPricePerKg || 30),
        latitude: coords.latitude,
        longitude: coords.longitude,
        district: districtStr,
      },
      joined,
    );

    res.json({ matches });
  } catch (error) {
    console.error('Buyer match calculation error:', error);
    res.status(500).json({ error: 'Failed to compute buyer matches.' });
  }
});

// Price Forecast & ML Evaluation Endpoint
app.get('/api/predictions', async (req, res) => {
  try {
    await ensureSeeded();
    const cropName = String(req.query['crop'] || 'Tomato');
    const district = String(req.query['district'] || 'Mysuru');

    const rows = await db
      .select()
      .from(marketPrices)
      .where(eq(marketPrices.cropName, cropName));

    // Aggregate average price per date across markets
    const byDate = new Map<string, { sum: number; count: number }>();
    for (const r of rows) {
      const prev = byDate.get(r.recordedDate) ?? { sum: 0, count: 0 };
      byDate.set(r.recordedDate, { sum: prev.sum + r.pricePerKg, count: prev.count + 1 });
    }

    const series = Array.from(byDate.entries()).map(([date, agg]) => ({
      date,
      pricePerKg: Math.round((agg.sum / agg.count) * 100) / 100,
    }));

    if (series.length < 5) {
      res.status(404).json({ error: `Insufficient historical data for ${cropName}` });
      return;
    }

    const forecast = computePriceForecast(cropName, district, series);
    res.json({ forecast });
  } catch (error) {
    console.error('Prediction error:', error);
    res.status(500).json({ error: 'Failed to compute price prediction.' });
  }
});

// Buyer publishes a new crop requirement (requires Firebase Auth)
app.post('/api/buyer/requirements', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const userRecord = await getOrCreateUserRecord(req.user!.uid, req.user!.email ?? '', {
      role: 'buyer',
    });
    if (userRecord.role !== 'buyer' && userRecord.role !== 'admin') {
      res.status(403).json({ error: 'Only buyer or admin accounts can publish buyer requirements.' });
      return;
    }

    let bp = await db
      .select()
      .from(buyerProfiles)
      .where(eq(buyerProfiles.userId, userRecord.id))
      .limit(1);

    if (bp.length === 0) {
      bp = await db
        .insert(buyerProfiles)
        .values({
          userId: userRecord.id,
          companyName: req.body?.companyName || `${userRecord.name} Procurement`,
          buyerType: req.body?.buyerType || 'Wholesaler',
          location: req.body?.deliveryLocation || userRecord.location || 'APMC Hub',
          district: req.body?.district || userRecord.district || 'Bengaluru',
          state: req.body?.state || userRecord.state || 'Karnataka',
          latitude: Number(req.body?.latitude) || 12.9716,
          longitude: Number(req.body?.longitude) || 77.5946,
          isSimulated: false,
        })
        .returning();
    }

    const { cropName, category, requiredQuantityKg, offeredPricePerKg, requiredGrade, deliveryLocation, district, state } =
      req.body ?? {};

    if (!cropName || !requiredQuantityKg || !offeredPricePerKg) {
      res.status(400).json({ error: 'Crop name, required quantity, and offered price are required.' });
      return;
    }

    const chosenDistrict = district || bp[0].district || 'Bengaluru Urban';
    const coords = await resolveDistrictCoordinates(chosenDistrict);

    const inserted = await db
      .insert(buyerRequirements)
      .values({
        buyerProfileId: bp[0].id,
        cropName,
        category: category || 'Vegetables',
        requiredQuantityKg: Number(requiredQuantityKg),
        offeredPricePerKg: Number(offeredPricePerKg),
        requiredGrade: requiredGrade || 'Grade A',
        deliveryLocation: deliveryLocation || bp[0].location,
        district: chosenDistrict,
        state: state || bp[0].state,
        latitude: coords.latitude,
        longitude: coords.longitude,
        status: 'open',
        isSimulated: false,
      })
      .returning();

    res.status(201).json({
      requirement: {
        ...inserted[0],
        companyName: bp[0].companyName,
        buyerType: bp[0].buyerType,
        rating: bp[0].rating,
      },
    });
  } catch (error) {
    console.error('Create buyer requirement error:', error);
    res.status(500).json({ error: 'Unable to publish buyer requirement.' });
  }
});

// Buyer expresses purchase interest on a farmer listing
app.post('/api/buyer/offers', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const userRecord = await getOrCreateUserRecord(req.user!.uid, req.user!.email ?? '', {
      role: 'buyer',
    });
    if (userRecord.role !== 'buyer' && userRecord.role !== 'admin') {
      res.status(403).json({ error: 'Only buyer or admin accounts can submit purchase offers.' });
      return;
    }

    let bp = await db
      .select()
      .from(buyerProfiles)
      .where(eq(buyerProfiles.userId, userRecord.id))
      .limit(1);

    if (bp.length === 0) {
      bp = await db
        .insert(buyerProfiles)
        .values({
          userId: userRecord.id,
          companyName: `${userRecord.name} Agri Traders`,
          buyerType: 'Wholesaler',
          location: userRecord.location || 'APMC Market',
          district: userRecord.district || 'Bengaluru',
          state: userRecord.state || 'Karnataka',
          latitude: 12.9716,
          longitude: 77.5946,
          isSimulated: false,
        })
        .returning();
    }

    const { listingId, offeredPricePerKg, quantityKg, transportSupport, message } = req.body ?? {};
    const listingRows = await db
      .select()
      .from(cropListings)
      .where(eq(cropListings.id, Number(listingId)))
      .limit(1);
    if (listingRows.length === 0) {
      res.status(404).json({ error: 'Farmer listing not found.' });
      return;
    }

    const inserted = await db
      .insert(buyerOffers)
      .values({
        listingId: Number(listingId),
        buyerProfileId: bp[0].id,
        offeredPricePerKg: Number(offeredPricePerKg),
        quantityKg: Number(quantityKg),
        transportSupport: Boolean(transportSupport),
        message: message || 'Direct purchase interest submitted via HARVEST IQ.',
        status: 'pending',
        isSimulated: false,
      })
      .returning();

    await db.insert(notifications).values({
      userId: listingRows[0].farmerUserId,
      type: 'buyer_interest',
      title: `Purchase Offer from ${bp[0].companyName}`,
      message: `Offered ₹${offeredPricePerKg}/kg for ${quantityKg} kg of ${listingRows[0].cropName}.`,
      isRead: false,
    });

    res.status(201).json({ offer: inserted[0] });
  } catch (error) {
    console.error('Create offer error:', error);
    res.status(500).json({ error: 'Unable to send purchase offer.' });
  }
});

// Update offer status (accept/decline/pending with ownership check)
app.patch('/api/offers/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: 'Invalid offer ID' });
      return;
    }
    const { status } = req.body ?? {};
    if (!['accepted', 'declined', 'pending'].includes(status)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }
    const userRecord = await getOrCreateUserRecord(req.user!.uid, req.user!.email ?? '');
    const existingOfferRows = await db
      .select()
      .from(buyerOffers)
      .where(eq(buyerOffers.id, id))
      .limit(1);
    if (existingOfferRows.length === 0) {
      res.status(404).json({ error: 'Offer not found.' });
      return;
    }
    const listingRows = await db
      .select()
      .from(cropListings)
      .where(eq(cropListings.id, existingOfferRows[0].listingId))
      .limit(1);
    const isListingOwner = listingRows[0]?.farmerUserId === userRecord.id;
    if (!isListingOwner && userRecord.role !== 'admin') {
      res.status(403).json({ error: 'Only the listing farmer or an admin can update offer decisions.' });
      return;
    }
    const updated = await db
      .update(buyerOffers)
      .set({ status })
      .where(eq(buyerOffers.id, id))
      .returning();
    res.json({ offer: updated[0] });
  } catch (error) {
    console.error('Offer update error:', error);
    res.status(500).json({ error: 'Failed to update offer status.' });
  }
});

// Collective Selling: Create Group
app.post('/api/groups', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const userRecord = await getOrCreateUserRecord(req.user!.uid, req.user!.email ?? '');
    if (userRecord.role !== 'farmer' && userRecord.role !== 'admin') {
      res.status(403).json({ error: 'Only farmer or admin accounts can create selling pools.' });
      return;
    }
    const { name, cropName, district, state, targetQuantityKg, targetPricePerKg, initialContributionKg } =
      req.body ?? {};

    if (!name || !cropName || !targetQuantityKg || !targetPricePerKg) {
      res.status(400).json({ error: 'Group name, crop, target quantity, and target price are required.' });
      return;
    }

    const contrib = Number(initialContributionKg || 0);
    const created = await db
      .insert(sellingGroups)
      .values({
        name,
        cropName,
        district: district || userRecord.district || 'Mysuru',
        state: state || userRecord.state || 'Karnataka',
        targetQuantityKg: Number(targetQuantityKg),
        targetPricePerKg: Number(targetPricePerKg),
        currentQuantityKg: contrib,
        creatorUserId: userRecord.id,
        status: contrib >= Number(targetQuantityKg) ? 'ready' : 'forming',
      })
      .returning();

    if (contrib > 0) {
      await db.insert(groupMembers).values({
        groupId: created[0].id,
        userId: userRecord.id,
        farmerName: userRecord.name,
        contributedKg: contrib,
      });
    }

    const members = await db
      .select()
      .from(groupMembers)
      .where(eq(groupMembers.groupId, created[0].id));

    res.status(201).json({ group: { ...created[0], members } });
  } catch (error) {
    console.error('Create group error:', error);
    res.status(500).json({ error: 'Failed to create collective selling group.' });
  }
});

// Collective Selling: Join Group
app.post('/api/groups/:id/join', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const groupId = Number(req.params['id']);
    const userRecord = await getOrCreateUserRecord(req.user!.uid, req.user!.email ?? '');
    const contributedKg = Number(req.body?.contributedKg || 0);
    if (contributedKg <= 0) {
      res.status(400).json({ error: 'Contribution quantity must be greater than 0 kg.' });
      return;
    }

    const groups = await db
      .select()
      .from(sellingGroups)
      .where(eq(sellingGroups.id, groupId))
      .limit(1);
    if (groups.length === 0) {
      res.status(404).json({ error: 'Selling group not found.' });
      return;
    }

    await db.insert(groupMembers).values({
      groupId,
      userId: userRecord.id,
      farmerName: userRecord.name,
      contributedKg,
    });

    const newQty = groups[0].currentQuantityKg + contributedKg;
    const newStatus = newQty >= groups[0].targetQuantityKg ? 'ready' : 'forming';
    const updated = await db
      .update(sellingGroups)
      .set({ currentQuantityKg: newQty, status: newStatus })
      .where(eq(sellingGroups.id, groupId))
      .returning();

    const members = await db
      .select()
      .from(groupMembers)
      .where(eq(groupMembers.groupId, groupId));

    res.json({ group: { ...updated[0], members } });
  } catch (error) {
    console.error('Join group error:', error);
    res.status(500).json({ error: 'Failed to join selling group.' });
  }
});

// Mark notification read
app.patch('/api/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params['id']);
    const userRecord = await getOrCreateUserRecord(req.user!.uid, req.user!.email ?? '');
    const notifRows = await db.select().from(notifications).where(eq(notifications.id, id)).limit(1);
    if (notifRows.length === 0) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    if (notifRows[0].userId !== userRecord.id && userRecord.role !== 'admin') {
      res.status(403).json({ error: 'You can only update your own notifications.' });
      return;
    }
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Notification read error:', error);
    res.status(500).json({ error: 'Failed to mark notification read.' });
  }
});

// Admin: add expandable crop category (+ optionally map to Karnataka districts & seed price curve)
app.post('/api/admin/crops', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const userRecord = await getOrCreateUserRecord(req.user!.uid, req.user!.email ?? '');
    if (userRecord.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required to add crops.' });
      return;
    }
    const { name, category, baseMspInr, shelfLifeDays, description, districtNames } = req.body ?? {};
    if (!name || !category || !baseMspInr) {
      res.status(400).json({ error: 'Name, category, and base MSP are required.' });
      return;
    }
    const inserted = await db
      .insert(crops)
      .values({
        name: String(name).trim(),
        category: String(category).trim(),
        unit: 'kg',
        baseMspInr: Number(baseMspInr),
        shelfLifeDays: Number(shelfLifeDays || 14),
        description: description || `${name} agricultural produce.`,
        imageUrl: '/src/assets/images/hero_harvest_valley_1796891291089.jpg',
      })
      .onConflictDoNothing({ target: crops.name })
      .returning();

    const cropRow =
      inserted[0] ??
      (await db.select().from(crops).where(ilike(crops.name, String(name).trim())).limit(1))[0];

    // Seed initial 30-day baseline prices and buyer requirements if newly created so predictions & matching work immediately
    if (cropRow) {
      const existingPrices = await db
        .select()
        .from(marketPrices)
        .where(eq(marketPrices.cropName, cropRow.name))
        .limit(1);
      const allMarkets = await db.select().from(markets).limit(3);
      if (existingPrices.length === 0 && allMarkets.length > 0) {
        const today = new Date();
        const priceRows: Array<typeof marketPrices.$inferInsert> = [];
        for (let dayOffset = 29; dayOffset >= 0; dayOffset--) {
          const dt = new Date(today);
          dt.setDate(today.getDate() - dayOffset);
          const t = 29 - dayOffset;
          const base = cropRow.baseMspInr * 1.05;
          const wave = Math.sin((2 * Math.PI * t) / 7) * Math.max(0.2, base * 0.04);
          const price = Math.max(2, Math.round((base + base * 0.002 * t + wave) * 100) / 100);
          priceRows.push({
            marketId: allMarkets[t % allMarkets.length].id,
            cropId: cropRow.id,
            cropName: cropRow.name,
            pricePerKg: price,
            minPricePerKg: Math.round(price * 0.93 * 100) / 100,
            maxPricePerKg: Math.round(price * 1.07 * 100) / 100,
            demandIndex: 75,
            recordedDate: dt.toISOString().slice(0, 10),
            sourceLabel: 'Sample Historical Mandi Dataset',
          });
        }
        await db.insert(marketPrices).values(priceRows);
      }

      if (Array.isArray(districtNames) && districtNames.length > 0) {
        const allDistricts = await db.select().from(karnatakaDistricts);
        const nameSet = new Set(districtNames.map((d: string) => String(d).toLowerCase()));
        const mappings = allDistricts
          .filter((d) => nameSet.has(d.name.toLowerCase()))
          .map((d) => ({
            districtId: d.id,
            cropId: cropRow.id,
            season: 'Kharif / Rabi',
            isPrimary: true,
          }));
        if (mappings.length > 0) {
          await db.insert(districtCrops).values(mappings).onConflictDoNothing();
        }
      }
    }

    res.status(201).json({ crop: cropRow });
  } catch (error) {
    console.error('Admin add crop error:', error);
    res.status(500).json({ error: 'Unable to add crop category.' });
  }
});

// Admin: map existing crop to a Karnataka district
app.post('/api/admin/district-crops', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const userRecord = await getOrCreateUserRecord(req.user!.uid, req.user!.email ?? '');
    if (userRecord.role !== 'admin') {
      res.status(403).json({ error: 'Administrator privileges required to update district-crop links.' });
      return;
    }
    const { districtId, cropId, season, isPrimary } = req.body ?? {};
    if (!districtId || !cropId) {
      res.status(400).json({ error: 'districtId and cropId are required.' });
      return;
    }
    const inserted = await db
      .insert(districtCrops)
      .values({
        districtId: Number(districtId),
        cropId: Number(cropId),
        season: season || 'Kharif / Rabi',
        isPrimary: isPrimary !== false,
      })
      .onConflictDoNothing()
      .returning();
    res.status(201).json({ mapping: inserted[0] ?? { districtId, cropId } });
  } catch (error) {
    console.error('Map district crop error:', error);
    res.status(500).json({ error: 'Unable to map crop to district.' });
  }
});

// Gemini AI 1: Smart Crop Camera Image Recognition & Description Generation
app.post('/api/ai/analyze-crop', async (req, res) => {
  try {
    const { imageBase64, mimeType, lang } = req.body ?? {};
    if (!imageBase64) {
      res.status(400).json({ error: 'Image data is required for crop recognition.' });
      return;
    }
    await ensureSeeded();
    const allCrops = await db.select().from(crops).orderBy(asc(crops.name));
    const cropNamesList = allCrops.map((c) => c.name).join(', ');
    const ai = getGeminiClient();
    const cleanedBase64 = String(imageBase64).replace(/^data:[^;]+;base64,/, '');
    const outputLangInstruction =
      lang === 'kn'
        ? 'Write visualObservations and suggestedDescription in natural Kannada (ಕನ್ನಡ), while keeping cropName in standard English from the allowed list and suggestedGrade as one of Grade A+, Grade A, or Grade B.'
        : 'Write visualObservations and suggestedDescription in clear English.';

    const response = await generateContentWithRetry(ai, {
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType || 'image/jpeg',
              data: cleanedBase64,
            },
          },
          {
            text: `Identify the agricultural crop in this photograph for an Indian farmer marketplace listing in Karnataka.
Choose cropName from [${cropNamesList}] if it matches, or give the exact common crop name.
Provide preliminary visual quality observations (ripeness, color uniformity, visible blemishes) and explicitly note that visual photo assessment is preliminary and physical moisture/weight grading is still needed.
${outputLangInstruction}`,
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            cropName: { type: Type.STRING },
            category: { type: Type.STRING },
            confidence: { type: Type.NUMBER },
            suggestedGrade: { type: Type.STRING },
            visualObservations: { type: Type.STRING },
            suggestedDescription: { type: Type.STRING },
            suggestedPricePerKgInr: { type: Type.NUMBER },
          },
        },
      },
    });

    const parsed = parseGeminiJson(response.text);
    res.json({ analysis: parsed });
  } catch (error) {
    console.error('Gemini crop analysis error:', error);
    const formatted = formatGeminiError(error, 'Crop image analysis failed.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Gemini AI 2: AgriBot Conversational Assistant grounded in live PostgreSQL data
app.post('/api/ai/agribot', async (req, res) => {
  try {
    await ensureSeeded();
    const { message, history, lang } = req.body ?? {};
    const cleanMessage = typeof message === 'string' ? message.trim() : '';
    if (!cleanMessage) {
      res.status(400).json({ error: 'Please type a question before sending.' });
      return;
    }

    const [allCrops, allReqs, allBuyers, latestPrices] = await Promise.all([
      db.select().from(crops),
      db.select().from(buyerRequirements),
      db.select().from(buyerProfiles),
      db.select().from(marketPrices).orderBy(desc(marketPrices.recordedDate)).limit(120),
    ]);

    const lowerMsg = cleanMessage.toLowerCase();
    const mentionedCrops = new Set(
      allCrops
        .filter((c) => lowerMsg.includes(c.name.toLowerCase()))
        .map((c) => c.name.toLowerCase()),
    );

    const buyerMap = new Map(allBuyers.map((b) => [b.id, b]));
    const prioritizedReqs = [
      ...allReqs.filter((r) => mentionedCrops.has(r.cropName.toLowerCase())),
      ...allReqs.filter((r) => !mentionedCrops.has(r.cropName.toLowerCase())).slice(0, 16),
    ].slice(0, 32);

    const prioritizedPrices = [
      ...latestPrices.filter((p) => mentionedCrops.has(p.cropName.toLowerCase())),
      ...latestPrices.filter((p) => !mentionedCrops.has(p.cropName.toLowerCase())).slice(0, 14),
    ].slice(0, 26);

    const contextSummary = {
      sampleCrops: allCrops.map((c) => `${c.name}(${c.category}):₹${c.baseMspInr}/kg`),
      recentSimulatedMandiPrices: prioritizedPrices.map((p) => ({
        crop: p.cropName,
        pricePerKg: p.pricePerKg,
        date: p.recordedDate,
      })),
      simulatedBuyerOffers: prioritizedReqs.map((r) => ({
        buyer: buyerMap.get(r.buyerProfileId)?.companyName ?? 'Buyer',
        crop: r.cropName,
        offeredPricePerKg: r.offeredPricePerKg,
        requiredQtyKg: r.requiredQuantityKg,
        district: r.district,
      })),
    };

    const ai = getGeminiBetaClient();
    const formattedHistory = Array.isArray(history)
      ? history
          .filter((h): h is { role: string; text: string } => Boolean(h && typeof h.text === 'string' && h.text.trim()))
          .slice(-6)
          .map((h) => `${h.role}: ${h.text}`)
          .join('\n')
      : '';

    const replyLanguageRule =
      lang === 'kn'
        ? 'Reply in clear, helpful Kannada (ಕನ್ನಡ) suitable for Karnataka farmers (you may include standard ₹/kg figures and English buyer company names).'
        : 'Reply in clear, practical English (unless the user explicitly wrote in another language such as Kannada or Hindi, in which case match their language).';

    const response = await generateContentWithRetry(ai, {
      contents: `${formattedHistory ? `Recent Conversation:\n${formattedHistory}\n\n` : ''}Farmer Question: ${cleanMessage}`,
      config: {
        systemInstruction: `You are AgriBot, the smart farming companion inside HARVEST IQ.
${replyLanguageRule}
Answer clearly, practically, and concisely using ONLY the live database context below for prices, buyer offers, and transport economics (typical freight ~₹350–₹950 base + ₹11–18/km).
Never invent guaranteed market prices—always state that mandi prices and buyer offers shown are sample/simulated estimates.
Live Platform Context: ${JSON.stringify(contextSummary)}`,
      },
    });

    res.json({ reply: response.text?.trim() || 'I could not generate a response right now.' });
  } catch (error) {
    console.error('Gemini AgriBot error:', error);
    const formatted = formatGeminiError(error, 'AgriBot service failed.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Gemini AI 3A: Server-side Speech-to-Text Transcription using gemini-3.5-transcribe (v1beta)
app.post('/api/ai/transcribe-audio', async (req, res) => {
  try {
    const { audioBase64, mimeType, language } = req.body ?? {};
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Recorded audio data is required for transcription.' });
      return;
    }
    const cleanedBase64 = audioBase64.replace(/^data:[^;]+;base64,/, '').trim();
    if (!cleanedBase64) {
      res.status(400).json({ error: 'Recorded audio clip was empty. Please speak clearly and try again.' });
      return;
    }

    const langHint =
      language === 'kn-IN'
        ? 'Kannada (ಕನ್ನಡ)'
        : language === 'hi-IN'
        ? 'Hindi (हिन्दी)'
        : 'Indian English';

    const aiBeta = getGeminiBetaClient();
    const response = await generateContentWithRetry(
      aiBeta,
      {
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: typeof mimeType === 'string' && mimeType ? mimeType.split(';')[0] : 'audio/webm',
                data: cleanedBase64,
              },
            },
            {
              text: `Transcribe the spoken agricultural voice command in ${langHint} accurately. Return ONLY the plain spoken transcript text with no extra commentary or labels.`,
            },
          ],
        },
      },
      ['gemini-3.5-transcribe', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite'],
    );

    const transcript = (response.text ?? '').trim();
    if (!transcript) {
      res.status(422).json({ error: 'No speech could be detected in that recording. Please try speaking again.' });
      return;
    }
    res.json({ transcript });
  } catch (error) {
    console.error('Gemini Audio Transcription error:', error);
    const formatted = formatGeminiError(error, 'Audio transcription failed.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Gemini AI 3B: AgriVoice Multilingual Intent & Voice-Assisted Listing Extraction
app.post('/api/ai/voice-intent', async (req, res) => {
  try {
    await ensureSeeded();
    const { transcript, language } = req.body ?? {};
    const cleanTranscript = typeof transcript === 'string' ? transcript.trim() : '';
    if (!cleanTranscript) {
      res.status(400).json({ error: 'Voice transcript is required.' });
      return;
    }

    const [allCrops, allReqs, allBuyers, recentPrices] = await Promise.all([
      db.select().from(crops).orderBy(asc(crops.name)),
      db.select().from(buyerRequirements),
      db.select().from(buyerProfiles),
      db.select().from(marketPrices).orderBy(desc(marketPrices.recordedDate)).limit(60),
    ]);

    const lowerTranscript = cleanTranscript.toLowerCase();
    const mentionedCrops = new Set(
      allCrops
        .filter((c) => lowerTranscript.includes(c.name.toLowerCase()))
        .map((c) => c.name.toLowerCase()),
    );

    const cropNamesList = allCrops.map((c) => c.name).join(', ');
    const buyerMap = new Map(allBuyers.map((b) => [b.id, b]));
    const prioritizedReqs = [
      ...allReqs.filter((r) => mentionedCrops.has(r.cropName.toLowerCase())),
      ...allReqs.filter((r) => !mentionedCrops.has(r.cropName.toLowerCase())).slice(0, 12),
    ].slice(0, 24);
    const prioritizedPrices = [
      ...recentPrices.filter((p) => mentionedCrops.has(p.cropName.toLowerCase())),
      ...recentPrices.filter((p) => !mentionedCrops.has(p.cropName.toLowerCase())).slice(0, 10),
    ].slice(0, 18);

    const context = {
      prices: prioritizedPrices.map((p) => ({ crop: p.cropName, pricePerKg: p.pricePerKg })),
      buyers: prioritizedReqs.map((r) => ({
        company: buyerMap.get(r.buyerProfileId)?.companyName ?? 'Buyer',
        crop: r.cropName,
        pricePerKg: r.offeredPricePerKg,
        qtyKg: r.requiredQuantityKg,
        district: r.district,
      })),
    };

    const langLabel =
      language === 'kn-IN' ? 'Kannada (ಕನ್ನಡ)' : language === 'hi-IN' ? 'Hindi (हिन्दी)' : 'Indian English';

    const ai = getGeminiBetaClient();
    const response = await generateContentWithRetry(ai, {
      contents: `Farmer voice input (${langLabel}): "${cleanTranscript}"`,
      config: {
        systemInstruction: `You are AgriVoice, HARVEST IQ's multilingual voice assistant.
Respond in ${langLabel}. Ground all price or buyer references strictly in this platform data: ${JSON.stringify(context)}.
Classify "intent" as one of: "create_listing", "price_check", "buyer_match", or "general_help".
If the farmer wants to sell or list a crop (e.g., "I have 500 kg of tomatoes to sell", "ನನ್ನ ಬಳಿ 500 ಕೆಜಿ ಟೊಮೆಟೊ ಇದೆ", "मेरे पास 500 किलो टमाटर हैं"):
- Set intent = "create_listing"
- ALWAYS populate extractedCrop using the closest standard English crop name from [${cropNamesList}] (e.g. tomatoes/ಟೊಮೆಟೊ/टमाटर -> "Tomato", rice/ಭತ್ತ/ಅಕ್ಕಿ/धान -> "Paddy", ರಾಗಿ -> "Ragi", ಈರುಳ್ಳಿ/onion -> "Onion").
- Populate extractedQuantityKg (as a number in kg) and extractedPricePerKg if mentioned.
- List any missing fields among ["qualityGrade", "expectedPricePerKg", "farmLocation"] in missingFields.
- Set needsConfirmation = true and ask the farmer to review & confirm the listing in replyText (in ${langLabel})—NEVER auto-publish.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          required: ['intent', 'replyText'],
          properties: {
            intent: { type: Type.STRING },
            replyText: { type: Type.STRING },
            extractedCrop: { type: Type.STRING },
            extractedQuantityKg: { type: Type.NUMBER },
            extractedPricePerKg: { type: Type.NUMBER },
            missingFields: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            needsConfirmation: { type: Type.BOOLEAN },
          },
        },
      },
    });

    const parsed = parseGeminiJson<{
      intent?: string;
      replyText?: string;
      extractedCrop?: string;
      extractedQuantityKg?: number;
      extractedPricePerKg?: number;
      missingFields?: string[];
      needsConfirmation?: boolean;
    }>(response.text);

    res.json({
      result: {
        intent: parsed.intent || 'general_help',
        replyText: parsed.replyText || 'Processed your voice request.',
        extractedCrop: parsed.extractedCrop,
        extractedQuantityKg: parsed.extractedQuantityKg,
        extractedPricePerKg: parsed.extractedPricePerKg,
        missingFields: Array.isArray(parsed.missingFields) ? parsed.missingFields : [],
        needsConfirmation: Boolean(parsed.needsConfirmation),
      },
    });
  } catch (error) {
    console.error('Gemini AgriVoice error:', error);
    const formatted = formatGeminiError(error, 'AgriVoice service failed.');
    res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  const PORT = 3000;

  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HARVEST IQ server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
