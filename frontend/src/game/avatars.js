/**
 * 10 default anime-inspired alchemist sticker avatars for candidate profiles,
 * plus helpers to customize with a resized photo or render crisp SVG/IMG badges.
 */

export const ANIME_AVATARS = [
  {
    id: 'aqua-mina',
    name: 'Mina',
    title: 'Aqua Distiller',
    bgFrom: '#103546',
    bgTo: '#0A1C28',
    accent: '#6FE8F7',
    hair: '#35C9E3',
    skin: '#FFE4D2',
    outfit: '#19546E',
    eye: '#17A6C4',
    accessory: 'hairpin',
  },
  {
    id: 'amber-ren',
    name: 'Ren',
    title: 'Brass Goggles',
    bgFrom: '#3B2811',
    bgTo: '#191410',
    accent: '#FFD07A',
    hair: '#4A3122',
    skin: '#FCDDC7',
    outfit: '#7C5324',
    eye: '#E59B2E',
    accessory: 'goggles',
  },
  {
    id: 'crimson-akane',
    name: 'Akane',
    title: 'Ember Witch',
    bgFrom: '#45161B',
    bgTo: '#1A0D13',
    accent: '#FF8A80',
    hair: '#C7383E',
    skin: '#FFE8DC',
    outfit: '#6D202A',
    eye: '#FF6B5E',
    accessory: 'hat',
  },
  {
    id: 'kitsune-yori',
    name: 'Yori',
    title: 'Vapor Kitsune',
    bgFrom: '#2F1F3F',
    bgTo: '#141022',
    accent: '#F5C97B',
    hair: '#F5EFE6',
    skin: '#FFE8DD',
    outfit: '#6F3448',
    eye: '#E04F45',
    accessory: 'kitsune',
  },
  {
    id: 'neko-momo',
    name: 'Momo',
    title: 'Canal Familiar',
    bgFrom: '#16353B',
    bgTo: '#0E1B24',
    accent: '#9AF3FA',
    hair: '#F7B7C8',
    skin: '#FFE8DE',
    outfit: '#265363',
    eye: '#34D1E3',
    accessory: 'neko',
  },
  {
    id: 'knight-sora',
    name: 'Sora',
    title: 'Sluice Knight',
    bgFrom: '#162C46',
    bgTo: '#0B1624',
    accent: '#8EC5FF',
    hair: '#2E568E',
    skin: '#FFE2CE',
    outfit: '#324B6B',
    eye: '#60B7FF',
    accessory: 'crest',
  },
  {
    id: 'sage-haru',
    name: 'Haru',
    title: 'Delta Sage',
    bgFrom: '#18372D',
    bgTo: '#0D1B18',
    accent: '#7EF0C1',
    hair: '#7BD8B3',
    skin: '#FFE5D3',
    outfit: '#265848',
    eye: '#3CD19A',
    accessory: 'glasses',
  },
  {
    id: 'star-yuna',
    name: 'Yuna',
    title: 'Phase Diviner',
    bgFrom: '#29224A',
    bgTo: '#121024',
    accent: '#D2B5FF',
    hair: '#8776DE',
    skin: '#FFE9E0',
    outfit: '#3F3473',
    eye: '#B493FF',
    accessory: 'halo',
  },
  {
    id: 'tinker-kai',
    name: 'Kai',
    title: 'Valve Tinker',
    bgFrom: '#3B2B17',
    bgTo: '#191410',
    accent: '#FFBA69',
    hair: '#E08934',
    skin: '#F8D4BC',
    outfit: '#2C4252',
    eye: '#4AD3E3',
    accessory: 'visor',
  },
  {
    id: 'sovereign-rei',
    name: 'Rei',
    title: 'Apex Sovereign',
    bgFrom: '#3B1B2B',
    bgTo: '#13131E',
    accent: '#F5D68B',
    hair: '#1E2538',
    skin: '#FFE7DC',
    outfit: '#54263D',
    eye: '#F5B84B',
    accessory: 'crown',
  },
];

export const DEFAULT_AVATAR_ID = ANIME_AVATARS[0].id;
export const MAX_CUSTOM_AVATAR_DATA_URL_LENGTH = 180000;

export function getAnimeAvatarById(id) {
  return ANIME_AVATARS.find((a) => a.id === id) ?? ANIME_AVATARS[0];
}

export function sanitizeAvatar(raw) {
  if (!raw || typeof raw !== 'object') {
    return { kind: 'preset', id: DEFAULT_AVATAR_ID };
  }
  if (
    raw.kind === 'custom' &&
    typeof raw.dataUrl === 'string' &&
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(raw.dataUrl) &&
    raw.dataUrl.length <= MAX_CUSTOM_AVATAR_DATA_URL_LENGTH
  ) {
    const presetFallbackId =
      typeof raw.presetFallbackId === 'string' &&
      ANIME_AVATARS.some((a) => a.id === raw.presetFallbackId)
        ? raw.presetFallbackId
        : DEFAULT_AVATAR_ID;
    return {
      kind: 'custom',
      dataUrl: raw.dataUrl,
      presetFallbackId,
    };
  }
  const id =
    typeof raw.id === 'string' && ANIME_AVATARS.some((a) => a.id === raw.id)
      ? raw.id
      : DEFAULT_AVATAR_ID;
  return { kind: 'preset', id };
}

function renderAccessoryBack(a) {
  if (a.accessory === 'hat') {
    return `
      <path d="M16 29 L32 6 L48 29 Z" fill="#3B1822" stroke="${a.accent}" stroke-width="1.4" />
      <ellipse cx="32" cy="29" rx="22" ry="5" fill="#4E1F2C" stroke="${a.accent}" stroke-width="1.4" />
    `;
  }
  if (a.accessory === 'neko') {
    return `
      <polygon points="15,28 19,10 29,21" fill="${a.hair}" stroke="#121A22" stroke-width="1.4" />
      <polygon points="18,25 20,14 26,21" fill="#FFB2C6" />
      <polygon points="49,28 45,10 35,21" fill="${a.hair}" stroke="#121A22" stroke-width="1.4" />
      <polygon points="46,25 44,14 38,21" fill="#FFB2C6" />
    `;
  }
  if (a.accessory === 'kitsune') {
    return `
      <polygon points="14,27 17,9 28,20" fill="#F5EFE6" stroke="${a.accent}" stroke-width="1.3" />
      <polygon points="17,24 19,13 25,19" fill="#E04F45" />
      <polygon points="50,27 47,9 36,20" fill="#F5EFE6" stroke="${a.accent}" stroke-width="1.3" />
      <polygon points="47,24 45,13 39,19" fill="#E04F45" />
    `;
  }
  if (a.accessory === 'halo') {
    return `<ellipse cx="32" cy="11" rx="13" ry="3.6" fill="none" stroke="${a.accent}" stroke-width="1.8" opacity="0.92" />`;
  }
  return '';
}

function renderAccessoryFront(a) {
  if (a.accessory === 'goggles') {
    return `
      <rect x="17" y="19" width="12" height="8" rx="3.5" fill="#182733" stroke="${a.accent}" stroke-width="1.6" />
      <rect x="35" y="19" width="12" height="8" rx="3.5" fill="#182733" stroke="${a.accent}" stroke-width="1.6" />
      <line x1="29" y1="23" x2="35" y2="23" stroke="${a.accent}" stroke-width="1.8" />
      <circle cx="21.5" cy="22.5" r="1.6" fill="#9AF3FA" opacity="0.85" />
      <circle cx="39.5" cy="22.5" r="1.6" fill="#9AF3FA" opacity="0.85" />
    `;
  }
  if (a.accessory === 'hairpin') {
    return `
      <polygon points="44,24 48,20 50,26 45,28" fill="${a.accent}" stroke="#0D1821" stroke-width="1" />
    `;
  }
  if (a.accessory === 'glasses') {
    return `
      <rect x="20" y="31" width="9" height="6.5" rx="2" fill="rgba(130,240,220,0.14)" stroke="${a.accent}" stroke-width="1.3" />
      <rect x="35" y="31" width="9" height="6.5" rx="2" fill="rgba(130,240,220,0.14)" stroke="${a.accent}" stroke-width="1.3" />
      <line x1="29" y1="34" x2="35" y2="34" stroke="${a.accent}" stroke-width="1.3" />
    `;
  }
  if (a.accessory === 'visor') {
    return `
      <path d="M18 30 H46 L43 37 H21 Z" fill="rgba(74, 211, 227, 0.28)" stroke="${a.accent}" stroke-width="1.4" />
    `;
  }
  if (a.accessory === 'crest') {
    return `
      <polygon points="32,15 35,20 32,25 29,20" fill="${a.accent}" stroke="#122134" stroke-width="1" />
    `;
  }
  if (a.accessory === 'crown') {
    return `
      <polygon points="22,20 25,11 32,16 39,11 42,20" fill="${a.accent}" stroke="#2A1622" stroke-width="1.2" />
    `;
  }
  return '';
}

export function renderAnimePresetSvg(presetId, size = 48) {
  const a = getAnimeAvatarById(presetId);
  const gradId = `av-grad-${a.id}`;
  return `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true" class="w-full h-full block shrink-0">
      <defs>
        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="${a.bgFrom}" />
          <stop offset="100%" stop-color="${a.bgTo}" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="32" fill="url(#${gradId})" />
      <circle cx="32" cy="32" r="29" fill="none" stroke="${a.accent}" stroke-width="1.3" opacity="0.45" />
      ${renderAccessoryBack(a)}
      <!-- Anime shoulders & alchemist collar -->
      <path d="M14 62 C16 49 23 46 32 46 C41 46 48 49 50 62 Z" fill="${a.outfit}" stroke="#0E151C" stroke-width="1.4" />
      <path d="M25 46 L32 54 L39 46" fill="none" stroke="${a.accent}" stroke-width="1.6" stroke-linejoin="round" />
      <!-- Back hair -->
      <path d="M17 31 C16 17 24 12 32 12 C40 12 48 17 47 31 L48 44 C44 47 40 48 32 48 C24 48 20 47 16 44 Z" fill="${a.hair}" />
      <!-- Face -->
      <path d="M21 27 C21 20 26 17 32 17 C38 17 43 20 43 27 C43 37 38 44 32 44 C26 44 21 37 21 27 Z" fill="${a.skin}" />
      <!-- Blush cheeks -->
      <ellipse cx="24.5" cy="36" rx="2.4" ry="1.2" fill="#FF8C8C" opacity="0.48" />
      <ellipse cx="39.5" cy="36" rx="2.4" ry="1.2" fill="#FF8C8C" opacity="0.48" />
      <!-- Anime eyes -->
      <ellipse cx="26.5" cy="32.5" rx="2.6" ry="3.3" fill="#131922" />
      <ellipse cx="26.5" cy="32.8" rx="1.8" ry="2.2" fill="${a.eye}" />
      <circle cx="25.6" cy="31.3" r="1.05" fill="#FFFFFF" />
      <ellipse cx="37.5" cy="32.5" rx="2.6" ry="3.3" fill="#131922" />
      <ellipse cx="37.5" cy="32.8" rx="1.8" ry="2.2" fill="${a.eye}" />
      <circle cx="36.6" cy="31.3" r="1.05" fill="#FFFFFF" />
      <!-- Smile -->
      <path d="M29.8 39.2 Q32 41 34.2 39.2" fill="none" stroke="#9B5B53" stroke-width="1.3" stroke-linecap="round" />
      <!-- Front bangs -->
      <path d="M19 28 C20 18 27 14 33 14 C40 14 44 19 45 28 C42 23 39 22 36 25 C34 21 31 21 28 26 C25 22 22 23 19 28 Z" fill="${a.hair}" />
      ${renderAccessoryFront(a)}
    </svg>
  `;
}

export function renderAvatarHtml(avatar, { size = 40, alt = 'Candidate avatar' } = {}) {
  const safe = sanitizeAvatar(avatar);
  if (safe.kind === 'custom') {
    const safeAlt = String(alt).replace(/"/g, '&quot;');
    return `<img src="${safe.dataUrl}" alt="${safeAlt}" class="w-full h-full object-cover block rounded-full" />`;
  }
  return renderAnimePresetSvg(safe.id, size);
}

const avatarImageCache = new Map();

/**
 * Resolves a candidate's avatar into a cacheable image source + rim accent color
 * suitable for Canvas 2D rendering during gameplay.
 */
export function resolveAvatarCanvasAsset(avatar) {
  const safe = sanitizeAvatar(avatar);
  if (safe.kind === 'custom') {
    const fallback = getAnimeAvatarById(safe.presetFallbackId);
    return {
      key: `custom:${safe.dataUrl}`,
      kind: 'custom',
      src: safe.dataUrl,
      accent: fallback.accent,
      id: fallback.id,
    };
  }
  const preset = getAnimeAvatarById(safe.id);
  const svg = renderAnimePresetSvg(preset.id, 64).trim();
  return {
    key: `preset:${preset.id}`,
    kind: 'preset',
    src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    accent: preset.accent,
    id: preset.id,
  };
}

export function getCachedAvatarImage(avatar) {
  if (!avatar) return null;
  const asset = resolveAvatarCanvasAsset(avatar);
  if (typeof Image === 'undefined') {
    return { ...asset, image: null, ready: false };
  }
  let entry = avatarImageCache.get(asset.key);
  if (!entry) {
    const img = new Image();
    img.decoding = 'async';
    img.src = asset.src;
    entry = { ...asset, image: img };
    avatarImageCache.set(asset.key, entry);
  }
  const ready = Boolean(entry.image && entry.image.complete && entry.image.naturalWidth > 0);
  return { ...entry, ready };
}

/**
 * Resizes and center-crops an uploaded image file to a lightweight 128x128
 * square data URL suitable for localStorage & JSON API persistence.
 */
export function resizeImageToAvatarDataUrl(file, outputSize = 128) {
  return new Promise((resolve, reject) => {
    if (!file || typeof FileReader === 'undefined' || typeof Image === 'undefined') {
      reject(new Error('Image upload is not supported in this environment.'));
      return;
    }
    if (!String(file.type || '').startsWith('image/')) {
      reject(new Error('Please select an image file (PNG, JPG, WebP, or GIF).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Selected file could not be decoded as an image.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = outputSize;
        canvas.height = outputSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas 2D context unavailable.'));
          return;
        }
        const side = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const sx = Math.max(0, ((img.naturalWidth || img.width) - side) / 2);
        const sy = Math.max(0, ((img.naturalHeight || img.height) - side) / 2);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, outputSize, outputSize);
        let dataUrl = canvas.toDataURL('image/webp', 0.84);
        if (dataUrl.length > MAX_CUSTOM_AVATAR_DATA_URL_LENGTH) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        }
        if (dataUrl.length > MAX_CUSTOM_AVATAR_DATA_URL_LENGTH) {
          reject(new Error('Image is too large even after compression.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
