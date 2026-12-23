import fs from 'node:fs/promises';
import path from 'node:path';

import { generateHourlySlotsFromSchedule } from '../src/app/utils/dhakaTime';
import { logger } from '../src/app/utils/logger';
import { isR2PublicConfigured, r2Storage } from '../src/app/utils/r2Storage';
import { getPrismaClient } from '../src/lib/prisma';

const SEED_ASSETS_DIR = path.resolve(__dirname, 'seed-assets');
const ALL_WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

interface SeedStudioDefinition {
  slug: string;
  name: string;
  categorySlug: string;
  area: string;
  address: string;
  description: string;
  isFeatured: boolean;
  coverAsset: string;
  galleryAssets: [string, string];
  facilityNames: string[];
  equipment: Array<{
    name: string;
    description: string;
    price: number;
    pricingType: 'PER_HOUR' | 'PER_SESSION';
    availableQuantity: number;
  }>;
  rooms: Array<{
    name: string;
    description: string;
    capacity: number;
    hourlyRate: number;
    startTime: string;
    endTime: string;
    offDays: number[];
  }>;
}

const DEMO_STUDIOS: readonly SeedStudioDefinition[] = [
  {
    slug: 'banani-daylight-loft',
    name: 'Banani Daylight Loft',
    categorySlug: 'photography-studio',
    area: 'Banani',
    address: 'House 42, Road 11, Block F, Banani',
    description:
      'North-facing commercial photography loft featuring a seamless matte-white corner cyclorama, tall steel loft windows, and calibrated Profoto & Aputure strobes.',
    isFeatured: true,
    coverAsset: 'photo-cyclorama.jpg',
    galleryAssets: ['portrait-loft.jpg', 'amber-stage.jpg'],
    facilityNames: [
      'High-Speed Wi-Fi',
      'Air Conditioning',
      'Makeup & Dressing Room',
      'Cyclorama Wall'
    ],
    equipment: [
      {
        name: 'Profoto D2 1000Ws Two-Light Kit',
        description: 'Includes Air Remote TTL and octagonal modifier.',
        price: 120000,
        pricingType: 'PER_SESSION',
        availableQuantity: 2
      },
      {
        name: 'TetherTools MacBook Workstation',
        description: 'Calibrated 27-inch studio reference monitor cart.',
        price: 40000,
        pricingType: 'PER_HOUR',
        availableQuantity: 1
      }
    ],
    rooms: [
      {
        name: 'North Daylight Cyclorama',
        description:
          '24ft matte-white L-cyc bay ideal for lookbooks, campaigns, and editorial portraits.',
        capacity: 12,
        hourlyRate: 350000,
        startTime: '08:00',
        endTime: '22:00',
        offDays: []
      },
      {
        name: 'Terracotta Portrait Suite',
        description:
          'Intimate textured portrait bay with hand-painted backdrops and warm tungsten key light.',
        capacity: 6,
        hourlyRate: 240000,
        startTime: '09:00',
        endTime: '21:00',
        offDays: [5]
      }
    ]
  },
  {
    slug: 'dhanmondi-prism-editorial',
    name: 'Prism Editorial Studio',
    categorySlug: 'photography-studio',
    area: 'Dhanmondi',
    address: 'House 19, Road 7A, Satmasjid Road, Dhanmondi',
    description:
      'Editorial fashion and beauty portrait studio with full ceiling track lighting, private styling suite, and warm natural wood accents.',
    isFeatured: false,
    coverAsset: 'portrait-loft.jpg',
    galleryAssets: ['photo-cyclorama.jpg', 'creator-minimal.jpg'],
    facilityNames: [
      'High-Speed Wi-Fi',
      'Air Conditioning',
      'Makeup & Dressing Room',
      'Generator / Power Backup'
    ],
    equipment: [
      {
        name: 'Broncolor Para 88 Umbrella Kit',
        description: 'Signature parabolic beauty light modifier with C-stand.',
        price: 100000,
        pricingType: 'PER_SESSION',
        availableQuantity: 1
      }
    ],
    rooms: [
      {
        name: 'Editorial Beauty Bay',
        description:
          'Curated portrait room with seamless Colorama rolls and parabolic modifier rigging.',
        capacity: 8,
        hourlyRate: 280000,
        startTime: '09:00',
        endTime: '21:00',
        offDays: []
      }
    ]
  },
  {
    slug: 'tejgaon-amber-cyc-house',
    name: 'Amber Cyc Production House',
    categorySlug: 'photography-studio',
    area: 'Tejgaon',
    address: 'Plot 114, Bir Uttam Mir Shawkat Sarak, Tejgaon',
    description:
      'Drive-in ground floor commercial photography and motion bay built for automotive, furniture, and large-crew advertising shoots.',
    isFeatured: true,
    coverAsset: 'amber-stage.jpg',
    galleryAssets: ['video-soundstage.jpg', 'photo-cyclorama.jpg'],
    facilityNames: [
      'Dedicated Parking',
      'Freight / Gear Elevator',
      'Generator / Power Backup',
      'Cyclorama Wall'
    ],
    equipment: [
      {
        name: 'Aputure 600d Pro Daylight LED',
        description: 'High-output Fresnel with heavy rolling stand and sandbags.',
        price: 90000,
        pricingType: 'PER_SESSION',
        availableQuantity: 3
      }
    ],
    rooms: [
      {
        name: 'Drive-In Commercial Stage',
        description: 'High-ceiling soundstage-grade photography bay with 3-phase power hookups.',
        capacity: 20,
        hourlyRate: 480000,
        startTime: '08:00',
        endTime: '23:00',
        offDays: []
      }
    ]
  },
  {
    slug: 'gulshan-echo-walnut-podcast',
    name: 'Echo Room Gulshan',
    categorySlug: 'podcast-studio',
    area: 'Gulshan',
    address: 'Level 5, Gulshan Avenue, Gulshan 2',
    description:
      'Architecturally treated walnut-slat podcast room equipped with broadcast dynamic microphones, 4K multi-cam framing, and engineer desk support.',
    isFeatured: true,
    coverAsset: 'podcast-walnut.jpg',
    galleryAssets: ['podcast-duo.jpg', 'creator-desk.jpg'],
    facilityNames: [
      'High-Speed Wi-Fi',
      'Air Conditioning',
      'Acoustic Soundproofing',
      'Client Waiting Lounge'
    ],
    equipment: [
      {
        name: '4K Multi-Cam Video Podcast Pack',
        description: 'Three Sony FX30 angles synchronized with timecode.',
        price: 80000,
        pricingType: 'PER_HOUR',
        availableQuantity: 1
      }
    ],
    rooms: [
      {
        name: 'Walnut Table Podcast Suite',
        description:
          'Four-mic broadcast table with Shure SM7B arms, acoustic diffusers, and warm amber lighting.',
        capacity: 5,
        hourlyRate: 220000,
        startTime: '09:00',
        endTime: '22:00',
        offDays: []
      }
    ]
  },
  {
    slug: 'uttara-airwave-pod',
    name: 'Airwave Creator Pod',
    categorySlug: 'podcast-studio',
    area: 'Uttara',
    address: 'House 8, Sonargaon Janapath, Sector 11, Uttara',
    description:
      'Turnkey two-person creator podcast booth with acoustic foam treatment, RODEcaster Pro II workflow, and instant multitrack SD delivery.',
    isFeatured: false,
    coverAsset: 'podcast-duo.jpg',
    galleryAssets: ['podcast-walnut.jpg', 'vocal-booth.jpg'],
    facilityNames: ['High-Speed Wi-Fi', 'Air Conditioning', 'Acoustic Soundproofing'],
    equipment: [
      {
        name: 'Dedicated Audio Engineer Support',
        description: 'Live level monitoring and raw WAV export cleanup.',
        price: 60000,
        pricingType: 'PER_SESSION',
        availableQuantity: 1
      }
    ],
    rooms: [
      {
        name: 'Dual RODEcaster Pod Booth',
        description:
          'Quiet, zero-echo booth built for founder interviews and weekly YouTube podcasts.',
        capacity: 3,
        hourlyRate: 160000,
        startTime: '10:00',
        endTime: '22:00',
        offDays: []
      }
    ]
  },
  {
    slug: 'tejgaon-mono-sound-control',
    name: 'Mono Sound Control',
    categorySlug: 'music-recording-studio',
    area: 'Tejgaon',
    address: 'Level 3, Link Road, Tejgaon Industrial Area',
    description:
      'Floating-floor analog-hybrid mixing and mastering suite paired with treated Genelec monitoring and Neve/API outboard preamps.',
    isFeatured: false,
    coverAsset: 'music-control.jpg',
    galleryAssets: ['vocal-booth.jpg', 'rehearsal-band.jpg'],
    facilityNames: [
      'High-Speed Wi-Fi',
      'Air Conditioning',
      'Acoustic Soundproofing',
      'Generator / Power Backup'
    ],
    equipment: [
      {
        name: 'Neumann U87 Ai Studio Package',
        description: 'Classic flagship vocal and instrument condenser microphone.',
        price: 100000,
        pricingType: 'PER_SESSION',
        availableQuantity: 1
      }
    ],
    rooms: [
      {
        name: 'Analog Control & Mixing Suite',
        description:
          'Tuned control room with 32-channel console, outboard compressors, and vocal sightline.',
        capacity: 6,
        hourlyRate: 450000,
        startTime: '10:00',
        endTime: '23:00',
        offDays: []
      }
    ]
  },
  {
    slug: 'baridhara-amber-vocal-house',
    name: 'Amber Vocal House',
    categorySlug: 'music-recording-studio',
    area: 'Baridhara',
    address: 'Lane 4, Baridhara DOHS',
    description:
      'Focused vocal tracking, ADR, and voiceover house featuring isolated oak-slat booths and clean Apollo X conversion.',
    isFeatured: false,
    coverAsset: 'vocal-booth.jpg',
    galleryAssets: ['music-control.jpg', 'rehearsal-ensemble.jpg'],
    facilityNames: [
      'High-Speed Wi-Fi',
      'Air Conditioning',
      'Acoustic Soundproofing',
      'Client Waiting Lounge'
    ],
    equipment: [
      {
        name: 'Voiceover Director Remote Link',
        description: 'Low-latency Source-Connect session routing for remote clients.',
        price: 50000,
        pricingType: 'PER_SESSION',
        availableQuantity: 1
      }
    ],
    rooms: [
      {
        name: 'Isolated Vocal Tracking Booth',
        description: 'Whisper-quiet vocal & dubbing room with dual headphone cue mixes.',
        capacity: 3,
        hourlyRate: 200000,
        startTime: '09:00',
        endTime: '21:00',
        offDays: []
      }
    ]
  },
  {
    slug: 'gulshan-noir-cinema-stage',
    name: 'Noir Cinema Stage',
    categorySlug: 'video-production-studio',
    area: 'Gulshan',
    address: 'Plot 28, Gulshan 1 Link Road',
    description:
      'Black-box overhead truss soundstage in Gulshan built for commercial film crews, music videos, and green-screen VFX shoots.',
    isFeatured: false,
    coverAsset: 'video-soundstage.jpg',
    galleryAssets: ['green-screen.jpg', 'amber-stage.jpg'],
    facilityNames: [
      'Air Conditioning',
      'Freight / Gear Elevator',
      'Generator / Power Backup',
      'Green Screen Setup',
      'Makeup & Dressing Room'
    ],
    equipment: [
      {
        name: 'Astera Titan Tube 8-Pack',
        description: 'Wireless DMX pixel tubes with charging case.',
        price: 150000,
        pricingType: 'PER_SESSION',
        availableQuantity: 1
      }
    ],
    rooms: [
      {
        name: 'Black Box Truss Soundstage',
        description:
          'Full grid ceiling stage for multi-light narrative and commercial video productions.',
        capacity: 22,
        hourlyRate: 650000,
        startTime: '08:00',
        endTime: '23:00',
        offDays: []
      }
    ]
  },
  {
    slug: 'bashundhara-chromalab-bay',
    name: 'ChromaLab Production Bay',
    categorySlug: 'video-production-studio',
    area: 'Bashundhara R/A',
    address: 'Plot 65, Road 4, Block D, Bashundhara R/A',
    description:
      'Pre-lit chroma green screen cyclorama studio with rolling director monitor cart and silent inverter cooling.',
    isFeatured: false,
    coverAsset: 'green-screen.jpg',
    galleryAssets: ['video-soundstage.jpg', 'photo-cyclorama.jpg'],
    facilityNames: [
      'High-Speed Wi-Fi',
      'Air Conditioning',
      'Dedicated Parking',
      'Green Screen Setup'
    ],
    equipment: [
      {
        name: 'Cinema Teleprompter & Tripod Rig',
        description: '17-inch beam-splitter prompter with wireless pedal.',
        price: 50000,
        pricingType: 'PER_SESSION',
        availableQuantity: 1
      }
    ],
    rooms: [
      {
        name: 'Pre-Lit Chroma Cyc Bay',
        description:
          'Evenly lit seamless green cove ready for instant keying and corporate shoots.',
        capacity: 12,
        hourlyRate: 380000,
        startTime: '09:00',
        endTime: '22:00',
        offDays: []
      }
    ]
  },
  {
    slug: 'banani-velvet-linen-reels',
    name: 'Velvet & Linen Creator House',
    categorySlug: 'content-creation-studio',
    area: 'Banani',
    address: 'House 17, Road 6, Block C, Banani',
    description:
      'Curated daylight lifestyle loft styled for brand reels, fashion lookbooks, and aesthetic vertical video campaigns.',
    isFeatured: false,
    coverAsset: 'creator-minimal.jpg',
    galleryAssets: ['portrait-loft.jpg', 'creator-desk.jpg'],
    facilityNames: ['High-Speed Wi-Fi', 'Air Conditioning', 'Makeup & Dressing Room'],
    equipment: [
      {
        name: 'Amaran 200x Bi-Color + Softbox',
        description: 'Continuous key light with diffused dome.',
        price: 35000,
        pricingType: 'PER_SESSION',
        availableQuantity: 2
      }
    ],
    rooms: [
      {
        name: 'Golden Hour Reel Loft',
        description: 'Warm boucle lounge, sheer curtains, and mobile creator lighting carts.',
        capacity: 5,
        hourlyRate: 190000,
        startTime: '09:00',
        endTime: '20:00',
        offDays: []
      }
    ]
  },
  {
    slug: 'lalmatia-deskframe-studio',
    name: 'DeskFrame Tech Studio',
    categorySlug: 'content-creation-studio',
    area: 'Lalmatia',
    address: 'House 3/11, Block B, Lalmatia',
    description:
      'Pre-rigged YouTube talking-head and overhead tabletop tech review studio with warm practical accent lights.',
    isFeatured: false,
    coverAsset: 'creator-desk.jpg',
    galleryAssets: ['creator-minimal.jpg', 'podcast-duo.jpg'],
    facilityNames: ['High-Speed Wi-Fi', 'Air Conditioning', 'Acoustic Soundproofing'],
    equipment: [
      {
        name: 'Motorized Overhead Camera Arm',
        description: 'Counterweighted boom mount for flatlay unboxings.',
        price: 30000,
        pricingType: 'PER_SESSION',
        availableQuantity: 1
      }
    ],
    rooms: [
      {
        name: 'Overhead & Creator Desk Set',
        description:
          'Plug-and-shoot walnut desk set with pre-focused key lighting and wireless lavs.',
        capacity: 3,
        hourlyRate: 150000,
        startTime: '10:00',
        endTime: '22:00',
        offDays: []
      }
    ]
  },
  {
    slug: 'mirpur-vault-band-rehearsal',
    name: 'Vault Band Rehearsal',
    categorySlug: 'rehearsal-studio',
    area: 'Mirpur',
    address: 'Avenue 3, Road 9, Mirpur DOHS',
    description:
      'Acoustic-isolated live band rehearsal room equipped with Pearl maple drums, tube guitar/bass stacks, and dual PA wedges.',
    isFeatured: false,
    coverAsset: 'rehearsal-band.jpg',
    galleryAssets: ['music-control.jpg', 'rehearsal-ensemble.jpg'],
    facilityNames: [
      'Air Conditioning',
      'Acoustic Soundproofing',
      'Dedicated Parking',
      'Generator / Power Backup'
    ],
    equipment: [
      {
        name: '16-Channel Live Multitrack Capture',
        description: 'Record full band rehearsal stems directly to USB drive.',
        price: 70000,
        pricingType: 'PER_SESSION',
        availableQuantity: 1
      }
    ],
    rooms: [
      {
        name: 'Full Backline Band Room',
        description:
          'Treated 420 sq ft band lockup with full drum hardware, amps, and vocal mics included.',
        capacity: 8,
        hourlyRate: 180000,
        startTime: '11:00',
        endTime: '23:00',
        offDays: []
      }
    ]
  },
  {
    slug: 'panthapath-kinetic-stage',
    name: 'Kinetic Choreography Stage',
    categorySlug: 'rehearsal-studio',
    area: 'Panthapath',
    address: '58 Green Road, Panthapath',
    description:
      'Sprung-floor dance, theater, and ensemble rehearsal complex featuring full wall mirrors and programmable stage wash lighting.',
    isFeatured: false,
    coverAsset: 'rehearsal-dance.jpg',
    galleryAssets: ['rehearsal-ensemble.jpg', 'rehearsal-band.jpg'],
    facilityNames: [
      'Air Conditioning',
      'Acoustic Soundproofing',
      'Client Waiting Lounge',
      'Makeup & Dressing Room'
    ],
    equipment: [
      {
        name: 'DMX Warm Wash Stage Lighting',
        description: 'Controlled color temperature and dimmer presets for video capture.',
        price: 60000,
        pricingType: 'PER_SESSION',
        availableQuantity: 1
      }
    ],
    rooms: [
      {
        name: 'Mirrored Sprung Floor Stage',
        description:
          'Harlequin sprung floor studio for choreography camps, theater blocking, and acoustic ensembles.',
        capacity: 18,
        hourlyRate: 260000,
        startTime: '08:00',
        endTime: '22:00',
        offDays: []
      }
    ]
  }
];

const ensureUploadedSeedAsset = async (slug: string, roleName: string, assetFilename: string) => {
  const filePath = path.join(SEED_ASSETS_DIR, assetFilename);
  const buffer = await fs.readFile(filePath);
  const key = `seed/studios/${slug}/${roleName}-${assetFilename}`;
  return r2Storage.uploadSeedImageToR2({ key, buffer });
};

export async function seedDemoOwnerAndStudios(): Promise<void> {
  if (!isR2PublicConfigured()) {
    logger.warn('R2 public bucket not configured; skipping demo studios photo upload seed.');
    return;
  }

  const prisma = getPrismaClient();
  const ownerEmail =
    process.env.DEMO_OWNER_EMAIL?.trim().toLowerCase() || 'demo.owner@lensora.studio';

  const owner = await prisma.user.findUnique({
    where: { email: ownerEmail },
    select: { id: true }
  });

  if (!owner) {
    logger.warn(`Demo owner user (${ownerEmail}) not found; skipping demo studios seed.`);
    return;
  }

  const [categories, facilities] = await Promise.all([
    prisma.category.findMany({ select: { id: true, slug: true } }),
    prisma.facility.findMany({ select: { id: true, name: true } })
  ]);

  const catBySlug = new Map(categories.map((c) => [c.slug, c.id]));
  const facByName = new Map(facilities.map((f) => [f.name, f.id]));

  let createdCount = 0;
  let roomCount = 0;

  for (const def of DEMO_STUDIOS) {
    const categoryId = catBySlug.get(def.categorySlug);
    if (!categoryId) {
      logger.warn(`Category ${def.categorySlug} missing for seed studio ${def.slug}; skipping.`);
      continue;
    }

    const existing = await prisma.studio.findUnique({
      where: { slug: def.slug },
      select: {
        id: true,
        rooms: { select: { id: true, availabilityRules: true } }
      }
    });

    if (existing) {
      // Idempotency: preserve existing studio & only top up missing future slots cleanly
      for (let i = 0; i < existing.rooms.length; i += 1) {
        const dbRoom = existing.rooms[i];
        const defRoom = def.rooms[i] ?? def.rooms[0];
        const openDays = ALL_WEEKDAYS.filter((d) => !defRoom.offDays.includes(d));
        const slots = generateHourlySlotsFromSchedule({
          openDays,
          startTime: defRoom.startTime,
          endTime: defRoom.endTime,
          horizonDays: 184
        });
        if (slots.length > 0) {
          await prisma.slot.createMany({
            data: slots.map((s) => ({
              roomId: dbRoom.id,
              startTime: s.startTime,
              endTime: s.endTime,
              status: s.status
            })),
            skipDuplicates: true
          });
        }
      }
      roomCount += existing.rooms.length;
      continue;
    }

    // Upload cover & gallery images to Cloudflare R2 before writing URLs to PostgreSQL
    const coverUpload = await ensureUploadedSeedAsset(def.slug, 'cover', def.coverAsset);
    const gallery1Upload = await ensureUploadedSeedAsset(
      def.slug,
      'gallery1',
      def.galleryAssets[0]
    );
    const gallery2Upload = await ensureUploadedSeedAsset(
      def.slug,
      'gallery2',
      def.galleryAssets[1]
    );

    const galleryRows = [
      { imageUrl: coverUpload.url!, storageKey: coverUpload.key, sortOrder: 0 },
      { imageUrl: gallery1Upload.url!, storageKey: gallery1Upload.key, sortOrder: 1 },
      { imageUrl: gallery2Upload.url!, storageKey: gallery2Upload.key, sortOrder: 2 }
    ];

    const facilityIds = def.facilityNames
      .map((name) => facByName.get(name))
      .filter((id): id is string => Boolean(id));

    await prisma.studio.create({
      data: {
        ownerId: owner.id,
        categoryId,
        name: def.name,
        slug: def.slug,
        description: def.description,
        address: def.address,
        city: 'Dhaka',
        area: def.area,
        coverImage: coverUpload.url,
        status: 'APPROVED',
        isFeatured: def.isFeatured,
        isActive: true,
        images: {
          createMany: {
            data: galleryRows
          }
        },
        ...(facilityIds.length > 0
          ? {
              facilities: {
                createMany: {
                  data: facilityIds.map((facilityId) => ({ facilityId }))
                }
              }
            }
          : {}),
        ...(def.equipment.length > 0
          ? {
              equipment: {
                createMany: {
                  data: def.equipment.map((eq) => ({
                    name: eq.name,
                    description: eq.description,
                    price: eq.price,
                    pricingType: eq.pricingType,
                    availableQuantity: eq.availableQuantity,
                    isActive: true
                  }))
                }
              }
            }
          : {}),
        rooms: {
          create: def.rooms.map((r) => {
            const openDays = ALL_WEEKDAYS.filter((d) => !r.offDays.includes(d));
            const generatedSlots = generateHourlySlotsFromSchedule({
              openDays,
              startTime: r.startTime,
              endTime: r.endTime,
              horizonDays: 184
            });
            return {
              name: r.name,
              description: r.description,
              capacity: r.capacity,
              hourlyRate: r.hourlyRate,
              currency: 'USD',
              isActive: true,
              availabilityRules: {
                createMany: {
                  data: ALL_WEEKDAYS.map((dayOfWeek) => ({
                    dayOfWeek,
                    startTime: r.startTime,
                    endTime: r.endTime,
                    isActive: openDays.includes(dayOfWeek)
                  }))
                }
              },
              ...(generatedSlots.length > 0
                ? {
                    slots: {
                      createMany: {
                        data: generatedSlots.map((slot) => ({
                          startTime: slot.startTime,
                          endTime: slot.endTime,
                          status: slot.status
                        })),
                        skipDuplicates: true
                      }
                    }
                  }
                : {})
            };
          })
        }
      }
    });

    createdCount += 1;
    roomCount += def.rooms.length;
  }

  logger.info(
    `Demo Dhaka studios seed finished (${createdCount} created now, ${DEMO_STUDIOS.length} total demo studios / ${roomCount} rooms verified).`
  );
}
