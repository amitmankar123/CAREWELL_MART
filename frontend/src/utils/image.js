// Admin uploads go to Cloudinary at full size (banners can be over 2 MB). This asks
// Cloudinary for a resized copy in the best format the browser supports. Other URLs,
// and ones that already carry a transformation, are returned unchanged.
const CLOUDINARY_ORIGINAL = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/;

export const resizedImage = (url, width) => {
  const match = typeof url === 'string' && width ? url.match(CLOUDINARY_ORIGINAL) : null;
  return match ? `${match[1]}f_auto,q_auto,c_limit,w_${width}/${match[2]}` : url;
};

// srcSet for pictures whose shown size depends on the screen; undefined when the
// image cannot be resized, so the plain src is used.
export const imageSrcSet = (url, widths) =>
  resizedImage(url, widths[0]) === url
    ? undefined
    : widths.map((w) => `${resizedImage(url, w)} ${w}w`).join(', ');
