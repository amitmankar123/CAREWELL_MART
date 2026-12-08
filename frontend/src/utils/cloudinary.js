import api from './api';

const readAsDataURL = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the file.'));
    reader.readAsDataURL(blob);
});

/**
 * Shrinks a photo to at most `maxSize` px on its longest side before upload.
 * Gallery photos from phones are often 4–8 MB; this makes them ~200–400 KB
 * with no visible loss on a product page. Small files are sent as they are.
 * Uses WebP (keeps transparency) and falls back to JPEG on a white background.
 */
export const compressImage = async (file, { maxSize = 1600, quality = 0.85 } = {}) => {
    let bitmap;
    try {
        bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
        throw new Error(`"${file.name}" isn't a photo format the browser can open. Save it as JPG or PNG and try again.`);
    }
    const { width, height } = bitmap;
    const scale = Math.min(1, maxSize / Math.max(width, height));
    if (scale === 1 && file.size <= 500 * 1024) {
        bitmap.close?.();
        return readAsDataURL(file);
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let out = canvas.toDataURL('image/webp', quality);
    if (!out.startsWith('data:image/webp')) {
        // Browser can't encode WebP: JPEG has no transparency, so paint white first.
        ctx.globalCompositeOperation = 'destination-over';
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        out = canvas.toDataURL('image/jpeg', quality);
    }
    bitmap.close?.();
    return out;
};

/**
 * Uploads a file through the backend to Cloudinary and returns its URL.
 * Options: `compress` shrinks photos first; `folder` is a backend folder key (e.g. 'products').
 */
export const uploadToCloudinary = async (file, { compress = false, folder } = {}) => {
    try {
        const image = compress ? await compressImage(file) : await readAsDataURL(file);
        const response = await api.post('/upload', folder ? { image, folder } : { image });
        return response.data.url;
    } catch (error) {
        console.error('Core Uploader Bridge Error:', error);
        // Prioritize the server's specific error message
        const message = error.response?.data?.message || error.message || 'Digital asset transmission failed.';
        throw new Error(message);
    }
};
