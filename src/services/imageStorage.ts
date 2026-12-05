import type { ImageAssetRecord, SharedAssetSlotId } from '../types/survey';

const DB_NAME = 'nv12_presentation_media_v2';
const DB_VERSION = 1;
const STORE_NAME = 'image_slots';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif'
]);

const MAX_SOURCE_FILE_BYTES = 15 * 1024 * 1024; // 15MB source limit

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB không khả dụng.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'slotId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Không thể mở IndexedDB.'));
  });
}

export async function getAllCachedImageAssets(): Promise<Partial<Record<SharedAssetSlotId, ImageAssetRecord>>> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const map: Partial<Record<SharedAssetSlotId, ImageAssetRecord>> = {};
        for (const row of (req.result as ImageAssetRecord[]) ?? []) {
          map[row.slotId] = row;
        }
        resolve(map);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return {};
  }
}

export async function putCachedImageAsset(record: ImageAssetRecord): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(record);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore cache failure
  }
}

export async function removeCachedImageAsset(slotId: SharedAssetSlotId): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(slotId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // ignore cache failure
  }
}

export interface CompressOptions {
  maxLongEdge?: number;
  initialQuality?: number;
  onProgress?: (percent: number, stageLabel: string) => void;
}

export function validateImageFile(file: File): string | null {
  const mime = (file.type || '').toLowerCase();
  const extOk = /\.(jpe?g|png|webp|gif)$/i.test(file.name || '');
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime) && !extOk) {
    return 'Chỉ hỗ trợ ảnh định dạng JPG, PNG hoặc WebP.';
  }
  if (file.size > MAX_SOURCE_FILE_BYTES) {
    return 'Tệp ảnh quá lớn (> 15MB). Vui lòng chọn ảnh nhẹ hơn.';
  }
  return null;
}

export async function compressImageToSharedJpeg(
  file: File,
  maxLongEdgeOrOptions: number | CompressOptions = 1600,
  initialQualityArg = 0.82
): Promise<string> {
  const opts: CompressOptions =
    typeof maxLongEdgeOrOptions === 'number'
      ? { maxLongEdge: maxLongEdgeOrOptions, initialQuality: initialQualityArg }
      : maxLongEdgeOrOptions;

  const maxLongEdge = opts.maxLongEdge ?? 1600;
  const initialQuality = opts.initialQuality ?? 0.82;
  const report = opts.onProgress;

  const validationError = validateImageFile(file);
  if (validationError) {
    throw new Error(validationError);
  }

  report?.(18, 'Đang đọc tệp ảnh…');

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });

  report?.(42, 'Đang giải mã hình ảnh…');

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ hoặc bị hỏng.'));
    image.src = rawDataUrl;
  });

  // Keep compressed base64 safely under 760KB for crisp fast Firestore + BroadcastChannel sync
  const maxBytes = 760 * 1024;
  let edgeLimit = maxLongEdge;
  let quality = initialQuality;

  // Prefer WebP when canvas supports it smoothly, otherwise JPEG fallback
  const probeCanvas = document.createElement('canvas');
  const supportsWebp = probeCanvas.toDataURL('image/webp').startsWith('data:image/webp');
  const preferredMime = supportsWebp ? 'image/webp' : 'image/jpeg';

  for (let attempt = 0; attempt < 6; attempt++) {
    report?.(55 + attempt * 7, 'Đang tối ưu kích thước…');

    const longEdge = Math.max(img.width, img.height);
    const scale = longEdge > edgeLimit ? edgeLimit / longEdge : 1;
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return rawDataUrl;

    ctx.fillStyle = '#F6EEDC';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const encoded = canvas.toDataURL(preferredMime, quality);
    if (encoded.length <= maxBytes) {
      report?.(95, 'Đang đồng bộ sang màn chiếu…');
      return encoded;
    }

    // Also try JPEG if WebP was somehow larger
    if (preferredMime === 'image/webp') {
      const jpgEncoded = canvas.toDataURL('image/jpeg', quality);
      if (jpgEncoded.length <= maxBytes) {
        report?.(95, 'Đang đồng bộ sang màn chiếu…');
        return jpgEncoded;
      }
    }

    quality = Math.max(0.45, Number((quality - 0.1).toFixed(2)));
    edgeLimit = Math.round(edgeLimit * 0.8);
  }

  throw new Error('Ảnh quá lớn (vượt quá 760KB sau khi nén). Vui lòng chọn ảnh có độ phân giải thấp hơn.');
}
